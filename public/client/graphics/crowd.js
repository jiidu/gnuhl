// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The crowd in the stands: fans, scarves and their mood.
import { VW } from '../canvas.js';
import { mix } from '../colors.js';
import { TEAM_DB, teamSel } from '../teams.js';

// Crowd: pre-drawn tiles that scroll with the camera. Fans are drawn at about half a player's size,
// seated in rows with aisles; four frames (two idle, two cheering) are swapped to animate them cheaply.
let seed = 7;

export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export const CROWD_H = 280;

const ROW_H = 14;

const crowdFrames = [0, 1, 2, 3].map(() => {
  const c = document.createElement('canvas');
  c.width = VW;
  c.height = CROWD_H;
  return c;
});

export function buildCrowd(home, away) {
  seed = 11;
  const skin = ['#fcd8b0', '#f0bc8c', '#d8a070', '#b07848', '#7c5030'];
  const hair = ['#2c1c10', '#5c3418', '#8c5c24', '#d8b060', '#a0a0a8', '#181818', '#c84818'];
  const casual = ['#5c6470', '#28303c', '#3c5c8c', '#8c2c2c', '#2c6c3c', '#c8c8c8', '#6c4c8c'];
  const seat = mix(home.c1, '#202030', 0.55);
  const seatD = mix(seat, '#000000', 0.45);
  const isAisle = (x) => x < 4 || x > VW - 5 || (x > 155 && x < 166);
  const fans = [];
  for (let row = 0; row < CROWD_H / ROW_H; row++) {
    for (let cx = 9 + (row % 2) * 5; cx < VW - 6; cx += 10) {
      if (isAisle(cx - 5) || isAisle(cx + 5)) {
        continue;
      }
      const r = rnd();
      const shirt =
        r < 0.5
          ? { c: home.c1, s: home.c3 }
          : r < 0.62
            ? { c: '#f0f0f0', s: home.c1 }
            : r < 0.72
              ? { c: away.c1, s: away.c3 }
              : { c: casual[(rnd() * casual.length) | 0], s: null };
      fans.push({
        row,
        cx: cx + Math.round(rnd() * 2 - 1),
        empty: rnd() < 0.1,
        skin: skin[(rnd() * skin.length) | 0],
        hair: hair[(rnd() * hair.length) | 0],
        cap: rnd() < 0.22 ? (rnd() < 0.6 ? home.c1 : '#202020') : null,
        bald: rnd() < 0.1,
        shirt,
        fan: rnd(),
        scarf: rnd() < 0.18,
        ph: rnd(),
      });
    }
  }
  crowdFrames.forEach((cv, f) => {
    const g = cv.getContext('2d');
    for (let row = 0; row < CROWD_H / ROW_H; row++) {
      const y0 = row * ROW_H;
      g.fillStyle = row % 2 ? '#1a1a24' : '#20202c';
      g.fillRect(0, y0, VW, ROW_H);
      g.fillStyle = seatD;
      g.fillRect(0, y0 + 11, VW, 3);
      g.fillStyle = '#0c0c12';
      g.fillRect(0, y0 + 13, VW, 1);
    }
    // Aisles with steps and a handrail
    for (const [ax, aw] of [
      [0, 4],
      [VW - 4, 4],
      [156, 10],
    ]) {
      g.fillStyle = '#4c4c58';
      g.fillRect(ax, 0, aw, CROWD_H);
      g.fillStyle = '#34343e';
      for (let y = 0; y < CROWD_H; y += 7) {
        g.fillRect(ax, y, aw, 1);
      }
      if (aw > 6) {
        g.fillStyle = '#a0a0ac';
        g.fillRect(ax + aw / 2, 0, 1, CROWD_H);
      }
    }
    const cheer = f >= 2;
    for (const F of fans) {
      const y0 = F.row * ROW_H;
      const x = F.cx;
      if (F.empty) {
        g.fillStyle = seat;
        g.fillRect(x - 4, y0 + 6, 8, 5);
        g.fillStyle = seatD;
        g.fillRect(x - 4, y0 + 10, 8, 1);
        continue;
      }
      // who stands up when the crowd goes wild, and who moves a little in the idle frames
      const stand = cheer && F.fan < 0.7;
      const bounce = stand ? (f === 2 ? 3 : 2) : f === 1 && F.ph < 0.25 ? 1 : 0;
      const y = y0 - bounce;
      const lean = f === 1 && F.ph > 0.85 ? 1 : 0;
      const hx = x - 2 + lean;
      // outline, shoulders, head
      g.fillStyle = '#08080c';
      g.fillRect(x - 5, y + 5, 11, 7 + bounce);
      g.fillRect(hx - 1, y, 7, 7);
      g.fillStyle = F.shirt.c;
      g.fillRect(x - 4, y + 6, 9, 6 + bounce);
      g.fillStyle = mix(F.shirt.c, '#000000', 0.3);
      g.fillRect(x - 4, y + 6, 1, 6 + bounce);
      g.fillRect(x + 4, y + 6, 1, 6 + bounce);
      if (F.shirt.s) {
        g.fillStyle = F.shirt.s;
        g.fillRect(x - 4, y + 9, 9, 1);
      }
      g.fillStyle = F.skin;
      g.fillRect(hx, y + 1, 5, 5);
      g.fillStyle = '#101010';
      g.fillRect(hx + 1, y + 3, 1, 1);
      g.fillRect(hx + 3, y + 3, 1, 1);
      if (F.cap) {
        g.fillStyle = F.cap;
        g.fillRect(hx, y + 1, 5, 2);
        g.fillRect(hx + (lean ? 4 : -1), y + 2, 2, 1);
      } else if (!F.bald) {
        g.fillStyle = F.hair;
        g.fillRect(hx, y + 1, 5, 1);
        g.fillRect(hx, y + 2, 1, 1);
        g.fillRect(hx + 4, y + 2, 1, 1);
      }
      if (cheer && (stand || F.fan < 0.85)) {
        if (F.scarf && stand) {
          // scarf held up over the head, in the home colours
          const sy = y - 3 - (f === 3 ? 1 : 0);
          g.fillStyle = '#08080c';
          g.fillRect(x - 7, sy - 1, 15, 4);
          g.fillStyle = home.c1;
          g.fillRect(x - 6, sy, 13, 2);
          g.fillStyle = home.c3;
          for (let k = -6; k < 7; k += 3) {
            g.fillRect(x + k, sy, 1, 2);
          }
        } else if (stand) {
          // both arms up, alternating height between the two cheering frames
          const up = f === 2 ? 5 : 3;
          const up2 = f === 2 ? 3 : 5;
          g.fillStyle = F.shirt.c;
          g.fillRect(x - 5, y + 1 - up + 4, 2, up + 2);
          g.fillRect(x + 4, y + 1 - up2 + 4, 2, up2 + 2);
          g.fillStyle = F.skin;
          g.fillRect(x - 5, y - up + 3, 2, 2);
          g.fillRect(x + 4, y - up2 + 3, 2, 2);
        } else {
          // clapping in front of the chest
          g.fillStyle = F.skin;
          g.fillRect(x - 1 + (f === 2 ? 0 : 1), y + 7, 2, 2);
        }
      }
    }
  });
}

// Crowd mood: idle, ooh (half stand up), cheering
export const crowdMood = { cheer: 0, ooh: 0, idle: 0, frame: 0 };

export function crowdFrameFor(dt, t) {
  crowdMood.cheer = Math.max(0, crowdMood.cheer - dt);
  crowdMood.ooh = Math.max(0, crowdMood.ooh - dt);
  if (crowdMood.cheer > 0) {
    return crowdFrames[2 + (((t * 5) | 0) % 2)];
  }
  if (crowdMood.ooh > 0) {
    return crowdFrames[2];
  }
  return crowdFrames[((t * 1.3) | 0) % 2];
}

export function initCrowd() {
  buildCrowd(TEAM_DB[teamSel[0]], TEAM_DB[teamSel[1]]);
}
