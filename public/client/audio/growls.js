// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The growls: what the players shout. Low, rough, bit-crushed voices: a sawtooth and its
// sub-octave through moving vowel formants, a fast wobble for the gravel, then quantised and
// low-passed like an old sample.
import { game } from '../state.js';
import {
  ac,
  canPlay,
  heldEnvelope,
  makeDistortion,
  makeFilter,
  makeGain,
  makeOscillator,
  playBetween,
  playNoise,
} from './context.js';

// pitch: start, top and end. formants: the two vowel frequencies at the start, middle and end.
// rough: how fast the gravel wobbles.
const GROWLS = {
  // goal: "UUAARGH"
  roar: {
    duration: 1.1,
    pitch: [88, 118, 72],
    formants: [
      [380, 800],
      [760, 1150],
      [520, 1000],
    ],
    volume: 0.55,
    rough: 38,
  },
  // call: "HEY!"
  bark: {
    duration: 0.3,
    pitch: [125, 135, 95],
    formants: [
      [520, 1700],
      [720, 1250],
      [650, 1100],
    ],
    volume: 0.5,
    rough: 30,
  },
  // hit: "HNGH"
  grunt: {
    duration: 0.32,
    pitch: [92, 84, 60],
    formants: [
      [420, 900],
      [450, 850],
      [380, 800],
    ],
    volume: 0.5,
    rough: 42,
  },
  // taking a hit: "UGH"
  ugh: {
    duration: 0.42,
    pitch: [112, 96, 66],
    formants: [
      [560, 950],
      [480, 880],
      [400, 760],
    ],
    volume: 0.5,
    rough: 35,
  },
  // save or post: "HAAH"
  hah: {
    duration: 0.5,
    pitch: [100, 128, 90],
    formants: [
      [650, 1100],
      [760, 1250],
      [600, 1050],
    ],
    volume: 0.45,
    rough: 30,
  },
};

const MIN_GAP_MS = 180; // growls closer together than this would only be mud
const GRAVEL_DEPTH = 14; // how many hertz the gravel moves the pitch

let lastGrowlAt = 0;
let oldSampler = null;

// The shared last step: crushes the voice to a few levels and cuts the highs and the lows
function oldSamplerInput() {
  if (oldSampler) {
    return oldSampler;
  }
  const samples = 2048;
  const levels = 7;
  oldSampler = makeDistortion(samples, (i) => {
    const x = (i / (samples - 1)) * 2 - 1;
    return Math.round(Math.tanh(x * 3.5) * levels) / levels;
  });
  oldSampler
    .connect(makeFilter('lowpass', 2000))
    .connect(makeFilter('highpass', 110))
    .connect(makeGain(0.4))
    .connect(ac.destination);
  return oldSampler;
}

function glidePitch(oscillator, pitch, start, duration) {
  oscillator.frequency.setValueAtTime(pitch[0], start);
  oscillator.frequency.linearRampToValueAtTime(pitch[1], start + duration * 0.3);
  oscillator.frequency.exponentialRampToValueAtTime(pitch[2], start + duration);
}

// Two band-pass filters that move like a mouth changing its vowel
function connectFormants(voice, output, formants, start, duration) {
  for (const [index, q] of [6, 9].entries()) {
    const filter = makeFilter('bandpass', undefined, q);
    filter.frequency.setValueAtTime(formants[0][index], start);
    filter.frequency.linearRampToValueAtTime(formants[1][index], start + duration * 0.35);
    filter.frequency.linearRampToValueAtTime(formants[2][index], start + duration);
    voice.connect(filter).connect(output);
  }
}

export function growl(kind, volume = 1) {
  if (!canPlay() || game.mode === 'attract') {
    return;
  }
  const now = performance.now();
  if (now - lastGrowlAt < MIN_GAP_MS) {
    return;
  }
  lastGrowlAt = now;

  const { duration: length, pitch, formants, volume: loudness, rough } = GROWLS[kind];
  const start = ac.currentTime;
  const duration = length * (0.85 + Math.random() * 0.3);
  const pitchChange = 0.85 + Math.random() * 0.3;
  const voicePitch = (octave) => pitch.map((frequency) => frequency * pitchChange * octave);

  const throat = makeOscillator('sawtooth');
  const chest = makeOscillator('square');
  glidePitch(throat, voicePitch(1), start, duration);
  glidePitch(chest, voicePitch(0.5), start, duration);

  const gravel = makeOscillator('sine', rough);
  const gravelDepth = makeGain(GRAVEL_DEPTH);
  gravel.connect(gravelDepth);
  gravelDepth.connect(throat.frequency);
  gravelDepth.connect(chest.frequency);

  const voice = makeGain();
  throat.connect(voice);
  chest.connect(makeGain(0.35)).connect(voice);

  const output = makeGain();
  heldEnvelope(output, start, {
    peak: loudness * volume,
    attack: 0.035,
    holdUntil: duration * 0.7,
    end: duration,
  });
  connectFormants(voice, output, formants, start, duration);
  output.connect(oldSamplerInput());

  // breath and rasp
  playNoise({
    filter: 'bandpass',
    from: 900,
    to: 600,
    q: 1.2,
    duration: duration * 0.8,
    volume: 0.05 * volume,
  });
  for (const source of [throat, chest, gravel]) {
    playBetween(source, start, start + duration + 0.05);
  }
}
