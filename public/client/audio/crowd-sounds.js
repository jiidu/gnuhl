// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The sound of the crowd: a constant murmur, cheers, oohs and applause.
import { ac, fnoise, getNoise, live, soundOn } from './context.js';

// Crowd: a constant murmur that swells near the nets, plus cheers, oohs and applause
const crowdSnd = { gain: null, filt: null };

export function crowdBed(level) {
  if (!ac) {
    return;
  }
  if (!crowdSnd.gain) {
    const src = ac.createBufferSource();
    src.buffer = getNoise();
    src.loop = true;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 650;
    bp.Q.value = 0.55;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    const gn = ac.createGain();
    gn.gain.value = 0;
    // slow wobble so it sounds like many voices rather than a fan
    const lfo = ac.createOscillator();
    const lg = ac.createGain();
    lfo.frequency.value = 0.37;
    lg.gain.value = 120;
    lfo.connect(lg).connect(bp.frequency);
    lfo.start();
    src.connect(bp).connect(lp).connect(gn).connect(ac.destination);
    src.start();
    crowdSnd.gain = gn;
    crowdSnd.filt = bp;
  }
  crowdSnd.gain.gain.setTargetAtTime(soundOn ? level : 0, ac.currentTime, 0.35);
}

export function cheer(k) {
  if (!live()) {
    return;
  }
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  const bp = ac.createBiquadFilter();
  const gn = ac.createGain();
  src.buffer = getNoise();
  src.loop = true;
  bp.type = 'bandpass';
  bp.frequency.value = 1250;
  bp.Q.value = 0.5;
  const peak = 0.2 * k;
  const len = 2 + 3 * k;
  gn.gain.setValueAtTime(0.0001, t);
  gn.gain.exponentialRampToValueAtTime(peak, t + 0.25);
  gn.gain.setValueAtTime(peak, t + len * 0.35);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(bp).connect(gn).connect(ac.destination);
  src.start(t, Math.random());
  src.stop(t + len + 0.1);
  // whoops and yells on top
  for (let n = 0; n < Math.round(3 + 5 * k); n++) {
    const at = Math.random() * len * 0.5;
    const f0 = 260 + Math.random() * 280;
    const o = ac.createOscillator();
    const f = ac.createBiquadFilter();
    const g2 = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t + at);
    o.frequency.exponentialRampToValueAtTime(f0 * (1.2 + Math.random() * 0.3), t + at + 0.5);
    f.type = 'bandpass';
    f.frequency.value = 900 + Math.random() * 500;
    f.Q.value = 3;
    g2.gain.setValueAtTime(0.0001, t + at);
    g2.gain.exponentialRampToValueAtTime(0.014 * k, t + at + 0.08);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.7);
    o.connect(f).connect(g2).connect(ac.destination);
    o.start(t + at);
    o.stop(t + at + 0.75);
  }
}

export function ooh(k) {
  if (!live()) {
    return;
  }
  const t = ac.currentTime;
  const f = ac.createBiquadFilter();
  const lp = ac.createBiquadFilter();
  const gn = ac.createGain();
  f.type = 'bandpass';
  f.frequency.value = 480;
  f.Q.value = 1.6;
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  gn.gain.setValueAtTime(0.0001, t);
  gn.gain.exponentialRampToValueAtTime(0.09 * k, t + 0.18);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
  f.connect(lp).connect(gn).connect(ac.destination);
  for (let n = 0; n < 8; n++) {
    const o = ac.createOscillator();
    const f0 = 150 + Math.random() * 90;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.86, t + 1.2);
    o.connect(f);
    o.start(t + Math.random() * 0.08);
    o.stop(t + 1.35);
  }
}

export function applause(k, len) {
  if (!live()) {
    return;
  }
  len = len || 2.2;
  for (let n = 0; n < Math.round((60 * k * len) / 2.2); n++) {
    const at = Math.random() * len;
    const fade = 1 - at / len;
    fnoise(
      'bandpass',
      1800 + Math.random() * 1800,
      0,
      1.4,
      0.025,
      0.05 * k * fade * (0.4 + Math.random() * 0.6),
      at,
    );
  }
}
