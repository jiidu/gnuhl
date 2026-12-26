// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The rink: ice, boards, lines, nets and goal lamps.
import * as Sim from '../../sim.js';
import { VH, ctx } from '../canvas.js';
import { C } from '../colors.js';
import { LL, MID, RR, WW } from '../rink-size.js';
import { SX, SY } from './camera.js';
import { rnd } from './crowd.js';
import { pline } from './pixels.js';

export const scratches = [];

const meshPat = (() => {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 2;
  const g = c.getContext('2d');
  g.fillStyle = '#fcfcfc';
  g.fillRect(0, 0, 2, 2);
  g.fillStyle = '#9c9ca8';
  g.fillRect(0, 0, 1, 1);
  g.fillRect(1, 1, 1, 1);
  return ctx.createPattern(c, 'repeat');
})();

export function halfW(z) {
  const zz = z < RR ? z : z > LL - RR ? LL - z : RR;
  return MID - RR + Math.sqrt(Math.max(0, RR * RR - (RR - zz) * (RR - zz)));
}

const NET_H = 15;

export const rows = new Array(VH);

// Red goal lamp on the glass behind each net; it flashes while a goal is being celebrated
export function drawLamps(v, t) {
  for (let gi = 0; gi < 2; gi++) {
    const G = Sim.GOALS[gi];
    const z = G.dir > 0 ? -6 : LL + 6;
    const px = Math.round(SX(MID, z));
    const py = Math.round(SY(z)) - (G.dir > 0 ? 8 : 12);
    if (py < -20 || py > VH + 20) {
      continue;
    }
    const lit = v.ph === 'goal' && v.cel === gi;
    const on = lit && ((t * 4) | 0) % 2 === 0;
    if (lit) {
      ctx.globalAlpha = on ? 0.22 : 0.1;
      ctx.fillStyle = '#ff1010';
      ctx.beginPath();
      ctx.arc(px, py, on ? 30 : 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = on ? 0.35 : 0.15;
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, Math.PI * 2);
      ctx.fill();
      // rotating beams
      const a = t * 7;
      ctx.globalAlpha = 0.18;
      for (const s of [0, Math.PI]) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.arc(px, py, 48, a + s - 0.18, a + s + 0.18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(px - 5, py - 4, 11, 9);
    ctx.fillStyle = '#3c3c44';
    ctx.fillRect(px - 4, py + 2, 9, 2);
    ctx.fillStyle = on ? '#ff2a1a' : lit ? '#b80c00' : '#5c0c08';
    ctx.fillRect(px - 4, py - 3, 9, 5);
    ctx.fillStyle = on ? '#ffd8c8' : '#8c2c24';
    ctx.fillRect(px - 2, py - 2, 2, 1);
  }
}

export function drawNet(G) {
  const P = (x, z, h) => [SX(x, z), SY(z) - h];
  const A = Sim.POST_L;
  const B = Sim.POST_R;
  const HF = NET_H;
  const HB = NET_H - 4;
  const pts = [
    P(A, G.back, 0),
    P(A, G.back, HB),
    P(A, G.z, HF),
    P(B, G.z, HF),
    P(B, G.back, HB),
    P(B, G.back, 0),
  ];
  ctx.fillStyle = meshPat;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fill();
  const L = (a, b) => {
    pline(a[0], a[1], b[0], b[1], C.red);
    pline(a[0] + 1, a[1], b[0] + 1, b[1], C.red);
  };
  L(P(A, G.z, 0), P(A, G.z, HF));
  L(P(B, G.z, 0), P(B, G.z, HF));
  L(P(A, G.z, HF), P(B, G.z, HF));
  L(P(A, G.z, HF), P(A, G.back, HB));
  L(P(B, G.z, HF), P(B, G.back, HB));
  L(P(A, G.back, HB), P(B, G.back, HB));
  L(P(A, G.z, 0), P(A, G.back, 0));
  L(P(B, G.z, 0), P(B, G.back, 0));
  L(P(A, G.back, 0), P(B, G.back, 0));
}

export function initRink() {
  for (let i = 0; i < 2600; i++) {
    scratches.push([4 + rnd() * (WW - 8), rnd() * LL, rnd() < 0.5 ? 2 : 1]);
  }

  scratches.sort((a, b) => a[1] - b[1]);
}
