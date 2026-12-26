// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// What a bot sees on the ice.
import { distance, pointAlong, shareAlong } from '../geometry.js';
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
