// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Goal replays. Every rendered frame is recorded; after a goal the moments before it are shown in
// slow motion.
import { canvas } from './canvas.js';
import { $ } from './dom.js';
import { game, isLocalGame } from './state.js';

const DELAY_AFTER_GOAL = 1.3; // seconds
const SECONDS_BEFORE_GOAL = 3.2;
const SECONDS_AFTER_GOAL = 0.7;
const SLOW_MOTION = 0.6; // share of the normal speed
const HISTORY_SECONDS = 6;
const SKIP_AFTER = 1; // seconds a replay plays before it can be skipped

const history = []; // { time, view }

export function recordFrame(view) {
  history.push({ time: game.time, view });
  while (history[0].time < game.time - HISTORY_SECONDS) {
    history.shift();
  }
}

export function planReplay() {
  game.replay = { goalAt: game.time, startAt: game.time + DELAY_AFTER_GOAL, frames: null };
}

export const isReplayPlaying = () => !!(game.replay && game.replay.frames);

export function endReplay() {
  game.replay = null;
  $('replay').hidden = true;
  document.body.classList.remove('replaying');
  if (isLocalGame() && game.state.phase === 'goal') {
    game.state.phaseT = Math.min(game.state.phaseT, 0.4); // on to the faceoff
  }
}

const canSkip = () => isReplayPlaying() && game.time - game.replay.startAt >= SKIP_AFTER;

function startReplay() {
  const { goalAt } = game.replay;
  const frames = history.filter(
    ({ time }) => time >= goalAt - SECONDS_BEFORE_GOAL && time <= goalAt + SECONDS_AFTER_GOAL,
  );
  if (frames.length < 2) {
    game.replay = null;
    return;
  }
  game.replay.frames = frames;
  $('replay').hidden = false;
  document.body.classList.add('replaying');
}

// The view to show from the replay, or null when none is playing
export function replayView() {
  if (!game.replay || game.time < game.replay.startAt) {
    return null;
  }
  const secondsPlayed = game.time - game.replay.startAt;
  $('skip-hint').style.visibility = secondsPlayed >= SKIP_AFTER ? 'visible' : 'hidden';
  if (!game.replay.frames) {
    startReplay();
  }
  if (!isReplayPlaying()) {
    return null;
  }
  const { frames } = game.replay;
  const replayTime = frames[0].time + secondsPlayed * SLOW_MOTION;
  if (replayTime > frames.at(-1).time) {
    endReplay();
    return null;
  }
  return frames.findLast((frame) => frame.time <= replayTime).view;
}

export function initReplay() {
  addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && canSkip() && e.target.tagName !== 'INPUT') {
      endReplay();
    }
  });
  canvas.addEventListener('pointerdown', () => {
    if (canSkip()) {
      endReplay();
    }
  });
}
