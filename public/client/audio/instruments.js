// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The instruments the music is played with. Everything is synthesized, there are no audio files.
import { ac, env, mtof } from './context.js';

// A calm, simple theme to hear again and again: soft pad chords in D major, a round bass on
// the beat, a light kick and hat, and a short four-note tune that comes only every other line.
// Mostly space and warm low sounds, nothing sharp or busy. 8 bars, then it starts over.
// track: 'theme' in the menus and stoppages, 'replay' under goal replays
export const music = {
  on: true,
  playing: false,
  next: 0,
  step: 0,
  out: null,
  noise: null,
  dist: null,
  track: 'theme',
};

export function kick(t, v) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.2);
  env(g, t, 0.95 * (v || 1), 0.32);
  o.connect(g).connect(music.out);
  o.start(t);
  o.stop(t + 0.35);
}

export function noiseHit(t, hp, peak, dur, lp) {
  const s = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const f2 = ac.createBiquadFilter();
  const g = ac.createGain();
  s.buffer = music.noise;
  s.loop = true;
  f.type = 'highpass';
  f.frequency.value = hp;
  f2.type = 'lowpass';
  f2.frequency.value = lp || 9000;
  env(g, t, peak, dur);
  s.connect(f).connect(f2).connect(g).connect(music.out);
  s.start(t);
  s.stop(t + dur + 0.02);
}

// A big, dark snare on the third beat (half time): body plus a long, filtered tail
export const snare = (t, v) => {
  noiseHit(t, 700, 0.32 * v, 0.32, 5000);
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(180, t);
  o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
  env(g, t, 0.2 * v, 0.12);
  o.connect(g).connect(music.out);
  o.start(t);
  o.stop(t + 0.15);
};

// Floor toms / taiko: a deep pitched thump
export function tom(t, f0, v) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.frequency.setValueAtTime(f0 * 1.5, t);
  o.frequency.exponentialRampToValueAtTime(f0, t + 0.06);
  env(g, t, 0.55 * v, 0.45);
  o.connect(g).connect(music.out);
  o.start(t);
  o.stop(t + 0.5);
  noiseHit(t, 150, 0.06 * v, 0.08, 1200);
}

export function timp(t, m, v) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.frequency.setValueAtTime(mtof(m) * 1.04, t);
  o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.08);
  env(g, t, 0.5 * v, 1.1);
  o.connect(g).connect(music.out);
  o.start(t);
  o.stop(t + 1.15);
}

export function bass(t, m, dur) {
  const o = ac.createOscillator();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  o.type = 'sawtooth';
  o.frequency.value = mtof(m);
  f.type = 'lowpass';
  f.frequency.value = 320;
  env(g, t, 0.34, dur);
  o.connect(f).connect(g).connect(music.out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// Strings: a soft eighth-note pulse, two detuned saws through a dark filter
export function strings(t, m, dur, v) {
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  f.type = 'lowpass';
  f.frequency.value = 1200;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.09 * v, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const dt of [-7, 7]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = mtof(m);
    o.detune.value = dt;
    o.connect(f);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  f.connect(g).connect(music.out);
}

// Horns: detuned saws, a swell and a filter that opens only half way to bright
export function hornSection(t, notes, dur, v) {
  // not horn(): that is the goal horn
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  f.type = 'lowpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(320, t);
  f.frequency.exponentialRampToValueAtTime(2000, t + 0.07);
  f.frequency.exponentialRampToValueAtTime(1100, t + Math.max(0.1, dur * 0.7));
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.06);
  g.gain.setValueAtTime(v * 0.9, t + Math.max(0.07, dur - 0.1));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
  for (const m of notes) {
    for (const dt of [-8, 0, 8]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(m);
      o.detune.value = dt;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.15);
    }
  }
  f.connect(g).connect(music.out);
}

// Soft pad: a chord of triangle waves with a slow swell and a dark filter
export function pad(t, notes, dur, v) {
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  f.type = 'lowpass';
  f.frequency.value = 900;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.35);
  g.gain.setValueAtTime(v, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const m of notes) {
    for (const dt of [-4, 4]) {
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = mtof(m);
      o.detune.value = dt;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }
  f.connect(g).connect(music.out);
}

// Round bass: a sine with a little triangle on top for definition
export function softBass(t, m, dur) {
  const g = ac.createGain();
  env(g, t, 0.3, dur);
  for (const [type, k] of [
    ['sine', 1],
    ['triangle', 0.35],
  ]) {
    const o = ac.createOscillator();
    const og = ac.createGain();
    o.type = type;
    o.frequency.value = mtof(m);
    og.gain.value = k;
    o.connect(og).connect(g);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  g.connect(music.out);
}

// The tune: a mellow electric-piano-like bell, sine plus a quiet octave that fades first
export function bell(t, m, dur) {
  const g = ac.createGain();
  const g2 = ac.createGain();
  const o = ac.createOscillator();
  const o2 = ac.createOscillator();
  o.type = 'sine';
  o.frequency.value = mtof(m);
  o2.type = 'sine';
  o2.frequency.value = mtof(m + 12);
  env(g, t, 0.13, dur);
  env(g2, t, 0.03, Math.min(dur, 0.4));
  o.connect(g).connect(music.out);
  o2.connect(g2).connect(music.out);
  o.start(t);
  o.stop(t + dur + 0.02);
  o2.start(t);
  o2.stop(t + dur + 0.02);
}

export function riser(t, dur) {
  const s = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  s.buffer = music.noise;
  s.loop = true;
  f.type = 'bandpass';
  f.Q.value = 1.5;
  f.frequency.setValueAtTime(400, t);
  f.frequency.exponentialRampToValueAtTime(5000, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + dur);
  g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
  s.connect(f).connect(g).connect(music.out);
  s.start(t);
  s.stop(t + dur + 0.1);
}
