// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Things that flash, fly or stay on the ice: sparks, snow, blood, teeth and loose helmets.
import { stopSfx, strideSfx } from '../audio/effects.js';
import { VH, VW } from '../canvas.js';
import { game } from '../state.js';

export const decals = [];

export const sparks = [];

export const marks = [];

export const sprays = [];

export const puckTrail = [];

export const flyers = [];

export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Per-player face damage (missing teeth, black eye) and skating state, kept on the client
export const face = [0, 1, 2, 3].map(() => ({ teeth: 0, bruise: false }));

export const skating = [0, 1, 2, 3].map(() => ({
  frame: 'GLIDE',
  x: 0,
  z: 0,
  vx: 0,
  vz: 0,
  sfx: 0,
  mark: 0,
}));

// Skate marks, snow spray and the scrape sound of each push
export function skateEffects(i, st, frame, x, z, px, py, fx) {
  const prev = st.frame;
  st.frame = frame;
  const sp = Math.hypot(st.vx, st.vz);
  if (sp < 5) {
    return;
  }
  const ux = st.vx / sp;
  const uz = st.vz / sp;
  const nx = -uz;
  const nz = ux;
  const now = performance.now();
  const onScreen = px > -20 && px < VW + 20 && py > 0 && py < VH + 30;
  const vol = !onScreen ? 0 : i === game.mySlot ? 1 : 0.45;
  if ((frame === 'PUSHL' || frame === 'PUSHR') && frame !== prev) {
    if (vol && now - st.sfx > 90) {
      strideSfx(vol * Math.min(1, sp / 60));
      st.sfx = now;
    }
    // the pushing skate carves a short diagonal line outwards and backwards
  } else if (frame === 'CROSS' && frame !== prev) {
    if (vol && now - st.sfx > 90) {
      strideSfx(vol * 0.8);
      st.sfx = now;
    }
    // ice shavings thrown to the outside of the turn
    const out = (fx >= 0 ? -1 : 1) * (Math.abs(ux) > 0.3 ? Math.sign(ux) : 1);
    for (let k = 0; k < 7; k++) {
      sprays.push({
        x: px + (Math.random() - 0.5) * 10,
        y: py - 1,
        vx: out * (40 + Math.random() * 50) - ux * 20,
        vy: -25 - Math.random() * 35,
        t: 0.22 + Math.random() * 0.15,
      });
    }
  } else if (frame === 'STOP') {
    if (now - st.mark > 45) {
      st.mark = now;
      if (vol && now - st.sfx > 260) {
        stopSfx(vol);
        st.sfx = now;
      }
      for (let k = 0; k < 6; k++) {
        sprays.push({
          x: px + (Math.random() - 0.5) * 16,
          y: py - 1,
          vx: ux * 70 + (Math.random() - 0.5) * 50,
          vy: -30 - Math.random() * 40,
          t: 0.3 + Math.random() * 0.15,
        });
      }
    }
  }
  while (marks.length > 1400) {
    marks.shift();
  }
}

// The screen shakes for a moment after a hit
let shake = 0;

export function shakeScreen(seconds) {
  shake = seconds;
}

export function fadeShake(dt) {
  shake = Math.max(0, shake - dt);
  return shake;
}
