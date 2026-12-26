// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The audio context and the building blocks of every sound: oscillators, filters, noise and
// volume envelopes. Times are in seconds, frequencies in hertz.

export let ac = null; // the browser's audio context; it can be made only after a click or a key press

export function unlockAudio() {
  if (ac) {
    return;
  }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    // No sound in this browser: the game plays on in silence
  }
}

export let soundOn = true;

export function toggleSound() {
  soundOn = !soundOn;
}

export const canPlay = () => ac && soundOn;

// Exponential ramps cannot start from or end at zero, so this stands for silence
export const SILENCE = 0.0001;

const CONCERT_A = 440;
const CONCERT_A_NOTE = 69;

export const noteToFrequency = (note) => CONCERT_A * Math.pow(2, (note - CONCERT_A_NOTE) / 12);

// ---- Nodes ----

export function makeGain(volume) {
  const node = ac.createGain();
  if (volume !== undefined) {
    node.gain.value = volume;
  }
  return node;
}

export function makeFilter(type, frequency, q) {
  const node = ac.createBiquadFilter();
  node.type = type;
  if (frequency !== undefined) {
    node.frequency.value = frequency;
  }
  if (q !== undefined) {
    node.Q.value = q;
  }
  return node;
}

// frequency can be left out when a sweep sets it
export function makeOscillator(wave, frequency) {
  const node = ac.createOscillator();
  node.type = wave;
  if (frequency !== undefined) {
    node.frequency.value = frequency;
  }
  return node;
}

// Rounds and squares the wave off, which sounds like a worn, overdriven speaker
export function makeDistortion(samples, shape) {
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    curve[i] = shape(i);
  }
  const node = ac.createWaveShaper();
  node.curve = curve;
  return node;
}

export function makeNoiseBuffer(seconds) {
  const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

const SHARED_NOISE_SECONDS = 2;
let sharedNoise = null;

export function makeNoiseSource({ loop }) {
  sharedNoise ??= makeNoiseBuffer(SHARED_NOISE_SECONDS);
  const source = ac.createBufferSource();
  source.buffer = sharedNoise;
  if (loop) {
    source.loop = true;
  }
  return source;
}

// ---- Changes over time ----

export function playBetween(source, start, end) {
  source.start(start);
  source.stop(end);
}

export function sweep(param, start, from, to, seconds) {
  param.setValueAtTime(from, start);
  param.exponentialRampToValueAtTime(to, start + seconds);
}

// Volume: up to the peak in `attack` seconds, then fading out until `duration`
export function envelope(node, start, peak, duration, attack = 0.005) {
  sweep(node.gain, start, SILENCE, peak, attack);
  node.gain.exponentialRampToValueAtTime(SILENCE, start + duration);
}

// Volume: up to the peak, held there until `holdUntil`, then fading out until `end`
export function heldEnvelope(node, start, { peak, attack, holdUntil, end, holdLevel = peak }) {
  sweep(node.gain, start, SILENCE, peak, attack);
  node.gain.setValueAtTime(holdLevel, start + holdUntil);
  node.gain.exponentialRampToValueAtTime(SILENCE, start + end);
}

// ---- One-shot sounds ----

const RELEASE = 0.02; // a source plays this much past its envelope, so the end never clicks

// An oscillator that can slide from one frequency to another
export function playTone({ wave, from, to, duration, volume, delay = 0 }) {
  const start = ac.currentTime + delay;
  const oscillator = makeOscillator(wave);
  const output = makeGain();
  if (to) {
    sweep(oscillator.frequency, start, from, to, duration);
  } else {
    oscillator.frequency.setValueAtTime(from, start);
  }
  envelope(output, start, volume, duration, 0.004);
  oscillator.connect(output).connect(ac.destination);
  playBetween(oscillator, start, start + duration + RELEASE);
}

// A burst of filtered noise; the filter can slide too (whooshes, scrapes)
export function playNoise({ filter, from, to, q, duration, volume, delay = 0 }) {
  const start = ac.currentTime + delay;
  const source = makeNoiseSource({ loop: false });
  const shape = makeFilter(filter, undefined, q);
  const output = makeGain();
  if (to) {
    sweep(shape.frequency, start, from, to, duration);
  } else {
    shape.frequency.setValueAtTime(from, start);
  }
  envelope(output, start, volume, duration, 0.006);
  source.connect(shape).connect(output).connect(ac.destination);
  source.start(start, Math.random() * 1.5); // from a random spot, so repeats do not sound alike
  source.stop(start + duration + RELEASE);
}
