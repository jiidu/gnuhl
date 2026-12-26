// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// What a bot sees on the ice.
import { distance, pointAlong, shareAlong } from '../geometry.js';
import { K } from '../rules.js';
import { opponentsOf } from '../state.js';

const LANE_WIDTH = 8;
const BLUE_LINE_DEPTH = 82;

// Is the line from the puck to the target free of opposing skaters?
export function isLaneOpen(s, player, target) {
  return opponentsOf(s, player).every((opponent) => {
    if (opponent.stun > 0) {
      return true;
    }
    const share = shareAlong(opponent, s.puck, target);
    const isBetween = share > 0 && share < 1;
    return !isBetween || distance(pointAlong(s.puck, target, share), opponent) >= LANE_WIDTH;
  });
}

const PASS_LEAD = 0.35; // seconds; a pass goes this much ahead of the receiver, see passToTeammate
const STICK_REACH = 12; // a defender this close to the puck's way gets his stick on it
const DEFENDER_SPEED = 26; // rink units per second that a defender gains towards the puck

// Would a pass get to the teammate? Looks at where everybody is by the time the puck passes them.
export function isPassSafe(s, mate) {
  const target = { x: mate.x + mate.vx * PASS_LEAD, z: mate.z + mate.vz * PASS_LEAD };
  const flightSeconds = distance(s.puck, target) / K.PASS_V;
  return opponentsOf(s, mate).every((opponent) => {
    if (opponent.stun > 0) {
      return true;
    }
    const seconds = Math.max(0, Math.min(1, shareAlong(opponent, s.puck, target))) * flightSeconds;
    const later = {
      x: opponent.x + opponent.vx * seconds,
      z: opponent.z + opponent.vz * seconds,
    };
    const share = Math.max(0, Math.min(1, shareAlong(later, s.puck, target)));
    const reach = STICK_REACH + share * flightSeconds * DEFENDER_SPEED;
    return distance(pointAlong(s.puck, target, share), later) > reach;
  });
}

export const distanceToOpponent = (s, player) =>
  Math.min(
    ...opponentsOf(s, player)
      .filter((opponent) => opponent.stun <= 0)
      .map((opponent) => distance(opponent, player)),
  );

// How far out from the goal line that the bot attacks; negative = behind it
export const depthOf = (bot, body) => (body.z - bot.goal.z) * bot.goal.dir;

export const isInZone = (bot, body) => depthOf(bot, body) <= BLUE_LINE_DEPTH;

// The opponent right in front of the player, or null
export function findBlocker(s, player) {
  const blockers = opponentsOf(s, player).filter((opponent) => {
    const apart = distance(opponent, player);
    const dx = opponent.x - player.x;
    const dz = opponent.z - player.z;
    const ahead = (dx * player.fx + dz * player.fz) / apart; // 1 = straight ahead
    return opponent.stun <= 0 && apart < 22 && ahead > 0.5;
  });
  return blockers.at(-1) ?? null;
}
