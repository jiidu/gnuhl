// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// The measurements of the rink. x = 0..W across the ice, z = 0..L along it; the top end is z = 0.
// Team 0 attacks the top goal and team 1 the bottom goal, so GOALS[team] is the one it shoots at.

export const W = 150;
export const L = 300;
export const R = 24; // radius of the corners
export const MID = 75; // the middle across the ice
export const POST_L = MID - 9;
export const POST_R = MID + 9;

// z = the goal line, back = the back of the net, dir = direction from the goal towards centre ice
export const GOALS = [
  { z: 30, back: 19, dir: 1 },
  { z: L - 30, back: L - 19, dir: -1 },
];

// The painted lines and circles
export const LAYOUT = {
  blue: [L / 2 - 40, L / 2 + 40],
  center: L / 2,
  circleX: [MID - 38, MID + 38],
  circleZ: [GOALS[0].z + 38, GOALS[1].z - 38],
  circleR: 26,
  neutralZ: [L / 2 - 22, L / 2 + 22],
};
