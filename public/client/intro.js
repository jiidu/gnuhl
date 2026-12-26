// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The matchup screen before a game and the 3-2-1 PUCK OFF countdown at every faceoff.
import { cheer } from './audio/crowd-sounds.js';
import { playSound } from './audio/effects.js';
import { updateMusic } from './audio/music.js';
import { $ } from './dom.js';
import { hideScreens, screen, show } from './menus/screens.js';
import { dropUnplayedTime } from './simulation.js';
import { game, isLocalGame } from './state.js';
import { TEAMS, jerseyStripes } from './teams.js';

const BEAT_SECONDS = 0.8;
const PUCK_OFF_BEAT = 3; // beats 0, 1 and 2 show 3, 2 and 1
const TV_INTRO_SECONDS = 9; // GnuTV has no controls to read, so its intro goes on by itself

const introEl = $('intro');
const countdownEl = $('countdown');

// ---- What the countdown looks and sounds like ----

const GO = 'PUCK OFF!';

function showCount(text) {
  if (!text) {
    countdownEl.innerHTML = '';
    return;
  }
  const isGo = text === GO;
  countdownEl.className = isGo ? 'countdown go' : 'countdown';
  countdownEl.innerHTML = `<span>${text}</span>`;
  if (isGo) {
    playSound('countdownGo');
    cheer(0.5);
  } else {
    playSound('countdownBeat');
  }
}

// ---- Games in this browser: the client counts and the rink waits ----

let beat = -1; // the beat that is on the screen, or -1 when nothing is counting
let secondsInBeat = 0;
let secondsInIntro = 0;
let faceoffCounted = false; // this faceoff has had its countdown

export const isCountingDown = () => beat >= 0;
export const isWaitingForPuckOff = () => beat >= 0 && beat < PUCK_OFF_BEAT;

function startCountdown() {
  beat = 0;
  secondsInBeat = 0;
  playBeat();
}

function playBeat() {
  const isGo = beat === PUCK_OFF_BEAT;
  showCount(isGo ? GO : String(PUCK_OFF_BEAT - beat));
  if (isGo) {
    game.paused = false;
    game.frozen = false;
    if (game.state.phase === 'faceoff') {
      game.state.phase = 'play';
      game.state.phaseT = 0;
    }
  }
  updateMusic();
}

export function cancelCountdown() {
  beat = -1;
  netCount = '';
  countdownEl.innerHTML = '';
  game.frozen = false;
  faceoffCounted = false;
}

// Every faceoff, also after a goal, waits for the countdown, which starts once the replay and any
// menu are gone
export function holdFaceoff() {
  if (!isLocalGame()) {
    return;
  }
  if (game.state.phase !== 'faceoff') {
    faceoffCounted = false;
    return;
  }
  if (faceoffCounted) {
    return;
  }
  game.frozen = true;
  dropUnplayedTime();
  if (!screen && !game.replay && !isCountingDown()) {
    faceoffCounted = true;
    startCountdown();
  }
}

// ---- The matchup screen ----

export function startIntro() {
  for (const [side, team] of [
    ['home', TEAMS[0]],
    ['away', TEAMS[1]],
  ]) {
    $('iv-city-' + side).textContent = team.team.city.toUpperCase();
    $('iv-nick-' + side).textContent = team.team.name.toUpperCase();
    $('iv-st-' + side).style.background = jerseyStripes(team);
  }
  const onTv = game.mode === 'tv';
  introEl.querySelector('.ctrlwin').style.display = onTv ? 'none' : ''; // nothing to control
  introEl.querySelector('.introskip').textContent = onTv
    ? 'CLICK OR PRESS ENTER TO START'
    : 'READY? CLICK, PRESS ENTER OR GAMEPAD START';
  secondsInIntro = 0;
  show('intro');
}

// The player is ready: 3-2-1 runs over the frozen rink, and on PUCK OFF! the game is live at once
export function skipIntro() {
  if (screen === 'intro' && !isCountingDown()) {
    beat = 0; // before the screen closes, so that the music stops
    hideScreens();
    startCountdown();
  }
}

export function updateIntro(dt) {
  if (screen === 'intro') {
    secondsInIntro += dt;
    if (game.mode === 'tv' && secondsInIntro > TV_INTRO_SECONDS) {
      skipIntro();
    }
    return;
  }
  if (!isCountingDown()) {
    return;
  }
  secondsInBeat += dt;
  if (secondsInBeat < BEAT_SECONDS) {
    return;
  }
  secondsInBeat = 0;
  beat++;
  if (beat > PUCK_OFF_BEAT) {
    beat = -1;
    showCount('');
  } else {
    playBeat();
  }
}

// ---- Online and hosted games: the room holds the faceoff and says how long is left ----

const NET_COUNT_FROM = 2.45; // seconds left when the first beat shows (a little over 3 beats)

let netCount = ''; // what is on the screen: '3', '2', '1', GO or nothing
let netCountAt = 0;

function netCountFor(view) {
  if (view.ph === 'faceoff' && view.ft > 0 && view.ft <= NET_COUNT_FROM) {
    return String(Math.min(PUCK_OFF_BEAT, Math.ceil(view.ft / BEAT_SECONDS)));
  }
  if (netCount === GO) {
    return game.time - netCountAt < BEAT_SECONDS ? GO : ''; // it stays for a beat
  }
  return netCount === '1' && view.ph === 'play' ? GO : '';
}

export function updateNetCountdown(view) {
  const count = netCountFor(view);
  if (count !== netCount) {
    netCount = count;
    netCountAt = game.time;
    showCount(count);
  }
}

export function initIntro() {
  introEl.addEventListener('pointerdown', (e) => {
    if (e.button === 0) {
      skipIntro();
    }
  });
  addEventListener('keydown', (e) => {
    if (screen === 'intro' && e.code === 'Enter') {
      e.preventDefault();
      skipIntro();
    }
  });
}
