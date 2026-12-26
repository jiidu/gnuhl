// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The music: the theme of the menus and stoppages, and the tense track under goal replays.
// Notes are written a little ahead of time, step by step (a step is a sixteenth note).
import { isCountingDown } from '../intro.js';
import { screen } from '../menus/screens.js';
import { isReplayPlaying } from '../replay.js';
import { game } from '../state.js';
import { SILENCE, ac, makeGain, unlockAudio } from './context.js';
import { secondsSinceHorn } from './effects.js';
import {
  playBass,
  playBell,
  playHat,
  playHorns,
  playKick,
  playPad,
  playRiser,
  playSnare,
  playSoftBass,
  playStrings,
  playTimpani,
  playTom,
  plugIn,
  unplug,
} from './instruments.js';

const STEPS_IN_BAR = 16;
const LOOK_AHEAD = 0.25; // seconds of music that are always written ahead

const stepSeconds = (beatsPerMinute) => 60 / beatsPerMinute / 4;

// ---------------- Theme ----------------
// A calm, simple theme to hear again and again: soft pad chords in D major, a round bass on
// the beat, a light kick and hat, and a short four-note tune that comes only every other line.
// Mostly space and warm low sounds, nothing sharp or busy. 8 bars, then it starts over.
const THEME_STEP = stepSeconds(92);
// Chords per bar: D, Bm, G, A | D, Bm, G, D (the root for the bass, then the pad's notes)
const THEME_ROOTS = [38, 35, 43, 45, 38, 35, 43, 38];
const THEME_CHORDS = [
  [62, 66, 69],
  [62, 66, 71],
  [62, 67, 71],
  [61, 64, 69],
  [62, 66, 69],
  [62, 66, 71],
  [62, 67, 71],
  [62, 66, 69],
];
// The tune: [step in the bar, note, length in steps]. Only in bars 1-2 and 5-6; the rest is space.
const THEME_TUNE = [
  [
    [0, 66, 4],
    [4, 69, 4],
    [8, 71, 8],
  ],
  [[0, 69, 16]],
  [],
  [],
  [
    [0, 66, 4],
    [4, 69, 4],
    [8, 74, 8],
  ],
  [[0, 71, 12]],
  [],
  [],
];

function playThemeStep(bar, step, start) {
  if (step === 0) {
    playPad(start, THEME_CHORDS[bar], THEME_STEP * STEPS_IN_BAR, 0.05);
  }
  if (step === 0 || step === 8) {
    playSoftBass(start, THEME_ROOTS[bar], THEME_STEP * 7);
    playKick(start, step === 0 ? 0.5 : 0.35);
  }
  if (step === 4 || step === 12) {
    playHat({ start, lowCut: 6000, highCut: 10000, volume: 0.02, duration: 0.06 });
  }
  for (const [tuneStep, note, length] of THEME_TUNE[bar]) {
    if (tuneStep === step) {
      playBell(start, note, THEME_STEP * length * 0.95);
    }
  }
}

// ---------------- Replay music ----------------
// Tense and building: D minor over a pedal, a pulsing low ostinato, a heartbeat kick, high strings
// creeping up by half steps, and a riser and snare roll into the top of every 4 bars.
const REPLAY_STEP = stepSeconds(96);
const PEDAL_NOTE = 38;
const OSTINATO = [50, 50, 57, 50];
const REPLAY_CHORDS = [
  [50, 53, 57], // Dm
  [50, 53, 58], // Dm(b6)
  [50, 53, 57], // Dm
  [51, 55, 58], // Eb
];
const CREEPING_NOTES = [69, 70, 71, 72]; // A, Bb, B, C: one step closer each bar

function playReplayDrums(bar, step, start) {
  // Heartbeat: a double kick on every beat pair, toms closing each bar
  if (step === 0 || step === 3 || step === 8 || step === 11) {
    playKick(start, step % 8 === 0 ? 0.85 : 0.55);
  }
  if (step === 14) {
    playTom(start, 98, 0.6);
  }
  if (step === 15) {
    playTom(start, 82, 0.7);
  }
  if (step === 0 && bar === 0) {
    playTimpani(start, 50, 0.9);
  }
  // The last bar winds up: a snare roll that grows into the top
  const lastBar = bar === REPLAY_CHORDS.length - 1;
  if (lastBar && step >= 8) {
    playSnare(start, 0.25 + (step - 8) * 0.08);
  } else if (!lastBar && step === 12) {
    playSnare(start, 0.45);
  }
}

