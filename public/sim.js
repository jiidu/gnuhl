// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// The game logic, the same in the browser and on the server (Node). This is all that the rest of
// the code uses of it: create a state, ask the bots for their inputs, step, and take a snapshot.
export { botInput } from './sim/bots/index.js';
export {
  PLAYBOOK,
  PLAY_STEPS,
  SPOTS,
  TACTIC_CHOICES,
  cleanTactics,
  playbookNameOf,
} from './sim/bots/tactics.js';
export { step } from './sim/game.js';
export { SKATE } from './sim/poses.js';
export { GOALS, L, LAYOUT, MID, POST_L, POST_R, R, W } from './sim/rink.js';
export { applyRules, K, RULE_KEYS, STEP_SECONDS } from './sim/rules.js';
export { CALL_SHOT, PLAYER, snapshot } from './sim/snapshot.js';
export { createState, EMPTY, faceoff } from './sim/state.js';
export { PROTOCOL, VERSION } from './sim/version.js';
