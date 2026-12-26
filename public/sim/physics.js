// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// How players and the puck slow down, and how they bounce off the boards and the nets.
// A body is anything with a place (x, z) and a velocity (vx, vz).
import { GOALS, L, POST_L, POST_R, R, W } from './rink.js';

export const POST_WIDTH = 0.8;

export function slowDown(body, friction, dt) {
  const left = Math.exp(-friction * dt);
  body.vx *= left;
  body.vz *= left;
}

// ---- Boards ----

function bounceOffCorner(body, corner, radius, bounce) {
  const dx = body.x - corner.x;
  const dz = body.z - corner.z;
  const fromCenter = Math.hypot(dx, dz);
  const limit = R - radius;
  if (fromCenter <= limit) {
    return false;
  }
  const outX = dx / fromCenter;
  const outZ = dz / fromCenter;
  body.x = corner.x + outX * limit;
  body.z = corner.z + outZ * limit;
  const outSpeed = body.vx * outX + body.vz * outZ;
  if (outSpeed > 0) {
    body.vx -= (1 + bounce) * outSpeed * outX;
    body.vz -= (1 + bounce) * outSpeed * outZ;
  }
  return true;
}

// axis: 'x' or 'z'. outwards: which way the wall is, -1 or 1.
function putAtWall(body, axis, wall, outwards, bounce) {
  const velocity = axis === 'x' ? 'vx' : 'vz';
  body[axis] = wall;
  if (body[velocity] * outwards > 0) {
    body[velocity] = -body[velocity] * bounce;
  }
}

function bounceOffWalls(body, axis, size, radius, bounce) {
  if (body[axis] < radius) {
    putAtWall(body, axis, radius, -1, bounce);
    return true;
  }
  if (body[axis] > size - radius) {
    putAtWall(body, axis, size - radius, 1, bounce);
    return true;
  }
  return false;
}

// Boards with rounded corners. bounce = the share of the speed that is left. True on contact.
export function bounceOffBoards(body, radius, bounce) {
  const isInCornerX = body.x < R || body.x > W - R;
  const isInCornerZ = body.z < R || body.z > L - R;
  if (isInCornerX && isInCornerZ) {
    const corner = { x: body.x < R ? R : W - R, z: body.z < R ? R : L - R };
    return bounceOffCorner(body, corner, radius, bounce);
  }
  const hitSide = bounceOffWalls(body, 'x', W, radius, bounce);
  const hitEnd = bounceOffWalls(body, 'z', L, radius, bounce);
  return hitSide || hitEnd;
}

// ---- Nets ----

export const isBetweenPosts = (x) => x > POST_L + POST_WIDTH && x < POST_R - POST_WIDTH;

// The nets are obstacles. For the puck the goal mouth is open: there the goal check in puck.js
// takes over at the goal line.
export function bounceOffNets(body, radius, bounce, { isMouthOpen = false } = {}) {
  for (const goal of GOALS) {
    const left = POST_L - radius;
    const right = POST_R + radius;
    let top = Math.min(goal.z, goal.back) - radius;
    let bottom = Math.max(goal.z, goal.back) + radius;
    if (isMouthOpen && isBetweenPosts(body.x)) {
      if (goal.dir === 1) {
        bottom = goal.z;
      } else {
        top = goal.z;
      }
    }
    if (body.x <= left || body.x >= right || body.z <= top || body.z >= bottom) {
      continue;
    }
    // Out through the nearest side
    const sides = [
      { depth: body.x - left, axis: 'x', wall: left, inwards: 1 },
      { depth: right - body.x, axis: 'x', wall: right, inwards: -1 },
      { depth: body.z - top, axis: 'z', wall: top, inwards: 1 },
      { depth: bottom - body.z, axis: 'z', wall: bottom, inwards: -1 },
    ];
    const nearest = sides.reduce((best, side) => (side.depth < best.depth ? side : best));
    putAtWall(body, nearest.axis, nearest.wall, nearest.inwards, bounce);
  }
}
