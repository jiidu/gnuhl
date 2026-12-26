// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Sound effects of the game: shots, hits, skates, the goal horn and the fanfare.
import { game } from '../state.js';
import { ac, fnoise, live, tone } from './context.js';
import { cheer } from './crowd-sounds.js';

// Goal horn: a deep, distorted foghorn chord, about three seconds long
export let hornAt = -99;

function horn() {
  hornAt = game.time;
  if (!live()) {
    return;
  }
  const t = ac.currentTime;
  const dur = 3.0;
  const out = ac.createGain();
  const lp = ac.createBiquadFilter();
  const ws = ac.createWaveShaper();
  const curve = new Float32Array(512);
  for (let i = 0; i < 512; i++) {
    const x = i / 256 - 1;
    curve[i] = Math.tanh(x * 2.6);
  }
  ws.curve = curve;
  lp.type = 'lowpass';
  lp.frequency.value = 950;
  lp.Q.value = 1.1;
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.3, t + 0.14);
  out.gain.setValueAtTime(0.3, t + dur - 0.45);
  out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  ws.connect(lp).connect(out).connect(ac.destination);
  const lfo = ac.createOscillator();
  const lg = ac.createGain();
  lfo.frequency.value = 4.8;
  lg.gain.value = 1.4;
  lfo.connect(lg);
  for (const [f, v, type] of [
    [92.5, 0.32, 'sawtooth'],
    [116.5, 0.26, 'sawtooth'],
    [138.6, 0.24, 'sawtooth'],
    [46.25, 0.4, 'triangle'],
  ]) {
    const o = ac.createOscillator();
    const gn = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f * 0.94, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.18);
    lg.connect(o.frequency);
    gn.gain.value = v;
    o.connect(gn).connect(ws);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  lfo.start(t);
  lfo.stop(t + dur + 0.05);
}

