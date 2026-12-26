// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Goal replays.
import { cv } from './canvas.js';
import { $ } from './dom.js';
import { counted } from './modes.js';
import { game } from './state.js';

// Every rendered frame is recorded; after a goal the moments before it are shown in slow motion.
export const frameHistory = [];

export const replayEl = $('replay');

const skipHint = $('skip-hint');

export function endReplay() {
  game.replay = null;
  replayEl.hidden = true;
  document.body.classList.remove('replaying');
  if (counted() && game.state.phase === 'goal') {
    game.state.phaseT = Math.min(game.state.phaseT, 0.4);
  }
}

// Enter or a click skips a goal replay, but only after it has played for a full second
const canSkip = () => game.replay && game.replay.frames && game.time - game.replay.startAt >= 1;

export function replayView() {
  if (!game.replay || game.time < game.replay.startAt) {
    return null;
  }
  skipHint.style.visibility = game.time - game.replay.startAt >= 1 ? 'visible' : 'hidden';
  if (!game.replay.frames) {
    game.replay.frames = frameHistory.filter(
      (f) => f.t >= game.replay.goalT - 3.2 && f.t <= game.replay.goalT + 0.7,
    );
    if (game.replay.frames.length < 2) {
      game.replay = null;
      return null;
    }
    replayEl.hidden = false;
    document.body.classList.add('replaying');
  }
  const fr = game.replay.frames;
  const rt = fr[0].t + (game.time - game.replay.startAt) * 0.6;
  if (rt > fr[fr.length - 1].t) {
    endReplay();
    return null;
  }
  let i = 0;
  while (i < fr.length - 1 && fr[i + 1].t <= rt) {
    i++;
  }
  return fr[i].v;
}

export function initReplay() {
  addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && canSkip() && e.target.tagName !== 'INPUT') {
      endReplay();
    }
  });

  cv.addEventListener('pointerdown', () => {
    if (canSkip()) {
      endReplay();
    }
  });
}
