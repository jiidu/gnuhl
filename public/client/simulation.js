// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Steps the simulation at a fixed rate, whatever the screen's refresh rate is, and blends the
// last two steps into the view that is drawn.
import * as Sim from '../sim.js';
import { handleEvent } from './events.js';
import { blendSnapshots } from './net/snapshots.js';
import { game } from './state.js';

const STEPS_PER_SECOND = 60;
export const STEP_SECONDS = 1 / STEPS_PER_SECOND;

let previous = null; // the snapshots before and after the latest step
let current = null;
let unplayedSeconds = 0; // time that has passed but does not fill a whole step yet

export function useState(state) {
  game.state = state;
  previous = null;
  current = null;
}

export function dropUnplayedTime() {
  unplayedSeconds = 0;
}

// stepOnce plays one step and returns the events that happened in it
export function advanceSimulation(seconds, stepOnce) {
  unplayedSeconds += seconds;
  while (unplayedSeconds >= STEP_SECONDS) {
    previous = current ?? Sim.snapshot(game.state);
    const events = stepOnce();
    current = Sim.snapshot(game.state);
    events.forEach(handleEvent);
    unplayedSeconds -= STEP_SECONDS;
  }
}

export function simulationView() {
  current ??= Sim.snapshot(game.state);
  if (!previous) {
    return current;
  }
  return blendSnapshots(previous, current, Math.min(1, unplayedSeconds * STEPS_PER_SECOND));
}
