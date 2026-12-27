// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Drawing with single pixels: boxes, the bitmap font and lines without smoothing.
import { ctx } from '../canvas.js';

export function fillBox(color, x, y, width, height, target = ctx) {
  target.fillStyle = color;
  target.fillRect(x, y, width, height);
}

// ---- Text ----

const GLYPH_COLUMNS = 3;
const GLYPH_ADVANCE = 4; // a letter and the gap after it

// 3x5 bitmaps, row by row from the top left
const FONT = {
  A: '010101111101101',
  B: '110101110101110',
  C: '011100100100011',
  D: '110101101101110',
  E: '111100110100111',
  F: '111100110100100',
  G: '011100101101011',
  H: '101101111101101',
  I: '111010010010111',
  J: '001001001101010',
  K: '101101110101101',
  L: '100100100100111',
  M: '101111111101101',
  N: '110101101101101',
  O: '010101101101010',
  P: '110101110100100',
  Q: '010101101110011',
  R: '110101110101101',
  S: '011100010001110',
  T: '111010010010010',
  U: '101101101101111',
  V: '101101101101010',
  W: '101101111111101',
  X: '101101010101101',
  Y: '101101010010010',
  Z: '111001010100111',
  Ä: '101010101111101',
  Ö: '101010101101010',
  0: '111101101101111',
  1: '010110010010111',
  2: '110001010100111',
  3: '110001010001110',
  4: '101101111001001',
  5: '111100110001110',
  6: '011100111101111',
  7: '111001010010010',
  8: '111101111101111',
  9: '111101111001110',
  '-': '000000111000000',
  '!': '010010010000010',
};

export const textWidth = (text, stretch = 1) => (text.length * GLYPH_ADVANCE - 1) * stretch;

// stretch: how many pixels wide one dot of the font is
export function drawText(text, x, y, color, { target = ctx, stretch = 1 } = {}) {
  target.fillStyle = color;
  [...text].forEach((letter, index) => {
    const left = x + index * GLYPH_ADVANCE * stretch;
    [...(FONT[letter] ?? '')].forEach((dot, i) => {
      if (dot === '1') {
        const column = i % GLYPH_COLUMNS;
        const row = Math.floor(i / GLYPH_COLUMNS);
        target.fillRect(left + column * stretch, y + row, stretch, 1);
      }
    });
  });
}

// ---- Lines ----

const MAX_LINE_PIXELS = 400; // longer than any line on the screen

// Bresenham's line: one hard pixel at a time
export function drawLine(fromX, fromY, toX, toY, color, target = ctx) {
  let x = Math.round(fromX);
  let y = Math.round(fromY);
  const endX = Math.round(toX);
  const endY = Math.round(toY);
  const width = Math.abs(endX - x);
  const height = -Math.abs(endY - y);
  const stepX = x < endX ? 1 : -1;
  const stepY = y < endY ? 1 : -1;
  let error = width + height;
  target.fillStyle = color;
  for (let i = 0; i < MAX_LINE_PIXELS; i++) {
    target.fillRect(x, y, 1, 1);
    if (x === endX && y === endY) {
      break;
    }
    const doubled = 2 * error;
    if (doubled >= height) {
      error += height;
      x += stepX;
    }
    if (doubled <= width) {
      error += width;
      y += stepY;
    }
  }
}
