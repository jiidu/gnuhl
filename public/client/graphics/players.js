// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Draws skaters, goalies and the puck.
import * as Sim from '../../sim.js';
import { ctx } from '../canvas.js';
import { C } from '../colors.js';
import { game } from '../state.js';
import { NUMS } from '../teams.js';
import { SX, SY } from './camera.js';
import { face, skateEffects, skating } from './effects.js';
import { FONT, pline, textW } from './pixels.js';
import { GLIDE, LEGS } from './sprite-data.js';
import { HELMET, LEAN, gnus, look, pal, sprite } from './sprites.js';

export function drawGoalie(g, gi) {
  const team = gi === 0 ? 1 : 0;
  const pose = g[2] || 0;
  const P = pal(team, gi === 0 ? 4 : 5);
  const spr =
    pose === 3
      ? sprite(
          'gbf' + gi,
          () => HELMET(gi === 0 ? look().G_BUTTER_F : look().G_BUTTER_B, gi === 0 ? 6 : 8, 3),
          P,
        )
      : sprite(
          'g' + gi,
          () => HELMET(gi === 0 ? look().G_FRONT : look().G_BACK, gi === 0 ? 6 : 8, 3),
          P,
        );
  const px = Math.round(SX(g[0], g[1]));
  const py = Math.round(SY(g[1]));
  const top = py - spr.height + 1;
  const cy = top + 17;
  ctx.drawImage(spr, px - 15, top);
  if (pose === 1) {
    // glove stretched out to the left
    ctx.fillStyle = '#000';
    ctx.fillRect(px - 20, cy - 2, 7, 6);
    ctx.fillRect(px - 28, cy - 4, 9, 10);
    ctx.fillStyle = P.J;
    ctx.fillRect(px - 19, cy - 1, 6, 4);
    ctx.fillStyle = P.G;
    ctx.fillRect(px - 27, cy - 3, 7, 8);
    ctx.fillStyle = '#fcfcfc';
    ctx.fillRect(px - 25, cy - 1, 3, 3);
    ctx.fillStyle = '#fcfcfc';
    ctx.fillRect(px - 32, cy - 2, 3, 1);
    ctx.fillRect(px - 31, cy + 3, 2, 1);
  } else if (pose === 2) {
    // blocker punched out to the right
    ctx.fillStyle = '#000';
    ctx.fillRect(px + 13, cy - 2, 8, 6);
    ctx.fillRect(px + 20, cy - 7, 10, 15);
    ctx.fillStyle = P.J;
    ctx.fillRect(px + 13, cy - 1, 7, 4);
    ctx.fillStyle = P.L;
    ctx.fillRect(px + 21, cy - 6, 8, 13);
    ctx.fillStyle = P.J;
    ctx.fillRect(px + 21, cy, 8, 2);
    ctx.fillStyle = '#fcfcfc';
    ctx.fillRect(px + 32, cy - 2, 3, 1);
    ctx.fillRect(px + 32, cy + 3, 2, 1);
  }
}

const TOOTH_ORDER = [11, 13, 9, 12, 14, 10];

// Own player: a green arrow with a black outline, easy to spot on white ice and dark jerseys
function meMarker(px, y) {
  ctx.fillStyle = '#000';
  for (let r = 0; r < 6; r++) {
    ctx.fillRect(px - 5 + r, y - 6 + r, 11 - r * 2, 1);
  }
  ctx.fillStyle = C.me;
  for (let r = 0; r < 4; r++) {
    ctx.fillRect(px - 3 + r, y - 5 + r, 7 - r * 2, 1);
  }
}

