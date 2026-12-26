// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// How a player moves: skating, the stick, and keeping to the top speed.
import { clamp, speedOf, toUnit } from './geometry.js';
import { dekeBySweep, turnSpin } from './moves.js';
import { slowDown } from './physics.js';
import { SKATE } from './poses.js';
import { K } from './rules.js';
import { MIN_PUSH } from './state.js';

const isLoadingSlapshot = (player) => player.windup >= K.SLAP_HOLD;

const agilityOf = (player) => (player.bot ? K.BOT_AGILE : 1);
const botSpeedOf = (s, player) => (player.bot ? K.BOT_SPEED * s.skills[player.team].speed : 1);

// Where the player pushes: x and z at most 1 long together, and the direction
function readPush(player, input, hasPuck) {
  if (isLoadingSlapshot(player) && hasPuck) {
    return { x: 0, z: 0, isOn: false, direction: null }; // no strides, he glides on his momentum
  }
  const raw = toUnit(input.mx, input.mz);
  const { x, z } = raw.length > 1 ? raw : { x: input.mx, z: input.mz };
  return { x, z, isOn: raw.length > MIN_PUSH, direction: toUnit(x, z) };
}

// ---- Strides ----

function leanOf(direction, turn) {
  if (Math.abs(direction.x) > 0.2) {
    return Math.sign(direction.x);
  }
  return turn > 0 ? 1 : -1;
}

// A tight turn: the edges bite and swing the speed round instead of only adding to it
function carveTurn(player, direction, speed, agility, dt) {
  const share = Math.min(1, (agility - 1) * 3 * dt);
  player.vx += (direction.x * speed - player.vx) * share;
  player.vz += (direction.z * speed - player.vz) * share;
}

// Chooses between strides, crossovers and a hockey stop. Returns how much better or worse than a
// plain stride he accelerates.
function useEdges(player, direction, dt) {
  const agility = agilityOf(player);
  const speed = speedOf(player);
  player.skate = SKATE.PUSH;
  if (speed <= 30) {
    return 1;
  }
  const headingX = player.vx / speed;
  const headingZ = player.vz / speed;
  const straight = headingX * direction.x + headingZ * direction.z; // 1 = ahead, -1 = back
  const turn = headingX * direction.z - headingZ * direction.x; // which way he turns
  if (speed > 40 && straight < -0.45) {
    player.skate = SKATE.STOP;
    slowDown(player, K.STOP_BRAKE * agility, dt);
    return 0.4 * agility;
  }
  if (Math.abs(turn) > 0.45) {
    player.skate = SKATE.CROSSOVER;
    player.lean = leanOf(direction, turn);
    if (agility > 1) {
      carveTurn(player, direction, speed, agility, dt);
    }
    return K.CROSS_BOOST * agility;
  }
  return 1;
}

function stride(s, player, push, dt) {
  if (!push.isOn) {
    // A loaded slapshot glides a little further
    slowDown(player, isLoadingSlapshot(player) ? K.FRIC * 0.35 : K.FRIC, dt);
    return;
  }
  const boost = useEdges(player, push.direction, dt);
  const acceleration = K.ACC * botSpeedOf(s, player) * boost;
  player.vx += push.x * acceleration * dt;
  player.vz += push.z * acceleration * dt;
}

function topSpeed(s, player, hasPuck) {
  let speed = hasPuck ? K.MAXV_PUCK : K.MAXV;
  if (player.windup >= 0 && !isLoadingSlapshot(player)) {
    speed *= 0.85; // a loaded slapshot keeps its glide speed
  }
  if (player.deflect) {
    speed *= 0.8;
  }
  speed *= botSpeedOf(s, player);
  return player.dashT > 0 ? Math.max(speed, K.DASH_V) : speed;
}

// Too fast (after a dash or a hit): the speed comes down softly
function limitSpeed(player, max, dt) {
  const speed = speedOf(player);
  if (speed > max) {
    const share = Math.max(max / speed, Math.exp(-4 * dt));
    player.vx *= share;
    player.vz *= share;
  }
}

// ---- The stick ----

// The blade moves towards the pointer, at most a stick length away, and the player faces it.
// Returns how far the blade moved.
function moveAimedStick(player, dt) {
  const length = clamp(player.aimLength, K.STICK_MIN, K.STICK_MAX);
  const targetX = (player.aimX / player.aimLength) * length;
  const targetZ = (player.aimZ / player.aimLength) * length;
  const way = toUnit(targetX - player.stickX, targetZ - player.stickZ);
  const step = K.BLADE_V * dt;
  const oldX = player.stickX;
  if (way.length > step) {
    player.stickX += way.x * step;
    player.stickZ += way.z * step;
  } else {
    player.stickX = targetX;
    player.stickZ = targetZ;
  }
  player.bladeVX = (player.stickX - oldX) / dt;
  const facing = toUnit(player.stickX, player.stickZ);
  player.fx = facing.x;
  player.fz = facing.z;
  return Math.min(way.length, step);
}

// Nobody aims: the player turns to face the way he skates, the blade in front of him to one side
function holdStick(player, push, dt) {
  if (push.isOn) {
    const share = Math.min(1, K.TURN * agilityOf(player) * dt);
    const facing = toUnit(
      player.fx + (push.direction.x - player.fx) * share,
      player.fz + (push.direction.z - player.fz) * share,
    );
    player.fx = facing.x;
    player.fz = facing.z;
  }
  player.stickX = player.fx * K.STICK - player.fz * player.side * 3;
  player.stickZ = player.fz * K.STICK + player.fx * player.side * 3;
}

function readAim(player, input) {
  player.aimX = input.ax;
  player.aimZ = input.az;
  player.aimLength = Math.hypot(input.ax, input.az);
  player.aimed = player.aimLength > 0.01;
}

// ---- One step ----

// canDeke: not while a goal is being celebrated
export function skate(s, player, input, dt, canDeke) {
  const hasPuck = s.puck.owner === player.i;
  const push = readPush(player, input, hasPuck);
  const max = topSpeed(s, player, hasPuck);
  readAim(player, input);
  stride(s, player, push, dt);
  let bladeMoved = 0;
  if (player.aimed) {
    bladeMoved = moveAimedStick(player, dt);
  } else {
    holdStick(player, push, dt);
  }
  if (player.spinT > 0) {
    turnSpin(player, dt);
  }
  player.sweep = player.sweep * Math.exp(-6 * dt) + bladeMoved;
  const isSweeping = player.aimed && player.sweep > K.SWEEP_DEKE;
  if (canDeke && hasPuck && isSweeping && player.dekeCd <= 0) {
    dekeBySweep(s, player);
  }
  slowDown(player, 0.3, dt);
  limitSpeed(player, max, dt);
}
