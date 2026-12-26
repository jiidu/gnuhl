// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Smooth motion: the snapshots that arrive from a server, and blending two of them.
import { PLAYER } from '../../sim.js';

const DELAY_MS = 100; // the view runs this far behind, so there is a later snapshot to blend with
const MAX_KEPT = 40;
const PUCK_JUMP = 40; // a longer move in one step is not motion but a new faceoff
const PLAYER_JUMP = 30;

// The parts of a player that move smoothly; the rest are switched at once
const BLENDED_FIELDS = [
  PLAYER.X,
  PLAYER.Z,
  PLAYER.FACING_X,
  PLAYER.FACING_Z,
  PLAYER.STICK_X,
  PLAYER.STICK_Z,
];

let received = []; // { at, snapshot }, oldest first

export function clearSnapshots() {
  received = [];
}

export function addSnapshot(snapshot) {
  received.push({ at: performance.now(), snapshot });
  if (received.length > MAX_KEPT) {
    received.shift();
  }
}

const moved = (from, to) => Math.hypot(from[0] - to[0], from[1] - to[1]);

// share: 0 = all of `from`, 1 = all of `to`
export function blendSnapshots(from, to, share) {
  if (moved(from.pk, to.pk) > PUCK_JUMP) {
    return to;
  }
  const blend = (a, b) => a + (b - a) * share;

  const blendPlayer = (player, slot) => {
    const before = from.p[slot];
    const blended = player.slice();
    if (moved(before, player) <= PLAYER_JUMP) {
      for (const field of BLENDED_FIELDS) {
        blended[field] = blend(before[field], player[field]);
      }
    }
    return blended;
  };
  const blendGoalie = ([x, z, pose], net) => [
    blend(from.g[net][0], x),
    blend(from.g[net][1], z),
    pose,
  ];

  const [x, z, owner, height] = to.pk;
  return {
    ...to,
    pk: [blend(from.pk[0], x), blend(from.pk[1], z), owner, blend(from.pk[3], height)],
    p: to.p.map(blendPlayer),
    g: to.g.map(blendGoalie),
  };
}

// The view a moment ago, or null before the first snapshot has arrived
export function receivedView() {
  if (!received.length) {
    return null;
  }
  const viewAt = performance.now() - DELAY_MS;
  const later = received.findIndex(({ at }, i) => i > 0 && at >= viewAt);
  if (later < 0 || received[later - 1].at > viewAt) {
    return received.at(-1).snapshot;
  }
  const from = received[later - 1];
  const to = received[later];
  const share = (viewAt - from.at) / Math.max(1, to.at - from.at);
  return blendSnapshots(from.snapshot, to.snapshot, share);
}
