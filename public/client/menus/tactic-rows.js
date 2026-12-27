// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The rows that tell the bot teammate how to play. See character.js for what a row is.
import { PLAYBOOK, TACTIC_CHOICES, playbookNameOf } from '../../sim.js';
import { nextOf } from './choices.js';
import { changeTactics, choosePlay, tactics } from '../tactics.js';

const AMOUNT_TEXTS = { seldom: 'SELDOM', normal: 'NORMAL', often: 'OFTEN' };

const SPOT_TEXTS = {
  point: 'BLUE LINE',
  slot: 'SLOT',
  farSide: 'FAR SIDE',
  wall: 'BY THE BOARDS',
  backDoor: 'BACK DOOR',
  tip: 'NET: TIP',
  screen: 'NET: SCREEN',
};

const PLAN_TEXTS = {
  decide: 'HIS OWN CALL',
  giveBack: 'PASSES BACK',
  shoot: 'SHOOTS',
  drive: 'DRIVES THE NET',
};

const PLAY_TEXTS = {
  free: 'FREE PLAY',
  pointShot: 'POINT SHOT',
  tipIn: 'TIP-IN',
  screen: 'SCREEN',
  crossIce: 'CROSS-ICE',
  giveAndGo: 'GIVE AND GO',
};
const PLAY_NAMES = Object.keys(PLAYBOOK);

const createRow = (key, label, texts) => ({
  label: () => label,
  text: () => texts[tactics[key]],
  change: (direction) =>
    changeTactics({ [key]: nextOf(TACTIC_CHOICES[key], tactics[key], direction) }),
});

export const TACTIC_ROWS = {
  passing: createRow('passing', 'PASSES TO ME', AMOUNT_TEXTS),
  shooting: createRow('shooting', 'SHOOTS', AMOUNT_TEXTS),
  hitting: createRow('hitting', 'HITS', AMOUNT_TEXTS),
  play: {
    label: () => 'SET PLAY',
    text: () => PLAY_TEXTS[playbookNameOf(tactics)] ?? 'MY OWN',
    change: (direction) => choosePlay(nextOf(PLAY_NAMES, playbookNameOf(tactics), direction)),
  },
  // The steps of the play: changing one makes it the player's own
  carrySpot: createRow('carrySpot', '1 I HAVE IT', SPOT_TEXTS),
  deepSpot: createRow('deepSpot', '2 I GO DEEP', SPOT_TEXTS),
  withPuck: createRow('withPuck', '3 HE HAS IT', PLAN_TEXTS),
  returnSpot: createRow('returnSpot', '4 HE PASSED', SPOT_TEXTS),
};
