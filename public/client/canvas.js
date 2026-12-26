// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The game canvas: 320x224 pixel art, scaled up to fit the window.

export const VIEW_WIDTH = 320;
export const VIEW_HEIGHT = 224;

export const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

export const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

export const isTouchScreen = () => document.body.classList.contains('touch');

// Integer pixel scaling where there is room; phones get a fractional scale to fill the screen
export function fitToWindow() {
  const largestScale = Math.min(innerWidth / VIEW_WIDTH, innerHeight / VIEW_HEIGHT);
  const wholePixels = largestScale >= 2 || !isTouchScreen();
  const scale = wholePixels ? Math.max(1, Math.floor(largestScale)) : Math.max(0.5, largestScale);
  const stage = document.getElementById('stage');
  stage.style.width = VIEW_WIDTH * scale + 'px';
  stage.style.height = VIEW_HEIGHT * scale + 'px';
  stage.style.setProperty('--s', scale);
}

export function initCanvas() {
  addEventListener('resize', fitToWindow);
  fitToWindow();
}
