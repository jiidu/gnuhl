// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The music: the theme of the menus and stoppages, and the tense track under goal replays.
import { intro } from '../intro.js';
import { screen } from '../menus/screens.js';
import { game } from '../state.js';
import { ac, unlockAudio } from './context.js';
import { hornAt } from './effects.js';
import {
  bass,
  bell,
  hornSection,
  kick,
  music,
  noiseHit,
  pad,
  riser,
  snare,
  softBass,
  strings,
  timp,
  tom,
} from './instruments.js';

const BPM = 92;

const S16 = 60 / BPM / 4;

function startMusic(track) {
  if (!ac || music.playing || !music.on) {
    return;
  }
  music.track = track || 'theme';
  music.out = ac.createGain();
  music.out.connect(ac.destination);
  // The replay music fades in under the goal horn; the theme starts at once
  if (music.track === 'replay') {
    music.out.gain.setValueAtTime(0.0001, ac.currentTime);
    music.out.gain.linearRampToValueAtTime(0.45, ac.currentTime + 1.2);
  } else {
    music.out.gain.value = 0.26;
  }
  const len = ac.sampleRate * 0.3;
  const b = ac.createBuffer(1, len, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = Math.random() * 2 - 1;
  }
  music.noise = b;
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = i / 512 - 1;
    curve[i] = Math.tanh(x * 6);
  }
  music.dist = curve;
  music.playing = true;
  music.next = ac.currentTime + 0.1;
  music.step = 0;
}

function stopMusic() {
  music.playing = false;
  const o = music.out;
  music.out = null;
  if (o) {
    const t = ac.currentTime;
    o.gain.setValueAtTime(o.gain.value, t);
    o.gain.linearRampToValueAtTime(0, t + 0.6);
    setTimeout(() => o.disconnect(), 700);
  }
}

// Chords per bar: D, Bm, G, A | D, Bm, G, D (root for the bass, then the pad's notes)
const ROOTS = [38, 35, 43, 45, 38, 35, 43, 38];

const PADS = [
  [62, 66, 69],
  [62, 66, 71],
  [62, 67, 71],
  [61, 64, 69],
  [62, 66, 69],
  [62, 66, 71],
  [62, 67, 71],
  [62, 66, 69],
];

// The tune: [step in the bar, MIDI note, length in steps]. Only in bars 1-2 and 5-6; the rest is space.
const THEME = [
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

export function scheduleMusic() {
  if (!music.playing || !ac) {
    return;
  }
  if (music.track === 'replay') {
    return scheduleReplay();
  }
  while (music.next < ac.currentTime + 0.25) {
    const st = music.step % 128;
    const bar = (st / 16) | 0;
    const s = st % 16;
    const t = music.next;
    const root = ROOTS[bar];
    if (s === 0) {
      pad(t, PADS[bar], S16 * 16, 0.05);
    }
    if (s === 0 || s === 8) {
      softBass(t, root, S16 * 7);
      kick(t, s ? 0.35 : 0.5);
    }
    if (s === 4 || s === 12) {
      noiseHit(t, 6000, 0.02, 0.06, 10000);
    } // a quiet hat on 2 and 4
    for (const [ns, m, len] of THEME[bar]) {
      if (ns === s) {
        bell(t, m, S16 * len * 0.95);
      }
    }
    music.next += S16;
    music.step++;
  }
}

// D minor over a pedal: a pulsing low ostinato, a heartbeat kick, high strings creeping up by
// half steps, and a riser and snare roll into the top of every 4 bars.
const R16 = 60 / 96 / 4;

const R_CHORDS = [
  [50, 53, 57],
  [50, 53, 58],
  [50, 53, 57],
  [51, 55, 58],
]; // Dm, Dm(b6), Dm, Eb

const R_CREEP = [69, 70, 71, 72]; // A, Bb, B, C: one step closer each bar

function scheduleReplay() {
  while (music.next < ac.currentTime + 0.25) {
    const st = music.step % 64;
    const bar = (st / 16) | 0;
    const s = st % 16;
    const t = music.next;
    const ch = R_CHORDS[bar];
    // Heartbeat: a double kick on every beat pair, toms closing each bar
    if (s === 0 || s === 3 || s === 8 || s === 11) {
      kick(t, s % 8 ? 0.55 : 0.85);
    }
    if (s === 14) {
      tom(t, 98, 0.6);
    }
    if (s === 15) {
      tom(t, 82, 0.7);
    }
    // Low ostinato on the pedal D, accent every beat; bass doubles it below
    strings(t, [38, 38, 45, 38][s % 4] + 12, R16 * 0.8, s % 4 === 0 ? 1.7 : 1.1);
    if (s % 4 === 0) {
      bass(t, 38, R16 * 3);
    }
    // High strings hold a creeping note over the bar, and the chord's top answers on the off-beat
    if (s === 0) {
      strings(t, R_CREEP[bar], R16 * 15, 1.4);
      strings(t, R_CREEP[bar] + 12, R16 * 15, 0.8);
    }
    if (s === 8) {
      hornSection(t, [ch[0], ch[2]], R16 * 6, 0.11);
    }
    if (s === 0 && bar === 0) {
      timp(t, 50, 0.9);
    }
    // The last bar winds up: a snare roll that grows and a riser into the top
    if (bar === 3) {
      if (s >= 8) {
        snare(t, 0.25 + (s - 8) * 0.08);
      }
      if (s === 0) {
        riser(t, R16 * 16);
      }
    } else if (s === 12) {
      snare(t, 0.45);
    }
    music.next += R16;
    music.step++;
  }
}

// Music plays in the menus, on the pause screen, in goal replays and in every stoppage. Never while the puck is live.
function wantMusic() {
  if (!music.on) {
    return false;
  }
  if (screen === 'menu' || screen === 'teams' || screen === 'pause' || screen === 'stats') {
    return true;
  }
  if (screen === 'intro') {
    return true;
  }
  if (intro && intro.step >= 0) {
    return false;
  }
  if (screen) {
    return music.playing;
  }
  if (game.mode === 'attract' || !game.lastView) {
    return false;
  }
  if (game.lastView.ph === 'over') {
    return false;
  } // the fanfare and the crowd own the end of the game
  if (game.replay && game.replay.frames) {
    return true;
  } // the replay has its own music, fading in under the horn
  if (game.time - hornAt < 3.2) {
    return false;
  } // let the goal horn ring out first
  return !!game.replay || game.lastView.ph !== 'play';
}

export function menuMusic() {
  if (!ac) {
    return;
  }
  const w = wantMusic();
  const track = game.replay && game.replay.frames ? 'replay' : 'theme';
  if (w && music.playing && music.track !== track) {
    stopMusic();
  } // switch tracks: the old one fades out
  if (w && !music.playing) {
    startMusic(track);
  } else if (!w && music.playing) {
    stopMusic();
  }
}

const firstGesture = () => {
  unlockAudio();
  menuMusic();
};

export function initMusic() {
  addEventListener('pointerdown', firstGesture, { once: true });

  addEventListener('keydown', firstGesture, { once: true });
}
