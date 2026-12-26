// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// Moves of a player: body checks, dekes, spins, dashes and pokes with the stick.
import { clamp, distance, toUnit } from './geometry.js';
import { POSE } from './poses.js';
import { GOALS, MID } from './rink.js';
import { K } from './rules.js';
import { MIN_PUSH, addEvent, bladeOf, opponentsOf } from './state.js';

// ---- The puck comes off a stick ----

export function touchPuck(s, slot) {
  const { puck, players } = s;
  puck.lift = 0;
  const [last] = puck.touches;
  if (last !== undefined && players[last].team !== players[slot].team) {
    puck.saucerAssist = false;
  }
  puck.touches = [slot, ...puck.touches.filter((other) => other !== slot)].slice(0, 3);
}

function knockPuckLoose(s, vx, vz) {
  Object.assign(s.puck, { owner: -1, vx, vz, shooter: -1, block: 0, isPass: false, kind: '' });
}

// ---- Body checks ----

const BIG_HIT = 0.55; // a hit with more power than this hurts

// The hitter skates into the victim along (nx, nz). power: 0..1, from the closing speed.
function hit(s, hitter, victim, nx, nz, power) {
  hitter.checkCd = K.CHECK_CD;
  if (victim.dekeT > 0) {
    addEvent(s, { t: 'evade', p: victim.i });
    return;
  }
  hitter.checkT = 0.2;
  hitter.fx = nx;
  hitter.fz = nz;
  hitter.vx *= 0.5;
  hitter.vz *= 0.5;
  victim.stun = 0.6 + 1.7 * power;
  victim.windup = -1;
  victim.heldFor = -1;
  const knock = 60 + 120 * power;
  victim.vx += nx * knock;
  victim.vz += nz * knock;
  if (s.puck.owner === victim.i) {
    knockPuckLoose(s, victim.vx * 0.6 + nx * 40, victim.vz * 0.6 + nz * 40);
  }
  const helmet = victim.helmet && Math.random() < 0.35 + 0.6 * power;
  if (helmet) {
    victim.helmet = false;
  }
  const big = power > BIG_HIT;
  addEvent(s, { t: 'hit', a: hitter.i, b: victim.i, big, k: power, helmet, fx: nx, fz: nz });
}

// Two opponents collide at closingSpeed; (nx, nz) points from a to b. The one skating in harder is
// the hitter, and it is a body check only with intent: he is dashing into the man, or the two
// crash head-on. The puck carrier never hits (he would lose the puck doing it).
export function tryBodyCheck(s, a, b, nx, nz, closingSpeed) {
  const speedOfA = a.vx * nx + a.vz * nz; // towards b
  const speedOfB = -(b.vx * nx + b.vz * nz); // towards a
  const aHits = speedOfA >= speedOfB;
  const [hitter, victim] = aHits ? [a, b] : [b, a];
  const isHeadOn = speedOfA > 15 && speedOfB > 15;
  const hasIntent = hitter.dashT > 0 || isHeadOn;
  const isFastEnough = Math.max(speedOfA, speedOfB) >= K.HIT_V * 0.6;
  const canHit = s.puck.owner !== hitter.i && hitter.checkCd <= 0 && hitter.stun <= 0;
  if (!hasIntent || !isFastEnough || !canHit || victim.stun > 0) {
    return false;
  }
  const power = Math.min(1, (closingSpeed - K.HIT_V) / K.HIT_SPAN);
  hit(s, hitter, victim, aHits ? nx : -nx, aHits ? nz : -nz, power);
  return true;
}

// ---- Dekes ----

function foolBots(s, player, fakeX, fakeZ) {
  let fooled = 0;
  for (const { bot, stun, x, z, ai } of opponentsOf(s, player)) {
    if (bot && stun <= 0 && ai.immuneT <= 0 && distance({ x, z }, player) < 26) {
      Object.assign(ai, { fooledT: 0.55, immuneT: 1.6, fakeX, fakeZ });
      fooled++;
    }
  }
  return fooled;
}

function foolGoalie(s, player, fakeX) {
  const goalie = s.goalies[player.team];
  const isClose = Math.abs(player.z - GOALS[player.team].z) < 60 && Math.abs(player.x - MID) < 45;
  if (!isClose || goalie.fakeCd > 0 || Math.random() >= 0.75) {
    return false;
  }
  goalie.fakeCd = 1.2;
  goalie.fakeT = 0.45;
  goalie.fakeX = clamp(MID + (fakeX - MID) * 0.8, MID - 10, MID + 10);
  goalie.pose = goalie.fakeX < goalie.x ? POSE.GLOVE : POSE.BLOCKER;
  goalie.poseT = 0.45;
  return true;
}

