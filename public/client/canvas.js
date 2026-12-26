// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The game canvas: 320x224 pixel art, scaled up to fit the window.

export const VW = 320;

export const VH = 224;

export const cv = document.getElementById('game');

export const ctx = cv.getContext('2d');

const stage = document.getElementById('stage');

export function fit() {
  // Integer pixel scaling where there is room; phones get a fractional scale to fill the screen
  const raw = Math.min(innerWidth / VW, innerHeight / VH);
  const s =
    raw >= 2 || !document.body.classList.contains('touch')
      ? Math.max(1, Math.floor(raw))
      : Math.max(0.5, raw);
  stage.style.width = VW * s + 'px';
  stage.style.height = VH * s + 'px';
  stage.style.setProperty('--s', s);
}

cv.width = VW;

cv.height = VH;

ctx.imageSmoothingEnabled = false;

addEventListener('resize', fit);

fit();