// Victory fanfare: brass arpeggio up to a held chord, with timpani
export function fanfare() {
  if (!live()) {
    return;
  }
  const t0 = ac.currentTime + 0.05;
  const mt = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const brass = (m, at, dur, vol) => {
    const t = t0 + at;
    const f = ac.createBiquadFilter();
    const gn = ac.createGain();
    f.type = 'lowpass';
    f.Q.value = 2;
    f.frequency.setValueAtTime(400, t);
    f.frequency.exponentialRampToValueAtTime(2600, t + 0.06);
    f.frequency.exponentialRampToValueAtTime(1400, t + dur);
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    gn.gain.setValueAtTime(vol * 0.8, t + dur * 0.7);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(gn).connect(ac.destination);
    for (const d of [-7, 7]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mt(m);
      o.detune.value = d;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  };
  const timp = (at, f0, vol) => {
    tone('sine', f0, f0 * 0.7, 0.6, vol, at + 0.05);
    fnoise('lowpass', 300, 120, 0.7, 0.25, vol * 0.5, at + 0.05);
  };
  const mel = [
    [67, 0, 0.16],
    [72, 0.18, 0.16],
    [76, 0.36, 0.16],
    [79, 0.54, 0.42],
    [76, 0.98, 0.16],
    [79, 1.16, 1.5],
  ];
  for (const [m, at, d] of mel) {
    brass(m, at, d, 0.07);
    brass(m - 12, at, d, 0.04);
  }
  for (const m of [60, 64, 67, 72]) {
    brass(m, 1.16, 1.6, 0.035);
  }
  timp(0, 98, 0.35);
  timp(0.54, 98, 0.3);
  timp(1.16, 65, 0.45);
  timp(1.3, 65, 0.3);
  timp(1.44, 65, 0.3);
}

// Skates: soft, low "chk" on each push and a grainy scrape on stops (no high hiss)
export function strideSfx(vol) {
  if (!live()) {
    return;
  }
  fnoise('bandpass', 1700, 1100, 1.6, 0.06, 0.03 * vol);
  tone('triangle', 200, 120, 0.04, 0.012 * vol);
}

export function stopSfx(vol) {
  if (!live()) {
    return;
  }
  fnoise('bandpass', 1400, 750, 1.1, 0.24, 0.055 * vol);
  tone('triangle', 160, 90, 0.09, 0.02 * vol);
}

export const SFX = {
  // Slapshot: stick cracks on the ice, rubber thwack, low boom and the whoosh of the puck
  slap: () => {
    if (!live()) {
      return;
    }
    fnoise('highpass', 2500, 0, 0.7, 0.045, 0.5);
    tone('triangle', 1600, 380, 0.07, 0.25);
    tone('sine', 110, 38, 0.32, 0.45);
    tone('square', 70, 40, 0.12, 0.08);
    fnoise('bandpass', 1400, 300, 1.5, 0.4, 0.09, 0.03);
  },
  // Wrist shot: sharp snap and a shorter whoosh
  wrist: () => {
    if (!live()) {
      return;
    }
    fnoise('highpass', 3500, 0, 0.7, 0.03, 0.3);
    tone('triangle', 1900, 650, 0.05, 0.14);
    tone('sine', 160, 70, 0.12, 0.18);
    fnoise('bandpass', 1800, 500, 1.5, 0.24, 0.06, 0.02);
  },
  pass: () => {
    if (!live()) {
      return;
    }
    fnoise('highpass', 2500, 0, 0.7, 0.025, 0.12);
    tone('triangle', 900, 500, 0.04, 0.06);
  },
  saucer: () => {
    if (!live()) {
      return;
    }
    fnoise('highpass', 2500, 0, 0.7, 0.025, 0.12);
    fnoise('bandpass', 2400, 900, 2, 0.35, 0.04, 0.02);
  },
  // Tip-in: hard wooden click off the blade
  deflect: () => {
    if (!live()) {
      return;
    }
    tone('square', 2300, 1500, 0.025, 0.12);
    fnoise('bandpass', 3000, 0, 2, 0.04, 0.2);
    tone('sine', 220, 90, 0.08, 0.15);
  },
  // Puck off the post: metallic ping
  post: () => {
    if (!live()) {
      return;
    }
    [1260, 1890, 2520, 3480].forEach((f, k) =>
      tone('sine', f, f * 0.995, 0.9 - k * 0.15, 0.09 / (k + 1)),
    );
    fnoise('highpass', 4000, 0, 0.7, 0.03, 0.2);
  },
  // Puck off the boards: hollow thud
  boards: () => {
    if (!live()) {
      return;
    }
    fnoise('lowpass', 500, 200, 0.8, 0.16, 0.25);
    tone('sine', 85, 55, 0.18, 0.25);
  },
  hit: () => {
    if (!live()) {
      return;
    }
    tone('triangle', 90, 38, 0.25, 0.35);
    fnoise('lowpass', 900, 200, 0.7, 0.2, 0.3);
    fnoise('lowpass', 300, 120, 0.7, 0.3, 0.25, 0.04);
  },
  swing: () => {
    if (!live()) {
      return;
    }
    fnoise('bandpass', 1500, 600, 2, 0.12, 0.05);
  },
  poke: () => {
    if (!live()) {
      return;
    }
    tone('square', 1400, 900, 0.03, 0.06);
  },
  lunge: () => {
    if (!live()) {
      return;
    }
    fnoise('bandpass', 3800, 1800, 0.9, 0.2, 0.07);
  },
  save: () => {
    if (!live()) {
      return;
    }
    fnoise('lowpass', 1200, 300, 0.7, 0.08, 0.3);
    tone('sine', 180, 90, 0.1, 0.2);
  },
  deke: () => {
    if (!live()) {
      return;
    }
    fnoise('bandpass', 4200, 2600, 1, 0.07, 0.04);
  },
  goal: () => {
    horn();
    cheer(1);
  },
};
