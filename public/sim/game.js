// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// The course of a game: faceoff, play, goal, and the end. One call of step() is one step of time.
import { updateGoalies } from './goalies.js';
import { movePlayers, rememberButtons } from './players.js';
import { updatePuck } from './puck.js';
import { K } from './rules.js';
import { addEvent, faceoff } from './state.js';

const OVER_SECONDS = 9; // the celebration after a game

function stepFaceoff(s, inputs, dt) {
  s.phaseT -= dt;
  s.players.forEach((player) => rememberButtons(player, inputs[player.i]));
  updateGoalies(s, dt);
  if (s.phaseT <= 0) {
    s.phase = 'play';
  }
}

function startNewGame(s) {
  s.score = [0, 0];
  s.clock = 0;
  s.winner = -1;
}

// After a goal (and its replay), and after the end of a game
function stepBreak(s, inputs, dt) {
  s.phaseT -= dt;
  movePlayers(s, inputs, dt, false);
  updateGoalies(s, dt);
  if (s.phaseT > 0) {
    return;
  }
  const winner = s.score.findIndex((goals) => goals >= K.WIN_GOALS);
  if (s.phase === 'goal' && winner >= 0) {
    s.phase = 'over';
    s.phaseT = s.overTime || OVER_SECONDS;
    s.winner = winner;
    addEvent(s, { t: 'over', score: s.score.slice(), winner });
    return;
  }
  if (s.phase === 'over') {
    startNewGame(s);
  }
  faceoff(s);
}

// inputs: one per slot, see EMPTY in state.js
export function step(s, inputs, dt) {
  s.t += dt;
  if (s.phase === 'faceoff') {
    stepFaceoff(s, inputs, dt);
  } else if (s.phase === 'play') {
    s.clock += dt;
    movePlayers(s, inputs, dt, true);
    updatePuck(s, dt);
    updateGoalies(s, dt);
  } else {
    stepBreak(s, inputs, dt);
  }
}
