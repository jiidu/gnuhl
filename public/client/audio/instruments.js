// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The instruments the music is played with. Everything is synthesized, there are no audio files.
// Notes are MIDI numbers (69 = the A of 440 Hz), `start` is a time of the audio context.
import {
  SILENCE,
  ac,
  envelope,
  heldEnvelope,
  makeFilter,
  makeGain,
  makeNoiseBuffer,
  makeOscillator,
  noteToFrequency,
  playBetween,
  sweep,
} from './context.js';

// What the instruments play into: the volume of the current track, and the noise of its drums
let output = null;
let drumNoise = null;

export function plugIn(volume) {
  output = volume;
  drumNoise = makeNoiseBuffer(0.3);
}

export function unplug() {
  const old = output;
  output = null;
  return old;
}

// ---- Shared parts ----

// Oscillators for every note, each doubled at the given detunings (in cents) for a wider sound
function playVoices(wave, notes, detunings, destination, start, end) {
  for (const note of notes) {
    for (const detune of detunings) {
      const oscillator = makeOscillator(wave, noteToFrequency(note));
      oscillator.detune.value = detune;
      oscillator.connect(destination);
      playBetween(oscillator, start, end);
    }
  }
}

// A drum skin: a thump whose pitch drops from `from` to `to` in `drop` seconds
function playDrum({ wave = 'sine', start, from, to, drop, volume, duration, length }) {
  const oscillator = makeOscillator(wave);
  const body = makeGain();
  sweep(oscillator.frequency, start, from, to, drop);
  envelope(body, start, volume, duration);
  oscillator.connect(body).connect(output);
  playBetween(oscillator, start, start + length);
}

export function playHat({ start, lowCut, highCut, volume, duration }) {
  const source = ac.createBufferSource();
  source.buffer = drumNoise;
  source.loop = true;
  const body = makeGain();
  envelope(body, start, volume, duration);
  source
    .connect(makeFilter('highpass', lowCut))
    .connect(makeFilter('lowpass', highCut))
    .connect(body)
    .connect(output);
  playBetween(source, start, start + duration + 0.02);
}

// ---- Drums ----

export function playKick(start, volume) {
  playDrum({
    start,
    from: 120,
    to: 38,
    drop: 0.2,
    volume: 0.95 * volume,
    duration: 0.32,
    length: 0.35,
  });
}

// A big, dark snare: body plus a long, filtered tail
export function playSnare(start, volume) {
  playHat({ start, lowCut: 700, highCut: 5000, volume: 0.32 * volume, duration: 0.32 });
  playDrum({
    wave: 'triangle',
    start,
    from: 180,
    to: 120,
    drop: 0.08,
    volume: 0.2 * volume,
    duration: 0.12,
    length: 0.15,
  });
}

// Floor toms and taiko: a deep pitched thump
export function playTom(start, frequency, volume) {
  playDrum({
    start,
    from: frequency * 1.5,
    to: frequency,
    drop: 0.06,
    volume: 0.55 * volume,
    duration: 0.45,
    length: 0.5,
  });
  playHat({ start, lowCut: 150, highCut: 1200, volume: 0.06 * volume, duration: 0.08 });
}

export function playTimpani(start, note, volume) {
  const frequency = noteToFrequency(note);
  playDrum({
    start,
    from: frequency * 1.04,
    to: frequency,
    drop: 0.08,
    volume: 0.5 * volume,
    duration: 1.1,
    length: 1.15,
  });
}

// ---- Bass ----

export function playBass(start, note, duration) {
  const oscillator = makeOscillator('sawtooth', noteToFrequency(note));
  const body = makeGain();
  envelope(body, start, 0.34, duration);
  oscillator.connect(makeFilter('lowpass', 320)).connect(body).connect(output);
  playBetween(oscillator, start, start + duration + 0.02);
}

// A round bass: a sine with a little triangle on top for definition
export function playSoftBass(start, note, duration) {
  const body = makeGain();
  envelope(body, start, 0.3, duration);
  const layers = [
    ['sine', 1],
    ['triangle', 0.35],
  ];
  for (const [wave, volume] of layers) {
    const oscillator = makeOscillator(wave, noteToFrequency(note));
    oscillator.connect(makeGain(volume)).connect(body);
    playBetween(oscillator, start, start + duration + 0.02);
  }
  body.connect(output);
}

// ---- Chords and tunes ----

// A soft eighth-note pulse: two detuned saws through a dark filter
export function playStrings(start, note, duration, volume) {
  const filter = makeFilter('lowpass', 1200);
  const body = makeGain();
  envelope(body, start, 0.09 * volume, duration, 0.02);
  playVoices('sawtooth', [note], [-7, 7], filter, start, start + duration + 0.02);
  filter.connect(body).connect(output);
}

// Detuned saws, a swell and a filter that opens only half way to bright
export function playHorns(start, notes, duration, volume) {
  const filter = makeFilter('lowpass', undefined, 1.2);
  sweep(filter.frequency, start, 320, 2000, 0.07);
  filter.frequency.exponentialRampToValueAtTime(1100, start + Math.max(0.1, duration * 0.7));
  const body = makeGain();
  heldEnvelope(body, start, {
    peak: volume,
    attack: 0.06,
    holdLevel: volume * 0.9,
    holdUntil: Math.max(0.07, duration - 0.1),
    end: duration + 0.12,
  });
  playVoices('sawtooth', notes, [-8, 0, 8], filter, start, start + duration + 0.15);
  filter.connect(body).connect(output);
}

// A chord of triangle waves with a slow swell and a dark filter
export function playPad(start, notes, duration, volume) {
  const filter = makeFilter('lowpass', 900);
  const body = makeGain();
  heldEnvelope(body, start, {
    peak: volume,
    attack: 0.35,
    holdUntil: duration * 0.7,
    end: duration,
  });
  playVoices('triangle', notes, [-4, 4], filter, start, start + duration + 0.05);
  filter.connect(body).connect(output);
}

// A mellow electric-piano-like bell: a sine plus a quiet octave that fades first
export function playBell(start, note, duration) {
  const layers = [
    [note, 0.13, duration],
    [note + 12, 0.03, Math.min(duration, 0.4)],
  ];
  for (const [pitch, volume, fade] of layers) {
    const oscillator = makeOscillator('sine', noteToFrequency(pitch));
    const body = makeGain();
    envelope(body, start, volume, fade);
    oscillator.connect(body).connect(output);
    playBetween(oscillator, start, start + duration + 0.02);
  }
}

// Noise that rises and gets louder until the next section starts
export function playRiser(start, duration) {
  const source = ac.createBufferSource();
  source.buffer = drumNoise;
  source.loop = true;
  const filter = makeFilter('bandpass', undefined, 1.5);
  sweep(filter.frequency, start, 400, 5000, duration);
  const body = makeGain();
  sweep(body.gain, start, SILENCE, 0.12, duration);
  body.gain.linearRampToValueAtTime(SILENCE, start + duration + 0.05);
  source.connect(filter).connect(body).connect(output);
  playBetween(source, start, start + duration + 0.1);
}
