// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Sound effects of the game: shots, hits, skates, the countdown, the goal horn and the fanfare.
import { game } from '../state.js';
import {
  ac,
  canPlay,
  heldEnvelope,
  makeDistortion,
  makeFilter,
  makeGain,
  makeOscillator,
  noteToFrequency,
  playBetween,
  playNoise,
  playTone,
  sweep,
} from './context.js';
import { cheer } from './crowd-sounds.js';

// Every sound is a few layers played together: a layer with a `filter` is noise, one with a
// `wave` is a tone. See playNoise and playTone for what the numbers mean.
const STICK_TAP = { filter: 'highpass', from: 2500, q: 0.7, duration: 0.025, volume: 0.12 };
const SOUNDS = {
  // Slapshot: the stick cracks on the ice, rubber thwack, low boom and the whoosh of the puck
  slap: [
    { filter: 'highpass', from: 2500, q: 0.7, duration: 0.045, volume: 0.5 },
    { wave: 'triangle', from: 1600, to: 380, duration: 0.07, volume: 0.25 },
    { wave: 'sine', from: 110, to: 38, duration: 0.32, volume: 0.45 },
    { wave: 'square', from: 70, to: 40, duration: 0.12, volume: 0.08 },
    { filter: 'bandpass', from: 1400, to: 300, q: 1.5, duration: 0.4, volume: 0.09, delay: 0.03 },
  ],
  // Wrist shot: sharp snap and a shorter whoosh
  wrist: [
    { filter: 'highpass', from: 3500, q: 0.7, duration: 0.03, volume: 0.3 },
    { wave: 'triangle', from: 1900, to: 650, duration: 0.05, volume: 0.14 },
    { wave: 'sine', from: 160, to: 70, duration: 0.12, volume: 0.18 },
    { filter: 'bandpass', from: 1800, to: 500, q: 1.5, duration: 0.24, volume: 0.06, delay: 0.02 },
  ],
  pass: [STICK_TAP, { wave: 'triangle', from: 900, to: 500, duration: 0.04, volume: 0.06 }],
  saucer: [
    STICK_TAP,
    { filter: 'bandpass', from: 2400, to: 900, q: 2, duration: 0.35, volume: 0.04, delay: 0.02 },
  ],
  // Tip-in: hard wooden click off the blade
  deflect: [
    { wave: 'square', from: 2300, to: 1500, duration: 0.025, volume: 0.12 },
    { filter: 'bandpass', from: 3000, q: 2, duration: 0.04, volume: 0.2 },
    { wave: 'sine', from: 220, to: 90, duration: 0.08, volume: 0.15 },
  ],
  // Puck off the post: a metallic ping and its overtones
  post: [
    ...[1260, 1890, 2520, 3480].map((frequency, overtone) => ({
      wave: 'sine',
      from: frequency,
      to: frequency * 0.995,
      duration: 0.9 - overtone * 0.15,
      volume: 0.09 / (overtone + 1),
    })),
    { filter: 'highpass', from: 4000, q: 0.7, duration: 0.03, volume: 0.2 },
  ],
  // Puck off the boards: hollow thud
  boards: [
    { filter: 'lowpass', from: 500, to: 200, q: 0.8, duration: 0.16, volume: 0.25 },
    { wave: 'sine', from: 85, to: 55, duration: 0.18, volume: 0.25 },
  ],
  hit: [
    { wave: 'triangle', from: 90, to: 38, duration: 0.25, volume: 0.35 },
    { filter: 'lowpass', from: 900, to: 200, q: 0.7, duration: 0.2, volume: 0.3 },
    { filter: 'lowpass', from: 300, to: 120, q: 0.7, duration: 0.3, volume: 0.25, delay: 0.04 },
  ],
  swing: [{ filter: 'bandpass', from: 1500, to: 600, q: 2, duration: 0.12, volume: 0.05 }],
  poke: [{ wave: 'square', from: 1400, to: 900, duration: 0.03, volume: 0.06 }],
  lunge: [{ filter: 'bandpass', from: 3800, to: 1800, q: 0.9, duration: 0.2, volume: 0.07 }],
  save: [
    { filter: 'lowpass', from: 1200, to: 300, q: 0.7, duration: 0.08, volume: 0.3 },
    { wave: 'sine', from: 180, to: 90, duration: 0.1, volume: 0.2 },
  ],
  deke: [{ filter: 'bandpass', from: 4200, to: 2600, q: 1, duration: 0.07, volume: 0.04 }],
  // Skates: a soft, low "chk" on each push and a grainy scrape on stops (no high hiss)
  stride: [
    { filter: 'bandpass', from: 1700, to: 1100, q: 1.6, duration: 0.06, volume: 0.03 },
    { wave: 'triangle', from: 200, to: 120, duration: 0.04, volume: 0.012 },
  ],
  stop: [
    { filter: 'bandpass', from: 1400, to: 750, q: 1.1, duration: 0.24, volume: 0.055 },
    { wave: 'triangle', from: 160, to: 90, duration: 0.09, volume: 0.02 },
  ],
  countdownBeat: [{ wave: 'square', from: 660, duration: 0.16, volume: 0.07 }],
  countdownGo: [
    { wave: 'square', from: 1320, duration: 0.5, volume: 0.07 },
    { wave: 'square', from: 660, duration: 0.5, volume: 0.05 },
  ],
};