function playReplayNotes(bar, step, start) {
  const onBeat = step % 4 === 0;
  playStrings(start, OSTINATO[step % 4], REPLAY_STEP * 0.8, onBeat ? 1.7 : 1.1);
  if (onBeat) {
    playBass(start, PEDAL_NOTE, REPLAY_STEP * 3);
  }
  // High strings hold a creeping note over the bar, and the chord's top answers on the off-beat
  if (step === 0) {
    playStrings(start, CREEPING_NOTES[bar], REPLAY_STEP * 15, 1.4);
    playStrings(start, CREEPING_NOTES[bar] + 12, REPLAY_STEP * 15, 0.8);
  }
  if (step === 8) {
    const [root, , top] = REPLAY_CHORDS[bar];
    playHorns(start, [root, top], REPLAY_STEP * 6, 0.11);
  }
  if (step === 0 && bar === REPLAY_CHORDS.length - 1) {
    playRiser(start, REPLAY_STEP * STEPS_IN_BAR);
  }
}

function playReplayStep(bar, step, start) {
  playReplayDrums(bar, step, start);
  playReplayNotes(bar, step, start);
}

// ---------------- Playing ----------------
const TRACKS = {
  theme: { bars: THEME_CHORDS.length, stepLength: THEME_STEP, playStep: playThemeStep },
  replay: { bars: REPLAY_CHORDS.length, stepLength: REPLAY_STEP, playStep: playReplayStep },
};
const THEME_VOLUME = 0.26;
const REPLAY_VOLUME = 0.45;

let musicOn = true; // the player's own setting
let track = null; // the name of the track that is playing, if any
let nextStep = 0;
let nextStepAt = 0;

export const isMusicOn = () => musicOn;
export const isMusicPlaying = () => track !== null;

export function toggleMusic() {
  musicOn = !musicOn;
  updateMusic();
}

function startMusic(name) {
  const volume = makeGain();
  volume.connect(ac.destination);
  if (name === 'replay') {
    // It fades in under the goal horn; the theme starts at once
    volume.gain.setValueAtTime(SILENCE, ac.currentTime);
    volume.gain.linearRampToValueAtTime(REPLAY_VOLUME, ac.currentTime + 1.2);
  } else {
    volume.gain.value = THEME_VOLUME;
  }
  plugIn(volume);
  track = name;
  nextStep = 0;
  nextStepAt = ac.currentTime + 0.1;
}

function stopMusic() {
  track = null;
  const volume = unplug();
  const now = ac.currentTime;
  volume.gain.setValueAtTime(volume.gain.value, now);
  volume.gain.linearRampToValueAtTime(0, now + 0.6);
  setTimeout(() => volume.disconnect(), 700);
}

const MUSIC_SCREENS = ['menu', 'teams', 'pause', 'stats', 'intro'];

// Music plays in the menus, on the pause screen, in goal replays and in every stoppage. Never
// while the puck is live.
function wantMusic() {
  if (!musicOn) {
    return false;
  }
  if (MUSIC_SCREENS.includes(screen)) {
    return true;
  }
  if (isCountingDown()) {
    return false;
  }
  if (screen) {
    return isMusicPlaying();
  }
  const view = game.view;
  // The fanfare and the crowd own the end of the game
  if (game.mode === 'attract' || !view || view.ph === 'over') {
    return false;
  }
  if (isReplayPlaying()) {
    return true;
  }
  if (secondsSinceHorn() < 3.2) {
    return false; // let the goal horn ring out first
  }
  return !!game.replay || view.ph !== 'play';
}

// Starts, stops or changes the music to match what is on the screen
export function updateMusic() {
  if (!ac) {
    return;
  }
  const wanted = wantMusic();
  const wantedTrack = isReplayPlaying() ? 'replay' : 'theme';
  if (isMusicPlaying() && (!wanted || track !== wantedTrack)) {
    stopMusic(); // the old track fades out under the new one
  }
  if (wanted && !isMusicPlaying()) {
    startMusic(wantedTrack);
  }
}

export function scheduleMusic() {
  if (!isMusicPlaying()) {
    return;
  }
  const { bars, stepLength, playStep } = TRACKS[track];
  while (nextStepAt < ac.currentTime + LOOK_AHEAD) {
    const step = nextStep % (bars * STEPS_IN_BAR);
    playStep(Math.floor(step / STEPS_IN_BAR), step % STEPS_IN_BAR, nextStepAt);
    nextStepAt += stepLength;
    nextStep++;
  }
}

// Browsers allow sound only after the first click or key press
export function initMusic() {
  const startOnFirstGesture = () => {
    unlockAudio();
    updateMusic();
  };
  addEventListener('pointerdown', startOnFirstGesture, { once: true });
  addEventListener('keydown', startOnFirstGesture, { once: true });
}
