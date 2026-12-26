// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// The part of the state that the browsers draw, as small as possible because an online room sends
// it 30 times a second. Raise PROTOCOL (version.js) when this changes.
import { speedOf } from './geometry.js';

// Where each number is in a player's array
export const PLAYER = {
  X: 0,
  Z: 1,
  FACING_X: 2,
  FACING_Z: 3,
  STUNNED: 4,
  SIDE: 5,
  WINDUP: 6,
  DEFLECTING: 7,
  SPEED: 8,
  LUNGING: 9,
  DEKING: 10,
  STICK_X: 11,
  STICK_Z: 12,
  CALL: 13, // 0 or CALL_SHOT; versions before 0.4.18 also had 1, a call for a pass
  SKATE: 14, // see SKATE in poses.js
  LEAN: 15,
  SWINGING: 17, // 16 and 18 are not in use any more
  DASHING: 19,
  HELMET: 20,
};

export const CALL_SHOT = 2; // stands in front of the net and wants the shot

const SAUCER_PEAK = 7; // the height of a saucer pass and of a slapshot, in pixels
const SHOT_PEAK = 13;

const oneDecimal = (value) => Math.round(value * 10) / 10;
const twoDecimals = (value) => Math.round(value * 100) / 100;
const flag = (isOn) => (isOn ? 1 : 0);

function puckHeight(puck) {
  if (puck.air > 0) {
    return oneDecimal(Math.sin(Math.PI * (1 - puck.air / puck.airT)) * SAUCER_PEAK);
  }
  if (puck.owner < 0 && puck.lift > 0) {
    const share = Math.min(1, Math.abs(puck.z - puck.shotFromZ) / puck.liftLength);
    return oneDecimal(puck.lift * SHOT_PEAK * share);
  }
  return 0;
}

function playerNumbers(player) {
  const numbers = new Array(21).fill(0);
  numbers[PLAYER.X] = oneDecimal(player.x);
  numbers[PLAYER.Z] = oneDecimal(player.z);
  numbers[PLAYER.FACING_X] = twoDecimals(player.fx);
  numbers[PLAYER.FACING_Z] = twoDecimals(player.fz);
  numbers[PLAYER.STUNNED] = flag(player.stun > 0);
  numbers[PLAYER.SIDE] = player.side;
  numbers[PLAYER.WINDUP] = player.windup >= 0 ? twoDecimals(player.windup) : -1;
  numbers[PLAYER.DEFLECTING] = flag(player.deflect);
  numbers[PLAYER.SPEED] = oneDecimal(speedOf(player));
  numbers[PLAYER.LUNGING] = flag(player.checkT > 0);
  numbers[PLAYER.DEKING] = flag(player.dekeT > 0);
  numbers[PLAYER.STICK_X] = oneDecimal(player.stickX);
  numbers[PLAYER.STICK_Z] = oneDecimal(player.stickZ);
  numbers[PLAYER.CALL] = player.callShot ? CALL_SHOT : 0;
  numbers[PLAYER.SKATE] = player.skate;
  numbers[PLAYER.LEAN] = player.lean;
  numbers[PLAYER.SWINGING] = flag(player.swingT > 0);
  numbers[PLAYER.DASHING] = flag(player.dashT > 0);
  numbers[PLAYER.HELMET] = flag(player.helmet);
  // Older browsers of the same protocol still read these
  numbers[16] = -1;
  numbers[18] = 1;
  return numbers;
}

function celebratingTeam(s) {
  if (s.phase === 'goal') {
    return s.lastGoal;
  }
  return s.phase === 'over' ? s.winner : -1;
}

export function snapshot(s) {
  const { puck } = s;
  return {
    c: oneDecimal(s.clock),
    ph: s.phase,
    sc: s.score.slice(),
    ft: s.phase === 'faceoff' ? oneDecimal(s.phaseT) : 0, // time left, for the 3-2-1
    ot: s.phase === 'over' ? oneDecimal(s.phaseT) : 0, // time left until the next online game
    cel: celebratingTeam(s), // the team that is celebrating, or -1
    pk: [oneDecimal(puck.x), oneDecimal(puck.z), puck.owner, puckHeight(puck)],
    p: s.players.map(playerNumbers),
    g: s.goalies.map((goalie) => [oneDecimal(goalie.x), oneDecimal(goalie.z), goalie.pose]),
    n: s.players.map((player) => (player.bot ? player.botName : player.name)),
  };
}
