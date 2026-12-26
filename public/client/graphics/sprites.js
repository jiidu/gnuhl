// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Turns the text sprites into canvases: palettes, helmets, the gnu and human looks, jersey numbers.
import { TEAMS } from '../teams.js';
import { FONT } from './pixels.js';
import {
  BACK,
  FRONT,
  GNU_HEAD_B,
  GNU_HEAD_F,
  G_BACK,
  G_BUTTER_B,
  G_BUTTER_F,
  G_FRONT,
} from './sprite-data.js';

// Hair and moustache per player slot (0..3) and goalie (4, 5). Slot 2 is bald.
const HAIR = [
  ['#8c4c14', '#5c2c04'],
  ['#f8d878', '#c8a038'],
  ['#fcc898', '#d89860'],
  ['#d84c1c', '#982c04'],
  ['#202020', '#000000'],
  ['#c88c3c', '#8c5c14'],
];

const MOUSTACHE = ['#5c2c04', '#fcc898', '#303030', '#982c04', '#202020', '#8c5c14'];

export const palCache = {};

export function pal(t, who) {
  const pk = t + '_' + (who || 0);
  if (palCache[pk]) {
    return palCache[pk];
  }
  const T = TEAMS[t];
  const Hh = HAIR[who || 0];
  const Fu = FUR[who || 0];
  return (palCache[pk] = {
    R: Hh[0],
    r: Hh[1],
    M: MOUSTACHE[who || 0],
    T: '#fcfcfc',
    K: '#000',
    H: T.G,
    h: T.h,
    J: T.J,
    j: T.j,
    W: T.W,
    N: T.N,
    G: T.G,
    g: '#fcfcfc',
    D: T.D,
    d: T.d,
    S: T.S,
    B: '#404048',
    b: '#d8dce4',
    F: '#fcc898',
    f: '#d89860',
    V: '#a4e4fc',
    O: T.O,
    P: T.P,
    L: '#fce0a8',
    Q: T.Q,
    q: T.q,
    Y: T.Y,
    U: Fu[0],
    u: Fu[1],
    Z: Fu[2],
    X: '#e8dcc0',
    x: '#a89870',
    ...(gnus ? { M: Fu[3] } : {}),
  });
}

// Helmet: the top of the hair becomes a team-coloured helmet (the mullet still shows below it at the back)
export const HELMET = (rows, n, off) =>
  gnus
    ? GNU_HELMET(rows, off || 0)
    : rows.map((r, i) => {
        if (i >= n) {
          return r;
        }
        let s2 = r.replace(/R/g, 'Q').replace(/r/g, 'q');
        // white centre stripe on the shell, so the helmet never reads as hair
        if (i >= 1 && i <= 3) {
          for (const c of [11 + (off || 0), 12 + (off || 0)]) {
            if (s2[c] === 'Q' || s2[c] === 'q') {
              s2 = s2.slice(0, c) + 'Y' + s2.slice(c + 1);
            }
          }
        }
        return s2;
      });

// Gnus: the same body with a gnu's head: horns, a long dark face and a beard instead of the moustache.
// The eyes and the teeth sit where a human's are, so the black eye and missing teeth work the same.
// Each player slot has its own fur colour. Head rows are written as left halves and mirrored.
export let gnus = true;

// Rows 0-12 of every player sprite are the head. off pads the head for the wider goalie sprites.
function gnuize(rows, front, off) {
  const pad = '.'.repeat(off);
  return (front ? GNU_HEAD_F : GNU_HEAD_B)
    .map((r) => pad + r + pad)
    .concat(
      rows.slice(13).map((r, i) => {
        r = r.replace(/R/g, 'M'); // the mullet at the back becomes the mane
        const beard = front && ['KMMMMMMK', 'KMMMMK', 'KMMK'][i];
        if (beard) {
          const c = off + 12 - beard.length / 2;
          r = r.slice(0, c) + beard + r.slice(c + beard.length);
        }
        return r;
      }),
    );
}

// The helmet covers the top of the head; the horns come out through it
const GNU_HELMET = (rows, off) =>
  rows.map((r, i) => {
    if (i < 2 || i > 5) {
      return r;
    }
    const a = 7 + off;
    const b = 17 + off;
    let s2 = r.slice(0, a) + r.slice(a, b).replace(/[UuM]/g, 'Q') + r.slice(b);
    if (i <= 4) {
      s2 = s2.slice(0, 11 + off) + 'YY' + s2.slice(13 + off);
    }
    return s2;
  });

const HUMAN = { FRONT, BACK, G_FRONT, G_BACK, G_BUTTER_F, G_BUTTER_B };

const GNU = {
  FRONT: gnuize(FRONT, true, 0),
  BACK: gnuize(BACK, false, 0),
  G_FRONT: gnuize(G_FRONT, true, 3),
  G_BACK: gnuize(G_BACK, false, 3),
  G_BUTTER_F: gnuize(G_BUTTER_F, true, 3),
  G_BUTTER_B: gnuize(G_BUTTER_B, false, 3),
};

export const look = () => (gnus ? GNU : HUMAN);

// Fur, shade, muzzle and beard per player slot (0..3) and goalie (4, 5)
const FUR = [
  ['#8c8078', '#6c6058', '#3c3434', '#202020'],
  ['#a87448', '#80522c', '#3c2818', '#2c1c10'],
  ['#4c4448', '#343034', '#1c1818', '#e8e8e8'],
  ['#d8a850', '#b08030', '#5c3c18', '#f8e0a0'],
  ['#e0d4bc', '#c0b090', '#6c5c48', '#8c7c6c'],
  ['#b85c34', '#8c3c1c', '#3c1c10', '#202020'],
];

export function setGnus(on) {
  gnus = on;
  spriteCache.clear();
  for (const k in palCache) {
    delete palCache[k];
  }
}

export const LEAN = (rows, d) =>
  rows.map((r) => (d > 0 ? '.' + r.slice(0, -1) : d < 0 ? r.slice(1) + '.' : r));

export const spriteCache = new Map();

export function sprite(key, rows, p, flip, num) {
  const id = key + (flip ? 'f' : '') + (num != null ? '#' + num : '');
  if (spriteCache.has(id)) {
    return spriteCache.get(id);
  }
  if (typeof rows === 'function') {
    rows = rows();
  }
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const ch = r[x];
      if (ch === '.') {
        continue;
      }
      g.fillStyle = p[ch] || '#f0f';
      g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
    }
  });
  if (num != null) {
    // Jersey number in the 3x5 font, never mirrored
    const str = String(num);
    const wd = str.length * 8 - 2;
    const x0 = (w >> 1) - (wd >> 1);
    g.fillStyle = p.N;
    for (let i = 0; i < str.length; i++) {
      const gl = FONT[str[i]];
      for (let b = 0; b < 15; b++) {
        if (gl[b] === '1') {
          g.fillRect(x0 + i * 8 + (b % 3) * 2, 15 + ((b / 3) | 0), 2, 1);
        }
      }
    }
  }
  spriteCache.set(id, c);
  return c;
}
