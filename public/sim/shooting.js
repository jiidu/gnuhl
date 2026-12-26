// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// Shots and passes: everything that sends the puck away from a player on purpose.
import { clamp, toUnit } from './geometry.js';
import { GOALS, MID } from './rink.js';
import { K } from './rules.js';
import { NEVER, addEvent, bladeOf, teammateOf } from './state.js';

const SKATING_SHARE = 0.15; // how much of the player's own speed the puck gets
const FULL_CHARGE_SECONDS = 0.8; // from the start of a slapshot to its full power

function release(s, player, vx, vz, kind) {
  Object.assign(s.puck, {
    owner: -1,
    vx,
    vz,
    kind,
    shooter: player.i,
    shotT: 0,
    block: 0.25,
    deflected: false,
    isPass: kind === 'pass' || kind === 'saucer',
    checked: [false, false],
    passFromX: s.puck.x,
    oneTimer: 0,
    beatenBy: [],
  });
  addEvent(s, { t: kind, p: player.i });
}

function releaseTowards(s, player, direction, speed, kind) {
  const vx = direction.x * speed + player.vx * SKATING_SHARE;
  const vz = direction.z * speed + player.vz * SKATING_SHARE;
  release(s, player, vx, vz, kind);
}

// ---- Shots ----

// The vector to a teammate who waits for a tip in front of the net, or null
function towardsTip(s, player) {
  const mate = teammateOf(s, player);
  const goal = GOALS[player.team];
  const isReady =
    mate.deflect && mate.stun <= 0 && Math.abs(mate.z - goal.z) < Math.abs(player.z - goal.z) - 15;
  if (!isReady) {
    return null;
  }
  const blade = bladeOf(mate);
  const x = blade.x - player.x;
  const z = blade.z - player.z;
  const facing = (player.fx * x + player.fz * z) / (Math.hypot(x, z) || 1);
  return facing > (player.bot ? 0.55 : 0.8) ? { x, z } : null;
}

// Bots shoot for the side the goalie leaves open (always when he bit on a deke), or anywhere on
// the net when he is square
function botTarget(s, player) {
  const goalie = s.goalies[player.team];
  const offCenter = (goalie.fakeT > 0 ? goalie.fakeX : goalie.x) - MID;
  const isFaked = goalie.fakeT > 0 || goalie.wasFaked > 0;
  const randomSide = () => (Math.random() < 0.5 ? -1 : 1);
  const picksOpenSide = Math.abs(offCenter) > 1.5 && (isFaked || Math.random() < 0.6);
  const side = picksOpenSide ? -Math.sign(offCenter) : randomSide();
  const width = isFaked ? 6.5 : 3 + Math.random() * 5;
  return { x: MID + side * width - player.x, z: GOALS[player.team].z - player.z };
}

// Where a shot goes, as a vector
function shotTarget(s, player) {
  const tip = towardsTip(s, player);
  if (tip) {
    return tip;
  }
  if (player.aimed && player.aimLength > K.STICK_MAX) {
    // A human: the puck goes where the mouse points
    return { x: player.x + player.aimX - s.puck.x, z: player.z + player.aimZ - s.puck.z };
  }
  return player.bot ? botTarget(s, player) : { x: player.fx, z: player.fz };
}

function rotate({ x, z }, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - z * sin, z: x * sin + z * cos };
}

// How much a shot is a one-timer: it (or its wind-up) started right as a teammate's pass arrived.
// The further the pass moved the puck across the ice, the further the goalie has to slide.
function oneTimerShare(s, player, heldFor) {
  const startedAt = s.t - Math.max(0, heldFor);
  const isOneTimer =
    player.passReceivedAt >= 0 &&
    startedAt - player.passReceivedAt < K.ONE_T_WIN &&
    s.t - player.passReceivedAt < K.ONE_T_WIN + 1.2;
  return isOneTimer ? clamp((player.passWidth - 4) / 26, 0, 1) : 0;
}

