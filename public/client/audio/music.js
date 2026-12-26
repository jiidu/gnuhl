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
// The walk through the tunnel before a big game, in D minor. Eight bars of suspense: a pulsing bass
// and strings, a heartbeat and a few bells in the dark. A riser and a snare roll lead to eight bars
// where the horns play the tune over the full drums. Then it starts over.
const THEME_STEP = stepSeconds(118);
const THEME_BARS = 16;
const HORNS_ENTER = 8; // the bar where the second half begins

// One chord per bar: the root for the bass, and the notes that the strings run through
const D_MINOR = { root: 38, notes: [50, 57, 62, 65] };
const B_FLAT = { root: 34, notes: [50, 58, 62, 65] };
const C_MAJOR = { root: 36, notes: [48, 55, 60, 64] };
const F_MAJOR = { root: 41, notes: [48, 57, 60, 65] };
const G_MINOR = { root: 43, notes: [50, 58, 62, 67] };
const A_MAJOR = { root: 33, notes: [49, 57, 61, 64] };
const THEME_CHORDS = [
  ...[D_MINOR, D_MINOR, B_FLAT, C_MAJOR],
  ...[D_MINOR, F_MAJOR, G_MINOR, A_MAJOR],
  ...[D_MINOR, B_FLAT, F_MAJOR, C_MAJOR],
  ...[G_MINOR, B_FLAT, A_MAJOR, A_MAJOR],
];
const STRING_PATTERN = [0, 1, 2, 1, 3, 1, 2, 1]; // which note of the chord, eighth by eighth

// Tunes by bar: [step in the bar, note, length in steps]
const BELL_TUNE = {
  2: [
    [0, 77, 6],
    [8, 74, 8],
  ],
  3: [[0, 76, 12]],
  6: [
    [0, 79, 6],
    [8, 74, 8],
  ],
  7: [[0, 73, 12]],
};
const HORN_TUNE = {
  8: [
    [0, 62, 6],
    [6, 65, 2],
    [8, 69, 8],
  ],
  9: [
    [0, 70, 6],
    [6, 69, 2],
    [8, 65, 8],
  ],
  10: [
    [0, 69, 6],
    [6, 67, 2],
    [8, 65, 8],
  ],
  11: [
    [0, 64, 8],
    [8, 67, 8],
  ],
  12: [
    [0, 70, 6],
    [6, 69, 2],
    [8, 67, 8],
  ],
  13: [
    [0, 65, 8],
    [8, 70, 8],
  ],
  14: [[0, 69, 16]],
  15: [
    [0, 73, 6],
    [8, 69, 6],
  ],
};

function playTune(tune, bar, step, play) {
  for (const [tuneStep, note, length] of tune[bar] ?? []) {
    if (tuneStep === step) {
      play(note, THEME_STEP * length * 0.95);
    }
  }
}

function playThemeDrums(bar, step, start) {
  const isFull = bar >= HORNS_ENTER;
  if (isFull) {
    if (step === 0 || step === 6 || step === 8) {
      playKick(start, step === 6 ? 0.5 : 0.8);
    }
    if (step === 4 || step === 12) {
      playSnare(start, 0.5);
    }
    if (step % 4 === 2) {
      playHat({ start, lowCut: 6000, highCut: 10000, volume: 0.03, duration: 0.05 });
    }
  } else if (step === 0 || step === 3) {
    playKick(start, step === 0 ? 0.7 : 0.45); // the heartbeat
  }
  if (step === 0 && bar % HORNS_ENTER === 0) {
    playTimpani(start, 38, 0.9);
  }
  // Toms close every fourth bar
  if (bar % 4 === 3 && step >= 12) {
    playTom(start, 130 - (step - 12) * 14, 0.5);
  }
}

// The last bar before the horns: a riser and a snare roll that grows
function playBuildUp(step, start) {
  if (step === 0) {
    playRiser(start, THEME_STEP * STEPS_IN_BAR);
  }
  if (step >= 8) {
    playSnare(start, 0.12 + (step - 8) * 0.05);
  }
}

function playThemeStep(bar, step, start) {
  const { root, notes } = THEME_CHORDS[bar];
  if (step % 2 === 0) {
    const isAccent = step % 8 === 0;
    playBass(start, root, THEME_STEP * 1.7);
    const note = notes[STRING_PATTERN[step / 2]];
    playStrings(start, note, THEME_STEP * 1.6, isAccent ? 1.1 : 0.75);
  }
  if (step === 0) {
    playPad(start, notes.slice(1), THEME_STEP * STEPS_IN_BAR, 0.05);
  }
  playThemeDrums(bar, step, start);
  if (bar === HORNS_ENTER - 1) {
    playBuildUp(step, start);
  }
  playTune(BELL_TUNE, bar, step, (note, seconds) => playBell(start, note, seconds));
  playTune(HORN_TUNE, bar, step, (note, seconds) =>
    playHorns(start, [note - 12, note], seconds, 0.1),
  );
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
  theme: { bars: THEME_BARS, stepLength: THEME_STEP, playStep: playThemeStep },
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

const MUSIC_SCREENS = ['menu', 'story', 'character', 'teams', 'pause', 'stats', 'intro'];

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