export function playSound(name, volume = 1) {
  if (!canPlay()) {
    return;
  }
  for (const layer of SOUNDS[name]) {
    const play = layer.filter ? playNoise : playTone;
    play({ ...layer, volume: layer.volume * volume });
  }
}

// The sound of a game event, if it has one
export function playEventSound(eventType) {
  if (eventType === 'goal') {
    playHorn();
    cheer(1);
  } else if (eventType in SOUNDS) {
    playSound(eventType);
  }
}

// ---- Goal horn ----

let hornAt = -Infinity;

export const secondsSinceHorn = () => game.time - hornAt;

// A deep, distorted foghorn chord, about three seconds long
function playHorn() {
  hornAt = game.time;
  if (!canPlay()) {
    return;
  }
  const start = ac.currentTime;
  const duration = 3;
  const end = start + duration + 0.05;

  const horn = makeDistortion(512, (i) => Math.tanh((i / 256 - 1) * 2.6));
  const output = makeGain();
  heldEnvelope(output, start, {
    peak: 0.3,
    attack: 0.14,
    holdUntil: duration - 0.45,
    end: duration,
  });
  horn
    .connect(makeFilter('lowpass', 950, 1.1))
    .connect(output)
    .connect(ac.destination);

  const vibrato = makeOscillator('sine', 4.8);
  const vibratoDepth = makeGain(1.4);
  vibrato.connect(vibratoDepth);
  const pipes = [
    [92.5, 0.32, 'sawtooth'],
    [116.5, 0.26, 'sawtooth'],
    [138.6, 0.24, 'sawtooth'],
    [46.25, 0.4, 'triangle'],
  ];
  for (const [frequency, volume, wave] of pipes) {
    const pipe = makeOscillator(wave);
    sweep(pipe.frequency, start, frequency * 0.94, frequency, 0.18);
    vibratoDepth.connect(pipe.frequency);
    pipe.connect(makeGain(volume)).connect(horn);
    playBetween(pipe, start, end);
  }
  playBetween(vibrato, start, end);
}

// ---- Victory fanfare ----

const FANFARE_DELAY = 0.05;
// [note, when it starts, how long it lasts]
const FANFARE_TUNE = [
  [67, 0, 0.16],
  [72, 0.18, 0.16],
  [76, 0.36, 0.16],
  [79, 0.54, 0.42],
  [76, 0.98, 0.16],
  [79, 1.16, 1.5],
];
const FANFARE_LAST_CHORD = [60, 64, 67, 72];
// [when, frequency, volume]
const FANFARE_TIMPANI = [
  [0, 98, 0.35],
  [0.54, 98, 0.3],
  [1.16, 65, 0.45],
  [1.3, 65, 0.3],
  [1.44, 65, 0.3],
];

function playBrass(note, delay, duration, volume) {
  const start = ac.currentTime + FANFARE_DELAY + delay;
  const filter = makeFilter('lowpass', undefined, 2);
  sweep(filter.frequency, start, 400, 2600, 0.06);
  filter.frequency.exponentialRampToValueAtTime(1400, start + duration);
  const output = makeGain();
  heldEnvelope(output, start, {
    peak: volume,
    attack: 0.03,
    holdLevel: volume * 0.8,
    holdUntil: duration * 0.7,
    end: duration,
  });
  filter.connect(output).connect(ac.destination);
  for (const detune of [-7, 7]) {
    const oscillator = makeOscillator('sawtooth', noteToFrequency(note));
    oscillator.detune.value = detune;
    oscillator.connect(filter);
    playBetween(oscillator, start, start + duration + 0.05);
  }
}

function playFanfareTimpani(at, frequency, volume) {
  const delay = at + FANFARE_DELAY;
  playTone({ wave: 'sine', from: frequency, to: frequency * 0.7, duration: 0.6, volume, delay });
  playNoise({
    filter: 'lowpass',
    from: 300,
    to: 120,
    q: 0.7,
    duration: 0.25,
    volume: volume * 0.5,
    delay,
  });
}

// A brass arpeggio up to a held chord, with timpani
export function playFanfare() {
  if (!canPlay()) {
    return;
  }
  for (const [note, at, duration] of FANFARE_TUNE) {
    playBrass(note, at, duration, 0.07);
    playBrass(note - 12, at, duration, 0.04);
  }
  for (const note of FANFARE_LAST_CHORD) {
    playBrass(note, 1.16, 1.6, 0.035);
  }
  for (const [at, frequency, volume] of FANFARE_TIMPANI) {
    playFanfareTimpani(at, frequency, volume);
  }
}
