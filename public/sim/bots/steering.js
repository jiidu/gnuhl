// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// How a bot gets where it wants to be. These set the push (mx, mz) of the bot's input.
import { distance, speedOf, toUnit } from '../geometry.js';
import { L, MID, W } from '../rink.js';
import { K } from '../rules.js';

// Straight towards the spot. The push gets weaker closer than `softness` to it.
export function skateTowards(bot, x, z, softness) {
  const { me, input } = bot;
  const way = toUnit(x - me.x, z - me.z);
  if (way.length > 2) {
    const push = Math.min(1, way.length / softness);
    input.mx = way.x * push;
    input.mz = way.z * push;
  }
}

// Towards the goal it attacks
export const skateToNet = (bot) => skateTowards(bot, MID, bot.goal.z, 1);

// Pushes so that the velocity becomes (vx, vz)
export function steerVelocity(bot, vx, vz, softness) {
  const { me, input } = bot;
  const change = toUnit(vx - me.vx, vz - me.vz);
  if (change.length > 1) {
    const push = Math.min(1, change.length / softness);
    input.mx = change.x * push;
    input.mz = change.z * push;
  }
}

// Skates to a spot and stops there, braking on the way in instead of gliding past
export function settleAt(bot, spot) {
  const { me } = bot;
  const way = toUnit(spot.x - me.x, spot.z - me.z);
  if (way.length < 2.5 && speedOf(me) < 12) {
    return;
  }
  const speed = Math.min(K.MAXV, way.length * 2.2);
  steerVelocity(bot, way.x * speed, way.z * speed, 20);
}

export const isNear = (bot, spot, reach) => distance(bot.me, spot) < reach;

// A goal or the end of the game: the winners mob together, the others coast away slowly
export function celebrate(s, bot) {
  const { me, mate, input } = bot;
  const winner = s.phase === 'goal' ? s.lastGoal : s.winner;
  if (winner !== me.team) {
    const sideX = me.x < MID ? 18 : W - 18;
    input.mx = Math.sign(sideX - me.x) * 0.25;
    input.mz = bot.goal.dir * 0.15;
    return;
  }
  const meeting = s.phase === 'over' ? { x: MID, z: L / 2 } : mate;
  const x = meeting.x + (me.i % 2 ? 7 : -7);
  const way = toUnit(x - me.x, meeting.z + 3 - me.z);
  if (way.length > 4) {
    const push = Math.min(1, way.length / 20);
    input.mx = way.x * push;
    input.mz = way.z * push;
  }
}
