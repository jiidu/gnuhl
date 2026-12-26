// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Draws one frame of the game from a snapshot.
import * as Sim from '../../sim.js';
import { VH, VW, ctx } from '../canvas.js';
import { C } from '../colors.js';
import { mouse } from '../input/input.js';
import { overlayOpen } from '../menus/screens.js';
import { replayEl } from '../replay.js';
import { LL, LY, MID, RR } from '../rink-size.js';
import { game } from '../state.js';
import { TEAMS } from '../teams.js';
import { SX, SY, ZY, cam, camX, pointCamera, zTop } from './camera.js';
import { CROWD_H, crowdFrameFor } from './crowd.js';
import {
  decals,
  fadeShake,
  flyers,
  marks,
  puckTrail,
  reduceMotion,
  sparks,
  sprays,
} from './effects.js';
import { pline } from './pixels.js';
import { drawGoalie, drawPlayer, drawPuck } from './players.js';
import { drawLamps, drawNet, halfW, rows, scratches } from './rink.js';

let lastPhase = '';

export function render(v, dt, t, isReplay) {
  const sk = reduceMotion.matches ? 0 : fadeShake(dt) * 9;
  ctx.setTransform(
    1,
    0,
    0,
    1,
    Math.round((Math.random() * 2 - 1) * sk),
    Math.round((Math.random() * 2 - 1) * sk),
  );
  ctx.fillStyle = '#000';
  ctx.fillRect(-4, -4, VW + 8, VH + 8);
  // The camera always follows the puck
  let focus = v.pk[1];
  let focusX = v.pk[0];
  const celebrating = !isReplay && v.cel >= 0;
  if (celebrating) {
    const a = v.p[v.cel * 2];
    const b = v.p[v.cel * 2 + 1];
    focus = (a[1] + b[1]) / 2;
    focusX = (a[0] + b[0]) / 2;
  }
  const me = game.mySlot >= 0 && game.mode !== 'attract' ? v.p[game.mySlot] : null;
  const target = Math.max(-14, Math.min(LL - 105, focus - 68));
  cam.z += (target - cam.z) * Math.min(1, dt * 4);
  cam.x += (Math.max(MID - 24, Math.min(MID + 24, focusX)) - cam.x) * Math.min(1, dt * 3);
  pointCamera(cam.z, cam.x);

  const crowd = crowdFrameFor(isReplay ? 0 : dt, t);
  const off = (((zTop * ZY) % CROWD_H) + CROWD_H) % CROWD_H;
  const ox = Math.round(((camX - MID) * 2.2) % VW);
  for (const dx of [-VW, 0, VW]) {
    ctx.drawImage(crowd, dx - ox, -off);
    ctx.drawImage(crowd, dx - ox, CROWD_H - off);
  }

  for (let y = 0; y < VH; y++) {
    rows[y] = null;
    const z = zTop + (y - 20) / ZY;
    if ((z >= -7 && z < -3.2) || (z > LL + 3.2 && z <= LL + 7)) {
      // glass above the end boards: see-through, with a few light streaks
      if (y % 3 === 0) {
        const hw = MID - RR;
        const xl = Math.round(SX(MID - hw, z));
        const xr = Math.round(SX(MID + hw, z));
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = C.glass;
        ctx.fillRect(xl, y, xr - xl + 1, 1);
        ctx.globalAlpha = 1;
      }
      continue;
    }
    if ((z >= -3.2 && z < 0) || (z > LL && z <= LL + 3.2)) {
      const d = z < 0 ? -z : z - LL;
      const hw = MID - RR;
      ctx.fillStyle = d < 1 ? C.kick : d < 2.4 ? C.board : C.k;
      const xl = Math.round(SX(MID - hw, z));
      const xr = Math.round(SX(MID + hw, z));
      ctx.fillRect(xl, y, xr - xl + 1, 1);
      continue;
    }
    if (z < 0 || z > LL) {
      continue;
    }
    const hw = halfW(z);
    const xl = Math.round(SX(MID - hw, z));
    const xr = Math.round(SX(MID + hw, z));
    rows[y] = [xl, xr];
    ctx.fillStyle = C.ice;
    ctx.fillRect(xl, y, xr - xl + 1, 1);
    ctx.fillStyle = C.kick;
    ctx.fillRect(xl - 1, y, 1, 1);
    ctx.fillRect(xr + 1, y, 1, 1);
    ctx.fillStyle = C.board;
    ctx.fillRect(xl - 3, y, 2, 1);
    ctx.fillRect(xr + 2, y, 2, 1);
    ctx.fillStyle = C.k;
    ctx.fillRect(xl - 4, y, 1, 1);
    ctx.fillRect(xr + 4, y, 1, 1);
    if (y % 3) {
      ctx.fillStyle = C.glass;
      ctx.fillRect(xl - 6, y, 2, 1);
      ctx.fillRect(xr + 5, y, 2, 1);
    }
  }
  const onIce = (x, y) => {
    const r = rows[y];
    return r && x >= r[0] && x <= r[1];
  };
  ctx.fillStyle = C.scr;
  const zLo = zTop - 20 / ZY - 2;
  const zHi = zTop + (VH - 20) / ZY + 2;
  let lo = 0;
  let hi = scratches.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (scratches[m][1] < zLo) {
      lo = m + 1;
    } else {
      hi = m;
    }
  }
  for (let si = lo; si < scratches.length; si++) {
    const [x, z, w] = scratches[si];
    if (z > zHi) {
      break;
    }
    const y = Math.round(SY(z));
    if (y < 0 || y >= VH) {
      continue;
    }
    const sx = Math.round(SX(x, z));
    if (onIce(sx, y)) {
      ctx.fillRect(sx, y, w, 1);
    }
  }
  // Rink lines
  const lines = [
    [Sim.GOALS[0].z, 1.2, C.red],
    [Sim.GOALS[1].z, 1.2, C.red],
    [LY.blue[0], 6, C.blue],
    [LY.blue[1], 6, C.blue],
    [LY.center, 2.5, C.red],
  ];
  for (const [lz, th, col] of lines) {
    const y0 = Math.round(SY(lz - th / 2));
    const y1 = Math.max(y0, Math.round(SY(lz + th / 2)) - 1);
    ctx.fillStyle = col;
    for (let y = Math.max(0, y0); y <= Math.min(VH - 1, y1); y++) {
      if (rows[y]) {
        ctx.fillRect(rows[y][0], y, rows[y][1] - rows[y][0] + 1, 1);
      }
    }
  }
  // Goal creases
  for (const G of Sim.GOALS) {
    for (let y = 0; y < VH; y++) {
      if (!rows[y]) {
        continue;
      }
      const z = zTop + (y - 20) / ZY;
      const dz = (z - G.z) * G.dir;
      if (dz < 0 || dz > 12) {
        continue;
      }
      const hx = Math.sqrt(144 - dz * dz);
      const x0 = Math.round(SX(MID - hx, z));
      const x1 = Math.round(SX(MID + hx, z));
      ctx.fillStyle = C.crease;
      ctx.fillRect(x0, y, x1 - x0 + 1, 1);
      ctx.fillStyle = C.red;
      ctx.fillRect(x0, y, 1, 1);
      ctx.fillRect(x1, y, 1, 1);
    }
  }
  const circle = (cx, cz, r, col) => {
    if (cz + r < zLo || cz - r > zHi) {
      return;
    }
    ctx.fillStyle = col;
    for (let i = 0; i < 480; i++) {
      const a = (i / 480) * Math.PI * 2;
      const x = cx + r * Math.cos(a);
      const z = cz + r * Math.sin(a);
      const px = Math.round(SX(x, z));
      const py = Math.round(SY(z));
      if (onIce(px, py)) {
        ctx.fillRect(px, py, 1, 1);
      }
    }
  };
  const dot = (x, z, col) => {
    const px = Math.round(SX(x, z));
    const py = Math.round(SY(z));
    if (onIce(px, py)) {
      ctx.fillStyle = col;
      ctx.fillRect(px, py, 2, 2);
    }
  };
  for (const cz of LY.circleZ) {
    for (const cx of LY.circleX) {
      circle(cx, cz, LY.circleR, C.red);
      dot(cx, cz, C.red);
    }
  }
  for (const cz of LY.neutralZ) {
    for (const cx of LY.circleX) {
      dot(cx, cz, C.red);
    }
  }
  circle(MID, LY.center, LY.circleR, C.blue);
  dot(MID, LY.center, C.blue);

  // Skate marks carved into the ice
  for (const m of marks) {
    const x0 = SX(m.x, m.z);
    const y0 = SY(m.z);
    const x1 = SX(m.x + m.dx, m.z + m.dz);
    const y1 = SY(m.z + m.dz);
    if (y0 < -4 || y0 > VH + 4) {
      continue;
    }
    if (onIce(Math.round(x0), Math.round(y0))) {
      pline(x0, y0, x1, y1, m.c);
    }
  }
  // Blood and teeth left on the ice by big hits
  for (const d of decals) {
    const dx = Math.round(SX(d.x, d.z));
    const dy = Math.round(SY(d.z));
    if (!onIce(dx, dy)) {
      continue;
    }
    if (d.helmet) {
      ctx.fillStyle = '#000';
      ctx.fillRect(dx - 4, dy - 3, 9, 5);
      ctx.fillStyle = TEAMS[d.team].Q;
      ctx.fillRect(dx - 3, dy - 2, 7, 3);
      ctx.fillStyle = TEAMS[d.team].Y;
      ctx.fillRect(dx, dy - 2, 1, 3);
      ctx.fillStyle = '#000';
      ctx.fillRect(dx - 2, dy + 1, 5, 1);
      continue;
    }
    if (d.tooth) {
      ctx.fillStyle = '#000';
      ctx.fillRect(dx - 1, dy - 1, 5, 4);
      ctx.fillStyle = '#fcf4dc';
      ctx.fillRect(dx, dy, 3, 2);
      ctx.fillStyle = '#a80020';
      ctx.fillRect(dx + 2, dy + 1, 1, 1);
    } else {
      ctx.fillStyle = d.c;
      ctx.fillRect(dx, dy, d.w + 1, d.big ? 2 : 1);
    }
  }
  // Puck trail: shows the flight of passes, shots and tip-ins
  if (v.pk[2] < 0 && v.ph === 'play') {
    puckTrail.push({ x: v.pk[0], z: v.pk[1], h: v.pk[3] || 0, t });
  } else {
    puckTrail.length = 0;
  }
  while (puckTrail.length && puckTrail[0].t < t - 0.28) {
    puckTrail.shift();
  }
  for (let k = 1; k < puckTrail.length; k++) {
    const A = puckTrail[k - 1];
    const B = puckTrail[k];
    const sp = Math.hypot(B.x - A.x, B.z - A.z) / Math.max(1e-3, B.t - A.t);
    if (sp < 60) {
      continue;
    }
    const age = (t - B.t) / 0.28;
    const col = sp > 230 ? (age < 0.5 ? C.yel : '#fca044') : age < 0.4 ? '#505060' : '#9c9ca8';
    const ax = SX(A.x, A.z);
    const ay = SY(A.z) - A.h;
    const bx2 = SX(B.x, B.z);
    const by2 = SY(B.z) - B.h;
    pline(ax, ay, bx2, by2, col);
    if (sp > 170) {
      pline(ax, ay + 1, bx2, by2 + 1, col);
    }
  }
  // Shadows
  const shadow = (x, z, w) => {
    const px = Math.round(SX(x, z));
    const py = Math.round(SY(z));
    ctx.fillStyle = C.shadow;
    ctx.fillRect(px - w, py, w * 2 + 1, 1);
    ctx.fillRect(px - w + 1, py - 1, w * 2 - 1, 1);
    ctx.fillRect(px - w + 1, py + 1, w * 2 - 1, 1);
    ctx.fillRect(px - w + 3, py + 2, w * 2 - 5, 1);
  };
  v.p.forEach((p) => shadow(p[0], p[1], 9));
  v.g.forEach((g) => shadow(g[0], g[1], 12));

  // Depth sorting
  const items = [];
  items.push({ z: Sim.GOALS[0].z, f: () => drawNet(Sim.GOALS[0]) });
  items.push({ z: Sim.GOALS[1].z + 4, f: () => drawNet(Sim.GOALS[1]) });
  drawLamps(v, t);
  v.g.forEach((g, gi) => items.push({ z: g[1], f: () => drawGoalie(g, gi) }));
  v.p.forEach((p, i) => items.push({ z: p[1], f: () => drawPlayer(p, i, v, t, dt, isReplay) }));
  const pkOwner = v.pk[2];
  if (!celebrating) {
    items.push({ z: pkOwner >= 0 ? v.p[pkOwner][1] + 0.1 : v.pk[1], f: () => drawPuck(v) });
  }
  items.sort((a, b) => a.z - b.z).forEach((it) => it.f());
  // Flying helmets
  if (v.ph === 'faceoff' && lastPhase !== 'faceoff') {
    flyers.length = 0;
    for (let k = decals.length - 1; k >= 0; k--) {
      if (decals[k].helmet) {
        decals.splice(k, 1);
      }
    }
  }
  lastPhase = v.ph;
  for (let k = flyers.length - 1; k >= 0; k--) {
    const f = flyers[k];
    if (!isReplay) {
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      f.h += f.vh * dt;
      f.vh -= 220 * dt;
      f.spin += dt * 14;
    }
    if (f.h <= 0) {
      decals.push({ x: f.x, z: f.z, helmet: true, team: f.team });
      flyers.splice(k, 1);
      continue;
    }
    const hx = Math.round(SX(f.x, f.z));
    const hy = Math.round(SY(f.z) - f.h);
    const up = Math.cos(f.spin) > 0;
    const T = TEAMS[f.team];
    ctx.fillStyle = C.shadow;
    ctx.fillRect(Math.round(SX(f.x, f.z)) - 3, Math.round(SY(f.z)), 7, 1);
    ctx.fillStyle = '#000';
    ctx.fillRect(hx - 5, hy - 3, 11, 7);
    ctx.fillStyle = T.Q;
    ctx.fillRect(hx - 4, hy - 2, 9, 5);
    ctx.fillStyle = T.Y;
    ctx.fillRect(hx, hy - 2, 1, 5);
    ctx.fillStyle = T.q;
    ctx.fillRect(hx - 3, up ? hy - 2 : hy + 1, 2, 1);
    ctx.fillStyle = '#000';
    ctx.fillRect(hx - 2, up ? hy + 2 : hy - 2, 5, 1);
  }
  // Snow spray from hockey stops
  for (let k = sprays.length - 1; k >= 0; k--) {
    const s2 = sprays[k];
    s2.t -= dt;
    s2.x += s2.vx * dt;
    s2.y += s2.vy * dt;
    s2.vy += 60 * dt;
    if (s2.t <= 0) {
      sprays.splice(k, 1);
      continue;
    }
    ctx.fillStyle = s2.t > 0.15 ? '#fcfcfc' : '#c4dcf0';
    ctx.fillRect(Math.round(s2.x), Math.round(s2.y), 1, 1);
    ctx.fillStyle = '#9cbcdc';
    ctx.fillRect(Math.round(s2.x) + 1, Math.round(s2.y), 1, 1);
  }
  // Hit sparks
  for (let k = sparks.length - 1; k >= 0; k--) {
    const sp = sparks[k];
    sp.t -= dt;
    if (sp.t <= 0) {
      sparks.splice(k, 1);
      continue;
    }
    const cx = Math.round(SX(sp.x, sp.z));
    const cy = Math.round(SY(sp.z)) - 20;
    const r = Math.round((0.5 - sp.t) * 44);
    ctx.fillStyle = sp.t > 0.28 ? '#fcfcfc' : C.yel;
    for (let a = 0; a < 10; a++) {
      const an = (a * Math.PI) / 5 + sp.seed;
      ctx.fillRect(
        cx + Math.round(Math.cos(an) * r),
        cy + Math.round(Math.sin(an) * r * 0.7),
        3,
        1,
      );
    }
  }
  // Off-screen arrow: points from the edge of the screen towards your own player
  if (me) {
    const px = SX(me[0], me[1]);
    const py = SY(me[1]) - 16;
    if (px < 0 || px > VW || py < 0 || py > VH) {
      drawEdgeArrow(px, py);
    }
  }
  // Crosshair at the mouse position
  if (me && mouse.inside && !overlayOpen() && replayEl.hidden) {
    const mx = Math.round(mouse.x);
    const my = Math.round(mouse.y);
    ctx.fillStyle = '#000';
    ctx.fillRect(mx - 4, my - 1, 9, 3);
    ctx.fillRect(mx - 1, my - 4, 3, 9);
    ctx.fillStyle = mouse.left ? C.red : C.yel;
    ctx.fillRect(mx - 3, my, 7, 1);
    ctx.fillRect(mx, my - 3, 1, 7);
    ctx.fillStyle = '#000';
    ctx.fillRect(mx, my, 1, 1);
  }
}

