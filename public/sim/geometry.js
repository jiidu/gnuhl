// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// Small calculations with points and lines on the rink.

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const speedOf = (body) => Math.hypot(body.vx, body.vz);

// The direction of (x, z) as a vector of length 1, and its length
export function toUnit(x, z) {
  const length = Math.hypot(x, z);
  const divisor = length || 1; // (0, 0) has no direction and stays as it is
  return { x: x / divisor, z: z / divisor, length };
}

// Where along the line the point is closest to it: 0 = at `from`, 1 = at `to`
export function shareAlong(point, from, to) {
  const lineX = to.x - from.x;
  const lineZ = to.z - from.z;
  const lengthSquared = lineX * lineX + lineZ * lineZ || 1;
  return ((point.x - from.x) * lineX + (point.z - from.z) * lineZ) / lengthSquared;
}

export const pointAlong = (from, to, share) => ({
  x: from.x + (to.x - from.x) * share,
  z: from.z + (to.z - from.z) * share,
});

export function distanceToSegment(point, from, to) {
  const share = clamp(shareAlong(point, from, to), 0, 1);
  return distance(point, pointAlong(from, to, share));
}