// heldFor: how long the button was down. A long hold is a slapshot, which gets harder and, past
// the halfway mark, higher with the charge.
export function shoot(s, player, heldFor) {
  const isSlapshot = heldFor >= K.SLAP_HOLD;
  const charge = isSlapshot ? Math.min(1, (heldFor - K.SLAP_HOLD) / FULL_CHARGE_SECONDS) : 0;
  const speed = isSlapshot ? K.SLAP_MIN + (K.SLAP_MAX - K.SLAP_MIN) * Math.sqrt(charge) : K.WRIST_V;
  const target = shotTarget(s, player);
  const inaccuracy = isSlapshot ? 0.015 + 0.01 * Math.min(1, heldFor) : 0.012; // radians
  const angle = inaccuracy * (Math.random() * 2 - 1);
  const direction = rotate(toUnit(target.x, target.z), angle);
  releaseTowards(s, player, direction, speed, isSlapshot ? 'slap' : 'wrist');
  Object.assign(s.puck, {
    lift: charge > 0.5 ? (charge - 0.5) * 2 : 0,
    liftLength: 55,
    shotFromX: s.puck.x,
    shotFromZ: s.puck.z,
    oneTimer: oneTimerShare(s, player, heldFor),
    // A human's hard shot often slips past a defending bot's stick (decided once per shot)
    slipsPastBots: !player.bot && Math.random() < 0.6,
  });
  player.passReceivedAt = NEVER;
}

// ---- Passes ----

// A saucer pass flies over the opponents' sticks and lands just before the teammate
function flyOver(puck, length) {
  const seconds = clamp((length / K.SAUCER_V) * 0.85, 0.25, 1.1);
  puck.air = seconds;
  puck.airT = seconds;
}

// A bot's pass: to where the teammate will be
export function passToTeammate(s, player, isSaucer) {
  const mate = teammateOf(s, player);
  const speed = isSaucer ? K.SAUCER_V : K.PASS_V;
  const x = mate.x + mate.vx * 0.35 - player.x;
  const z = mate.z + mate.vz * 0.35 - player.z;
  const direction = toUnit(x, z);
  const kind = isSaucer ? 'saucer' : 'pass';
  release(s, player, direction.x * speed, direction.z * speed, kind);
  if (isSaucer) {
    flyOver(s.puck, direction.length);
  }
}

// ---- A human's one button ----

// How far along the aim line the teammate's stick is, if the line passes close to it; 0 if not
function distanceToAimedTeammate(s, player, aim) {
  const mate = teammateOf(s, player);
  if (mate.stun > 0) {
    return 0;
  }
  const blade = bladeOf(mate);
  const x = blade.x - s.puck.x;
  const z = blade.z - s.puck.z;
  const ahead = x * aim.x + z * aim.z;
  const aside = Math.abs(x * aim.z - z * aim.x);
  return ahead > 12 && aside < 6 + ahead * 0.12 ? ahead : 0;
}

// The button goes up after heldFor seconds with the puck. Everything goes where he aims: the
// mouse (or the stick on a touch screen), or the way he faces if he is not aiming.
//   short tap            -> a pass along the ice
//   a little longer      -> a shot, or a saucer pass when aimed at a teammate
//   long (SLAP_HOLD on)  -> a slapshot
export function releaseButton(s, player, heldFor) {
  const aim = player.aimed ? toUnit(player.aimX, player.aimZ) : toUnit(player.fx, player.fz);
  if (heldFor < K.PASS_TAP) {
    releaseTowards(s, player, aim, K.PASS_V, 'pass');
    return;
  }
  const toMate = heldFor < K.SLAP_HOLD ? distanceToAimedTeammate(s, player, aim) : 0;
  if (toMate > 0) {
    releaseTowards(s, player, aim, K.SAUCER_V, 'saucer');
    flyOver(s.puck, toMate);
  } else {
    shoot(s, player, heldFor);
  }
}