// A deke fakes the opponents: nearby bots lunge and the goalie slides to the side the puck came
// from (forehand-backhand or backhand-forehand), leaving the other side open for a moment
function fakeOpponents(s, player) {
  const direction = Math.sign(player.bladeVX || player.side || 1);
  const fakeX = s.puck.x - direction * 10;
  const bots = foolBots(s, player, fakeX, s.puck.z);
  const goalie = foolGoalie(s, player, fakeX);
  addEvent(s, { t: 'deke', p: player.i, bots, goalie });
}

// A human's deke: a fast sweep of the stick with the puck
export function dekeBySweep(s, player) {
  player.dekeT = K.DEKE_T;
  player.dekeCd = K.DEKE_CD;
  player.sweep = 0;
  fakeOpponents(s, player);
}

// The deke button: the puck changes sides and the player gets a little push forwards
export function dekeToOtherSide(s, player) {
  player.side *= -1;
  player.dekeT = K.DEKE_T;
  player.dekeCd = K.DEKE_CD;
  player.vx += player.fx * 30;
  player.vz += player.fz * 30;
  player.bladeVX = -player.side;
  fakeOpponents(s, player);
}

// ---- Spin-o-rama ----

// Spin away from the defender: a full turn, sliding sideways, out of reach of checks and sticks.
// direction: 1 or -1.
export function startSpin(s, player, direction) {
  player.spinT = K.SPIN_T;
  player.dekeT = K.SPIN_T;
  player.dekeCd = 1.4;
  player.spinFx = player.fx;
  player.spinFz = player.fz;
  player.spinDir = direction;
  player.vx += -player.fz * direction * 38;
  player.vz += player.fx * direction * 38;
  addEvent(s, { t: 'spin', p: player.i });
}

// The player turns a full circle on the puck, protecting it with his body
export function turnSpin(player, dt) {
  player.spinT = Math.max(0, player.spinT - dt);
  const angle = (1 - player.spinT / K.SPIN_T) * Math.PI * 2 * player.spinDir;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  player.fx = player.spinFx * cos - player.spinFz * sin;
  player.fz = player.spinFx * sin + player.spinFz * cos;
  if (player.spinT <= 0) {
    player.fx = player.spinFx;
    player.fz = player.spinFz;
  }
  player.stickX = player.fx * K.STICK;
  player.stickZ = player.fz * K.STICK;
}

// ---- Without the puck ----

function pokeChance(player, carrier) {
  if (carrier.dekeT > 0) {
    return 0.15;
  }
  return player.bot ? 0.35 : 0.55;
}

// A quick swing of the stick: a poke check on a carrier, a slap at a loose puck
export function swing(s, player) {
  if (player.swingCd > 0) {
    return;
  }
  player.swingT = 0.25;
  player.swingCd = 0.4;
  const { puck } = s;
  const blade = bladeOf(player);
  const reach = { x: blade.x + player.fx * 3, z: blade.z + player.fz * 3 };
  const carrier = s.players[puck.owner];
  if (distance(puck, reach) < 10) {
    if (!carrier) {
      puck.vx += player.fx * 110;
      puck.vz += player.fz * 110;
      touchPuck(s, player.i);
    } else if (carrier.team !== player.team && Math.random() < pokeChance(player, carrier)) {
      const vx = player.fx * 70 + (Math.random() - 0.5) * 40;
      const vz = player.fz * 70 + (Math.random() - 0.5) * 40;
      knockPuckLoose(s, vx, vz);
      touchPuck(s, player.i);
      carrier.windup = -1;
      addEvent(s, { t: 'poke', p: player.i });
    }
  }
  addEvent(s, { t: 'swing', p: player.i });
}

// A short burst of speed the way the player skates (or faces, standing still). Running into an
// opponent during it is a body check.
export function dash(s, player, input) {
  if (player.dashCd > 0) {
    return;
  }
  const push = toUnit(input.mx, input.mz);
  const isPushing = push.length > MIN_PUSH;
  player.vx = (isPushing ? push.x : player.fx) * K.DASH_V;
  player.vz = (isPushing ? push.z : player.fz) * K.DASH_V;
  player.dashT = K.DASH_T;
  player.dashCd = K.DASH_CD;
  player.checkT = K.DASH_T; // the client draws speed lines while checkT > 0
  addEvent(s, { t: 'lunge', p: player.i, k: 0.5 });
}
