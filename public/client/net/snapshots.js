// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Smooth motion between two snapshots.
import { snaps } from './online.js';

// Blend two snapshots (positions, stick, puck, goalies); used for online smoothing and for
// rendering between fixed 60 Hz simulation steps on any refresh rate.
export function lerpSnap(A, B, k) {
  const L = (x, y) => x + (y - x) * k;
  const jump = Math.hypot(A.pk[0] - B.pk[0], A.pk[1] - B.pk[1]) > 40;
  if (jump) {
    return B;
  }
  return Object.assign({}, B, {
    pk: [L(A.pk[0], B.pk[0]), L(A.pk[1], B.pk[1]), B.pk[2], L(A.pk[3] || 0, B.pk[3] || 0)],
    p: B.p.map((q, i) => {
      const o = A.p[i];
      const r = q.slice();
      if (Math.hypot(o[0] - q[0], o[1] - q[1]) > 30) {
        return r;
      }
      r[0] = L(o[0], q[0]);
      r[1] = L(o[1], q[1]);
      r[2] = L(o[2], q[2]);
      r[3] = L(o[3], q[3]);
      if (o[11] != null) {
        r[11] = L(o[11], q[11]);
        r[12] = L(o[12], q[12]);
      }
      return r;
    }),
    g: B.g.map((q, i) => [L(A.g[i][0], q[0]), L(A.g[i][1], q[1]), q[2] || 0]),
  });
}

export function interp() {
  if (!snaps.length) {
    return null;
  }
  const rt = performance.now() - 100;
  let a = snaps[0];
  let b = null;
  for (let i = 0; i < snaps.length - 1; i++) {
    if (snaps[i].at <= rt && snaps[i + 1].at >= rt) {
      a = snaps[i];
      b = snaps[i + 1];
      break;
    }
  }
  if (!b) {
    return snaps[snaps.length - 1].s;
  }
  return lerpSnap(a.s, b.s, (rt - a.at) / Math.max(1, b.at - a.at));
}