export function drawPlayer(p, i, v, t, dt, isReplay) {
  const [x, z, fx, fz, stun, side, windup, defl, speed] = p;
  const skate = p[14] || 0;
  const lean = p[15] || 0;
  const charge = p[16] ?? -1;
  const swinging = p[17] || 0;
  const team = i < 2 ? 0 : 1;
  const P = pal(team, i);
  const px = Math.round(SX(x, z));
  const py = Math.round(SY(z));
  const st = skating[i];
  if (!isReplay) {
    if (dt > 0) {
      st.vx = (x - st.x) / dt;
      st.vz = (z - st.z) / dt;
    }
    st.x = x;
    st.z = z;
  }
  if (stun) {
    // Knocked flat on the ice, seeing stars
    const hm = p[20] !== 0;
    const spr = sprite(
      'f' + team + '_' + i + 'GLIDE' + hm,
      () => (hm ? HELMET(look().FRONT, 6) : look().FRONT).concat(GLIDE),
      P,
      false,
    );
    ctx.save();
    ctx.translate(px, py - 6);
    ctx.rotate(((fx < 0 ? -1 : 1) * Math.PI) / 2);
    ctx.drawImage(spr, -12, -17);
    ctx.restore();
    ctx.fillStyle = C.yel;
    for (let k = 0; k < 3; k++) {
      const a = t * 5 + k * 2.1;
      ctx.fillRect(px + Math.round(Math.cos(a) * 9), py - 18 + Math.round(Math.sin(a) * 3), 2, 2);
    }
    if (i === game.mySlot && game.mode !== 'attract') {
      meMarker(px, py - 28);
    }
    return;
  }
  // Skating animation: alternating pushes, glides, crossovers in turns, hockey stops
  let frame = 'GLIDE';
  if (skate === 4) {
    frame = 'STOP';
  } else if (skate === 2) {
    frame = ((t * 6 + i) | 0) % 2 ? 'CROSS' : 'GLIDE';
  } else if (skate === 1 && speed > 6) {
    frame = ['PUSHL', 'GLIDE', 'PUSHR', 'GLIDE'][((t * (1.6 + speed * 0.035) + i * 0.37) | 0) % 4];
  }
  if (!isReplay) {
    skateEffects(i, st, frame, x, z, px, py, fx);
  }
  const back = fz < 0.15;
  const flip = fx < -0.2;
  const hm = p[20] !== 0;
  const key = (back ? 'b' : 'f') + team + '_' + i + frame + lean + (hm ? 'H' : '');
  const spr = sprite(
    key,
    () =>
      LEAN(
        hm
          ? HELMET(back ? look().BACK : look().FRONT, back ? 8 : 6)
          : back
            ? look().BACK
            : look().FRONT,
        lean,
      ).concat(LEGS[frame]),
    P,
    flip,
    back ? NUMS[i] : null,
  );
  const celeb = v.cel >= 0 && v.cel === team;
  const sx0 = px - 12;
  const sy0 = py - spr.height + 1;
  // Stick
  const ext = defl ? 2 : 0;
  const wbx = x + (p[11] ?? fx * 7) + fx * ext;
  const wbz = z + (p[12] ?? fz * 7) + fz * ext;
  const bx = SX(wbx, wbz);
  const by = SY(wbz);
  const gx = px + (bx > px ? 9 : -9);
  const gy = py - 15;
  const drawStick = () => {
    if (celeb) {
      // Celebrating: short arms raised beside the helmet, the stick held crosswise in one glove
      const s = flip ? -1 : 1;
      const gy = sy0 + 2;
      for (const d of [-1, 1]) {
        pline(px + 8 * d, sy0 + 14, px + 9 * d, gy + 3, '#000');
        pline(px + 9 * d, sy0 + 14, px + 10 * d, gy + 3, P.J);
      }
      // stick across, held by its shaft in the stick-side glove, blade out on the far side
      const x0 = px + 3 * s;
      const x1 = px + 29 * s;
      pline(x0, gy, x1, gy, C.stick);
      pline(x0, gy + 1, x1, gy + 1, '#4c2c08');
      ctx.fillStyle = C.k;
      ctx.fillRect(s > 0 ? x1 - 1 : x1 - 4, gy - 1, 6, 3);
      for (const d of [-1, 1]) {
        ctx.fillStyle = '#000';
        ctx.fillRect(px + 10 * d - 3, gy - 2, 6, 6);
        ctx.fillStyle = P.G;
        ctx.fillRect(px + 10 * d - 2, gy - 1, 4, 4);
      }
      return;
    }
    if (charge >= 0) {
      // Charging a check: both hands forward, stick held across the chest
      const yy = sy0 + 17;
      pline(px - 13, yy, px + 13, yy, C.stick);
      pline(px - 13, yy + 1, px + 13, yy + 1, '#4c2c08');
      ctx.fillStyle = '#000';
      ctx.fillRect(px - 10, yy - 2, 5, 5);
      ctx.fillRect(px + 5, yy - 2, 5, 5);
      ctx.fillStyle = P.G;
      ctx.fillRect(px - 9, yy - 1, 3, 3);
      ctx.fillRect(px + 6, yy - 1, 3, 3);
    } else if (windup >= 0) {
      const hx = gx + (bx > px ? -10 : 10);
      const hy = gy - 13 - Math.min(7, windup * 8);
      pline(gx, gy, hx, hy, C.stick);
      pline(gx + 1, gy, hx + 1, hy, C.stick);
      ctx.fillStyle = C.k;
      ctx.fillRect(hx - 2, hy, 5, 2);
    } else {
      pline(gx, gy, bx, by, C.stick);
      pline(gx + 1, gy, bx + 1, by, '#4c2c08');
      ctx.fillStyle = defl ? C.yel : C.k;
      ctx.fillRect(Math.round(bx) + (bx > px ? 0 : -5), Math.round(by), 6, 2);
      if (swinging) {
        ctx.fillStyle = '#fcfcfc';
        for (let k = 1; k < 5; k++) {
          ctx.fillRect(Math.round(bx) + (bx > px ? -k * 3 : k * 3), Math.round(by) - k * 2, 2, 1);
        }
      }
    }
  };
  if (back) {
    drawStick();
  }
  ctx.drawImage(spr, sx0, sy0);
  // Face damage: missing teeth and a black eye
  if (!back) {
    const fd = face[i];
    const fxp = (c) => sx0 + (flip ? 23 - c : c);
    ctx.fillStyle = '#000';
    for (let k = 0; k < Math.min(6, fd.teeth); k++) {
      ctx.fillRect(fxp(TOOTH_ORDER[k]), sy0 + (gnus ? 12 : 9), 1, 1);
    }
    if (fd.bruise) {
      ctx.fillStyle = '#6c3c8c';
      for (const [c, r] of [
        [7, 6],
        [7, 7],
        [8, 7],
        [9, 7],
      ]) {
        ctx.fillRect(fxp(c), sy0 + r, 1, 1);
      }
    }
  }
  if (!back) {
    drawStick();
  }
  // Dash: short streaks behind the skates
  if (p[19] && speed > 40) {
    ctx.fillStyle = '#c4d4e8';
    for (let k = 0; k < 2; k++) {
      ctx.fillRect(px - Math.round(fx * 14) - 6 + k * 8, py - 2 - k * 3, 5, 1);
    }
  }
  // Speed lines while lunging into a check
  if (p[9]) {
    ctx.fillStyle = '#9c9ca8';
    for (let k = 0; k < 3; k++) {
      ctx.fillRect(px - Math.round(fx * 16) - 4 + k * 4, sy0 + 10 + k * 6, 6, 1);
    }
  }
  // Meter above the player
  const meter = (val, col) => {
    ctx.fillStyle = C.k;
    ctx.fillRect(px - 11, sy0 - 6, 22, 4);
    ctx.fillStyle = col;
    ctx.fillRect(px - 10, sy0 - 5, Math.round(Math.min(1, val) * 20), 2);
  };
  // The button's meter: white = a pass on release, yellow = a shot, red = a slapshot loading
  if (windup >= 0) {
    meter(
      windup / 1.2,
      windup < Sim.K.PASS_TAP ? '#fcfcfc' : windup < Sim.K.SLAP_HOLD ? C.yel : C.red,
    );
  }
  // Name tag and own-player marker
  let ty = sy0 - 7;
  if (i === game.mySlot && game.mode !== 'attract') {
    meMarker(px, ty);
    ty -= 8;
  }
  // Call bubble: PASS! / SHOOT!
  const call = p[13] || 0;
  if (call) {
    const label = call === 1 ? 'PASS!' : 'SHOOT!';
    const w = textW(label) + 6;
    const bx0 = px - (w >> 1);
    const by0 = ty - 11;
    ctx.fillStyle = '#000';
    ctx.fillRect(bx0 - 1, by0 - 1, w + 2, 9);
    ctx.fillRect(px - 1, by0 + 8, 3, 2);
    ctx.fillStyle = call === 1 ? '#fcfcfc' : C.yel;
    ctx.fillRect(bx0, by0, w, 7);
    ctx.fillRect(px, by0 + 7, 1, 2);
    ctx.fillStyle = '#000';
    for (let k = 0; k < label.length; k++) {
      const gl = FONT[label[k]];
      if (!gl) {
        continue;
      }
      for (let bb = 0; bb < 15; bb++) {
        if (gl[bb] === '1') {
          ctx.fillRect(bx0 + 3 + k * 4 + (bb % 3), by0 + 1 + ((bb / 3) | 0), 1, 1);
        }
      }
    }
    ty -= 11;
  }
  // Every player's name in quiet white: a soft shadow instead of an outline, a little see-through
  const nm = v.n[i];
  if (nm) {
    const str = nm.slice(0, 14).toUpperCase();
    const x0 = px - (textW(str) >> 1);
    const y0 = ty - 6;
    ctx.globalAlpha = 0.7;
    for (const [col, dx, dy] of [
      ['#000', 1, 1],
      ['#fff', 0, 0],
    ]) {
      ctx.fillStyle = col;
      for (let k = 0; k < str.length; k++) {
        const gl = FONT[str[k]];
        if (!gl) {
          continue;
        }
        for (let bb = 0; bb < 15; bb++) {
          if (gl[bb] === '1') {
            ctx.fillRect(x0 + dx + k * 4 + (bb % 3), y0 + dy + ((bb / 3) | 0), 1, 1);
          }
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}

export function drawPuck(v) {
  const [x, z] = v.pk;
  const px = Math.round(SX(x, z));
  const py = Math.round(SY(z));
  const h = Math.round(v.pk[3] || 0);
  const qy = py - h;
  ctx.fillStyle = C.shadow;
  ctx.fillRect(px - 3, py + 2, 7, 1);
  if (h > 0) {
    ctx.fillStyle = '#9c9ca8';
    ctx.fillRect(px - 3, py + 1, 7, 2);
  }
  ctx.fillStyle = '#000';
  ctx.fillRect(px - 3, qy - 1, 7, 3);
  ctx.fillRect(px - 2, qy + 2, 5, 1);
  ctx.fillStyle = '#505060';
  ctx.fillRect(px - 2, qy - 2, 5, 1);
  ctx.fillStyle = '#9c9ca8';
  ctx.fillRect(px - 1, qy - 2, 2, 1);
}
