// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The growls: what the players shout.
import { game } from '../state.js';
import { ac, fnoise, soundOn } from './context.js';

// Low, rough, bit-crushed male "örinä": sawtooth + sub-octave through moving vowel formants,
// a fast LFO for the gravel, then quantised and low-passed like an old sample.
let lofiIn = null;

let lastGrowl = 0;

function lofi() {
  if (lofiIn) {
    return lofiIn;
  }
  const ws = ac.createWaveShaper();
  const n = 2048;
  const c = new Float32Array(n);
  const steps = 7;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.round(Math.tanh(x * 3.5) * steps) / steps;
  }
  ws.curve = c;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2000;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 110;
  const out = ac.createGain();
  out.gain.value = 0.4;
  ws.connect(lp).connect(hp).connect(out).connect(ac.destination);
  return (lofiIn = ws);
}

const GROWLS = {
  roar: {
    dur: 1.1,
    f: [88, 118, 72],
    v: [
      [380, 800],
      [760, 1150],
      [520, 1000],
    ],
    vol: 0.55,
    rough: 38,
  }, // goal: "UUAARGH"
  bark: {
    dur: 0.3,
    f: [125, 135, 95],
    v: [
      [520, 1700],
      [720, 1250],
      [650, 1100],
    ],
    vol: 0.5,
    rough: 30,
  }, // call: "HEY!"
  grunt: {
    dur: 0.32,
    f: [92, 84, 60],
    v: [
      [420, 900],
      [450, 850],
      [380, 800],
    ],
    vol: 0.5,
    rough: 42,
  }, // hit: "HNGH"
  ugh: {
    dur: 0.42,
    f: [112, 96, 66],
    v: [
      [560, 950],
      [480, 880],
      [400, 760],
    ],
    vol: 0.5,
    rough: 35,
  }, // taking a hit: "UGH"
  hah: {
    dur: 0.5,
    f: [100, 128, 90],
    v: [
      [650, 1100],
      [760, 1250],
      [600, 1050],
    ],
    vol: 0.45,
    rough: 30,
  }, // save / post: "HAAH"
};

export function growl(kind, vol) {
  if (!ac || !soundOn || game.mode === 'attract') {
    return;
  }
  const now0 = performance.now();
  if (now0 - lastGrowl < 180) {
    return;
  }
  lastGrowl = now0;
  const G = GROWLS[kind] || GROWLS.grunt;
  const t = ac.currentTime;
  const d = G.dur * (0.85 + Math.random() * 0.3);
  const pf = 0.85 + Math.random() * 0.3;
  const src = ac.createGain();
  const o = ac.createOscillator();
  const sub = ac.createOscillator();
  const subG = ac.createGain();
  o.type = 'sawtooth';
  sub.type = 'square';
  subG.gain.value = 0.35;
  for (const [osc, mul] of [
    [o, 1],
    [sub, 0.5],
  ]) {
    osc.frequency.setValueAtTime(G.f[0] * pf * mul, t);
    osc.frequency.linearRampToValueAtTime(G.f[1] * pf * mul, t + d * 0.3);
    osc.frequency.exponentialRampToValueAtTime(G.f[2] * pf * mul, t + d);
  }
  const lfo = ac.createOscillator();
  const lfoG = ac.createGain();
  lfo.frequency.value = G.rough;
  lfoG.gain.value = 14;
  lfo.connect(lfoG);
  lfoG.connect(o.frequency);
  lfoG.connect(sub.frequency);
  o.connect(src);
  sub.connect(subG).connect(src);
  const env = ac.createGain();
  const peak = G.vol * (vol || 1);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(peak, t + 0.035);
  env.gain.setValueAtTime(peak, t + d * 0.7);
  env.gain.exponentialRampToValueAtTime(0.0001, t + d);
  for (let k = 0; k < 2; k++) {
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = k ? 9 : 6;
    f.frequency.setValueAtTime(G.v[0][k], t);
    f.frequency.linearRampToValueAtTime(G.v[1][k], t + d * 0.35);
    f.frequency.linearRampToValueAtTime(G.v[2][k], t + d);
    src.connect(f).connect(env);
  }
  env.connect(lofi());
  fnoise('bandpass', 900, 600, 1.2, d * 0.8, 0.05 * (vol || 1)); // breath / rasp
  for (const osc of [o, sub, lfo]) {
    osc.start(t);
    osc.stop(t + d + 0.05);
  }
}

// Former speech shouts are now growls
export function shout(_, urgent) {
  growl(urgent ? 'bark' : 'roar');
}

export function grunt(vol) {
  growl('grunt', vol);
}
