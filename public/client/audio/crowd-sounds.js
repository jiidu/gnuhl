// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The sound of the crowd: a constant murmur, cheers, oohs and applause. In all of them `strength`
// goes from 0 (nobody) to about 1 (everybody).
import { GOALS } from '../../sim.js';
import { screen } from '../menus/screens.js';
import { isSpectacle } from '../state.js';
import {
  ac,
  canPlay,
  envelope,
  heldEnvelope,
  makeFilter,
  makeGain,
  makeNoiseSource,
  makeOscillator,
  playBetween,
  playNoise,
  soundOn,
  sweep,
} from './context.js';

let murmurVolume = null;

function startMurmur() {
  const murmur = makeNoiseSource({ loop: true });
  const voices = makeFilter('bandpass', 650, 0.55);
  const volume = makeGain(0);
  // A slow wobble makes it sound like many voices rather than a fan
  const wobble = makeOscillator('sine', 0.37);
  wobble.connect(makeGain(120)).connect(voices.frequency);
  wobble.start();
  murmur
    .connect(voices)
    .connect(makeFilter('lowpass', 2200))
    .connect(volume)
    .connect(ac.destination);
  murmur.start();
  return volume;
}

// The murmur never stops, only its volume changes
function setMurmur(level) {
  if (!ac) {
    return;
  }
  murmurVolume ??= startMurmur();
  murmurVolume.gain.setTargetAtTime(soundOn ? level : 0, ac.currentTime, 0.35);
}

const QUIET_MURMUR = 0.012; // behind the pause menu and the stats
const NEAR_NET = 70; // rink units: closer than this the crowd starts to get excited

function murmurLevel(view) {
  if (screen === 'pause' || screen === 'stats') {
    return QUIET_MURMUR;
  }
  if (screen || isSpectacle()) {
    return 0;
  }
  const puckZ = view.pk[1];
  const toNearestNet = Math.min(...GOALS.map((goal) => Math.abs(puckZ - goal.z)));
  const excitement = { goal: 0.03, over: 0.05 }[view.ph] ?? 0;
  return 0.022 + 0.04 * Math.max(0, 1 - toNearestNet / NEAR_NET) + excitement;
}

// Louder when the puck is near a net, during goals and at the end of a game
export function updateMurmur(view) {
  setMurmur(murmurLevel(view));
}

// One whoop or yell somewhere in the first half of the cheer
function yell(cheerStart, cheerLength, strength) {
  const start = cheerStart + Math.random() * cheerLength * 0.5;
  const pitch = 260 + Math.random() * 280;
  const voice = makeOscillator('sawtooth');
  sweep(voice.frequency, start, pitch, pitch * (1.2 + Math.random() * 0.3), 0.5);
  const mouth = makeFilter('bandpass', 900 + Math.random() * 500, 3);
  const output = makeGain();
  envelope(output, start, 0.014 * strength, 0.7, 0.08);
  voice.connect(mouth).connect(output).connect(ac.destination);
  playBetween(voice, start, start + 0.75);
}

export function cheer(strength) {
  if (!canPlay()) {
    return;
  }
  const start = ac.currentTime;
  const length = 2 + 3 * strength;
  const roar = makeNoiseSource({ loop: true });
  const output = makeGain();
  heldEnvelope(output, start, {
    peak: 0.2 * strength,
    attack: 0.25,
    holdUntil: length * 0.35,
    end: length,
  });
  roar
    .connect(makeFilter('bandpass', 1250, 0.5))
    .connect(output)
    .connect(ac.destination);
  roar.start(start, Math.random());
  roar.stop(start + length + 0.1);

  const yells = Math.round(3 + 5 * strength);
  for (let i = 0; i < yells; i++) {
    yell(start, length, strength);
  }
}

export function ooh(strength) {
  if (!canPlay()) {
    return;
  }
  const start = ac.currentTime;
  const mouth = makeFilter('bandpass', 480, 1.6);
  const output = makeGain();
  envelope(output, start, 0.09 * strength, 1.3, 0.18);
  mouth.connect(makeFilter('lowpass', 900)).connect(output).connect(ac.destination);
  const voices = 8;
  for (let i = 0; i < voices; i++) {
    const pitch = 150 + Math.random() * 90;
    const voice = makeOscillator('sawtooth');
    sweep(voice.frequency, start, pitch, pitch * 0.86, 1.2);
    voice.connect(mouth);
    playBetween(voice, start + Math.random() * 0.08, start + 1.35);
  }
}

// Many short claps, fewer and quieter towards the end
export function applause(strength, seconds = 2.2) {
  if (!canPlay()) {
    return;
  }
  const claps = Math.round((60 * strength * seconds) / 2.2);
  for (let i = 0; i < claps; i++) {
    const delay = Math.random() * seconds;
    const fade = 1 - delay / seconds;
    playNoise({
      filter: 'bandpass',
      from: 1800 + Math.random() * 1800,
      q: 1.4,
      duration: 0.025,
      volume: 0.05 * strength * fade * (0.4 + Math.random() * 0.6),
      delay,
    });
  }
}
