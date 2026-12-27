// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// What a human can tell the bot teammate to do. Every bot has tactics, but only the teammate of a
// human follows other ones than the usual.

export const AMOUNT = { SELDOM: 'seldom', NORMAL: 'normal', OFTEN: 'often' };

// Where the teammate goes in the attacking zone: `wide` to the side from the middle, on the other
// side than the human, and `depth` out from the goal line
export const SPOTS = {
  point: { wide: 26, depth: 74 }, // the blue line
  slot: { wide: 8, depth: 40 },
  farSide: { wide: 24, depth: 36 }, // for a one-timer off a cross-ice pass
  wall: { wide: 46, depth: 52 },
  backDoor: { wide: 14, depth: 14 },
  tip: { wide: 4, depth: 13, isStickDown: true },
  screen: { wide: 0, depth: 16, isInShootingLane: true }, // blocks the goalie's view
};

// What the teammate does with the puck in the attacking zone
export const PLAN = {
  DECIDE: 'decide', // his own call
  GIVE_BACK: 'giveBack',
  SHOOT: 'shoot', // from the blue line he first waits for the human to get to the net
  DRIVE: 'drive', // to the net by himself, and dekes the goalie
};

const AMOUNTS = Object.values(AMOUNT);
const SPOT_NAMES = Object.keys(SPOTS);

export const TACTIC_CHOICES = {
  passing: AMOUNTS,
  shooting: AMOUNTS,
  hitting: AMOUNTS,
  // The steps of the set play
  carrySpot: SPOT_NAMES, // the human has the puck
  deepSpot: SPOT_NAMES, // the human has it close to the goal line or behind it
  withPuck: Object.values(PLAN), // the teammate has it
  returnSpot: SPOT_NAMES, // the teammate has passed it back
};

// Ready-made set plays. The first one is how the teammate plays when nobody tells him anything.
export const PLAYBOOK = {
  free: {
    carrySpot: 'point',
    deepSpot: 'slot',
    withPuck: PLAN.DECIDE,
    returnSpot: 'point',
  },
  pointShot: {
    carrySpot: 'point',
    deepSpot: 'point',
    withPuck: PLAN.SHOOT,
    returnSpot: 'point',
  },
  tipIn: {
    carrySpot: 'tip',
    deepSpot: 'tip',
    withPuck: PLAN.GIVE_BACK,
    returnSpot: 'tip',
  },
  screen: {
    carrySpot: 'screen',
    deepSpot: 'slot',
    withPuck: PLAN.GIVE_BACK,
    returnSpot: 'screen',
  },
  crossIce: {
    carrySpot: 'farSide',
    deepSpot: 'farSide',
    withPuck: PLAN.SHOOT,
    returnSpot: 'farSide',
  },
  giveAndGo: {
    carrySpot: 'wall',
    deepSpot: 'slot',
    withPuck: PLAN.GIVE_BACK,
    returnSpot: 'backDoor',
  },
};
export const PLAY_STEPS = Object.keys(PLAYBOOK.free);

const USUAL_TACTICS = {
  passing: AMOUNT.NORMAL,
  shooting: AMOUNT.NORMAL,
  hitting: AMOUNT.NORMAL,
  ...PLAYBOOK.free,
};

// Tactics from storage: only the known settings, and the usual one for each that is missing or not
// possible
export function cleanTactics(raw) {
  const tactics = { ...USUAL_TACTICS };
  for (const [key, choices] of Object.entries(TACTIC_CHOICES)) {
    if (choices.includes(raw?.[key])) {
      tactics[key] = raw[key];
    }
  }
  return tactics;
}

// The name of the ready-made play with the same steps, or null when it is the human's own
export function playbookNameOf(tactics) {
  const isSame = (play) => PLAY_STEPS.every((step) => PLAYBOOK[play][step] === tactics[step]);
  return Object.keys(PLAYBOOK).find(isSame) ?? null;
}