function drawEdgeArrow(px, py) {
  const cx = VW / 2;
  const cy = VH / 2;
  const dx = px - cx;
  const dy = py - cy;
  const l = Math.hypot(dx, dy) || 1;
  const ux = dx / l;
  const uy = dy / l;
  const m = 11;
  const k = Math.min(
    (VW / 2 - m) / Math.max(1e-3, Math.abs(ux)),
    (VH / 2 - m) / Math.max(1e-3, Math.abs(uy)),
  );
  const ax = cx + ux * k;
  const ay = cy + uy * k;
  const tri = (s, col) => {
    const tx = ax + ux * 6 * s;
    const ty = ay + uy * 6 * s;
    const bx = ax - ux * 5 * s;
    const by = ay - uy * 5 * s;
    const nx = -uy * 6 * s;
    const ny = ux * 6 * s;
    const P = [
      [tx, ty],
      [bx + nx, by + ny],
      [bx - nx, by - ny],
    ];
    const minX = Math.floor(Math.min(...P.map((p) => p[0])));
    const maxX = Math.ceil(Math.max(...P.map((p) => p[0])));
    const minY = Math.floor(Math.min(...P.map((p) => p[1])));
    const maxY = Math.ceil(Math.max(...P.map((p) => p[1])));
    const side = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    ctx.fillStyle = col;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const s1 = side(P[0], P[1], x + 0.5, y + 0.5);
        const s2 = side(P[1], P[2], x + 0.5, y + 0.5);
        const s3 = side(P[2], P[0], x + 0.5, y + 0.5);
        if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  };
  tri(1.35, '#000');
  tri(1, C.me);
}
