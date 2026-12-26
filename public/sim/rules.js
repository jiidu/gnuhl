// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// The numbers behind the feel of the game. Distances are rink units (the rink is 150 x 300),
// times are seconds and speeds are rink units per second.

export const STEP_SECONDS = 1 / 60; // the simulation always runs 60 steps a second

export const K = {
  // Skating
  ACC: 112, // acceleration
  MAXV: 54, // top speed
  MAXV_PUCK: 48, // top speed with the puck
  FRIC: 2.0, // how fast a player who does not push slows down
  TURN: 8, // how fast the player turns to face the way he skates
  STOP_BRAKE: 3.2, // braking power of a hockey stop
  CROSS_BOOST: 1.3, // extra acceleration from crossovers
  PLAYER_BOUNCE: 0.35, // share of the speed left after running into the boards

  // The dash: a short burst of speed
  DASH_V: 100,
  DASH_T: 0.28, // how long it lasts
  DASH_CD: 1.0, // time until the next one

  // The stick
  STICK: 7, // distance of the blade from the player when nobody aims it
  STICK_MIN: 5, // the closest and the farthest an aimed blade can be
  STICK_MAX: 12,
  BLADE_V: 135, // how fast an aimed blade moves
  SWEEP_DEKE: 12, // a sweep this long with the puck is a deke

  // The puck
  PUCK_FRIC: 0.5,
  PUCK_BOUNCE: 0.65,
  REACH: 7, // how close to the blade the puck can be played
  PICK_R: 10, // the same for a slow loose puck
  FEED_R: 15, // the same for a pass from the teammate
  DEFLECT_R: 9, // the same for a tip
  PICK_V: 140, // a faster puck cannot be caught, only blocked
  DEFLECT_MIN: 75, // a slower puck is caught, not tipped

  // Passes and shots. A tap shorter than PASS_TAP passes, a hold from SLAP_HOLD on is a slapshot.
  PASS_TAP: 0.15,
  PASS_V: 125,
  SAUCER_HOLD: 0.18, // a bot's pass button: held longer than this it is a saucer pass
  SAUCER_V: 112,
  WRIST_V: 160,
  SLAP_HOLD: 0.42,
  SLAP_MIN: 185,
  SLAP_MAX: 275,

  // Defending
  STEAL: 1.8, // steals per second with the stick on the puck
  CHECK_CD: 1.0, // time until the next body check
  HIT_V: 44, // the slowest closing speed that is a hit
  HIT_SPAN: 45, // a hit this much faster has full power

  // Dekes
  DEKE_T: 0.35,
  DEKE_CD: 0.55,
  SPIN_T: 0.42, // the length of a spin-o-rama

  // The course of a game
  WIN_GOALS: 3,
  GOAL_PAUSE: 8, // time for the celebration and the replay

  // Bots
  BOT_SPEED: 1.0,
  BOT_AGILE: 1.45, // they turn and stop this much harder than humans
  BOT_THINK: 0.18, // time between two decisions
  BOT_STEAL: 0.4, // their share of STEAL

  // Scoring: a clean shot the goalie sees is nearly always saved. Goals come from a dangle (the
  // goalie faked), a tip-in, a one-timer off a lateral pass or a screen in front of him; each
  // number is the share of the saves that it takes away.
  GOALIE_V: 44,
  SAVE_CLEAN: 0.95,
  DANGLE: 0.5,
  TIP: 0.48,
  ONE_T: 0.45,
  SCREEN: 0.32,
  ONE_T_WIN: 0.35, // a shot this soon after the pass is a one-timer
};

// Rules a server may override in its config (numbers only); see server.config.example.json
export const RULE_KEYS = [
  'FEED_R',
  'WIN_GOALS',
  'GOAL_PAUSE',
  'ACC',
  'MAXV',
  'MAXV_PUCK',
  'WRIST_V',
  'SLAP_MIN',
  'SLAP_MAX',
  'PASS_V',
  'SAUCER_V',
  'CHECK_CD',
  'HIT_V',
  'DASH_V',
  'DASH_CD',
  'GOALIE_V',
  'BOT_SPEED',
  'BOT_THINK',
  'BOT_STEAL',
  'STEAL',
  'SAVE_CLEAN',
  'DANGLE',
  'TIP',
  'ONE_T',
  'SCREEN',
];

// Returns the rules that were taken into use
export function applyRules(rules) {
  const applied = {};
  for (const key of RULE_KEYS) {
    if (rules && Number.isFinite(rules[key])) {
      K[key] = rules[key];
      applied[key] = rules[key];
    }
  }
  return applied;
}
