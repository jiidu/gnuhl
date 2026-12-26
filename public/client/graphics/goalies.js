// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Draws the goalies.
import { ctx } from '../canvas.js';
import { COLORS } from '../colors.js';
import { toPixel } from './camera.js';
import { fillBox } from './pixels.js';
import { goaliePalette, goalieSprite } from './sprites.js';

// The poses of a goalie in a snapshot
const GLOVE_SAVE = 1;
const BLOCKER_SAVE = 2;
const BUTTERFLY = 3;

const HALF_WIDTH = 15;

// The glove stretched out to the left; y is the height of the hand
function drawGloveSave(palette, x, y) {
  fillBox(COLORS.black, x - 20, y - 2, 7, 6);
  fillBox(COLORS.black, x - 28, y - 4, 9, 10);
  fillBox(palette.J, x - 19, y - 1, 6, 4);
  fillBox(palette.G, x - 27, y - 3, 7, 8);
  fillBox(COLORS.white, x - 25, y - 1, 3, 3);
  fillBox(COLORS.white, x - 32, y - 2, 3, 1);
  fillBox(COLORS.white, x - 31, y + 3, 2, 1);
}

// The blocker punched out to the right
function drawBlockerSave(palette, x, y) {
  fillBox(COLORS.black, x + 13, y - 2, 8, 6);
  fillBox(COLORS.black, x + 20, y - 7, 10, 15);
  fillBox(palette.J, x + 13, y - 1, 7, 4);
  fillBox(palette.L, x + 21, y - 6, 8, 13);
  fillBox(palette.J, x + 21, y, 8, 2);
  fillBox(COLORS.white, x + 32, y - 2, 3, 1);
  fillBox(COLORS.white, x + 32, y + 3, 2, 1);
}

// net: 0 = the top one, 1 = the bottom one
export function drawGoalie([x, z, pose], net) {
  const sprite = goalieSprite(net, pose === BUTTERFLY);
  const [px, py] = toPixel(x, z);
  const top = py - sprite.height + 1;
  ctx.drawImage(sprite, px - HALF_WIDTH, top);
  if (pose === GLOVE_SAVE) {
    drawGloveSave(goaliePalette(net), px, top + 17);
  } else if (pose === BLOCKER_SAVE) {
    drawBlockerSave(goaliePalette(net), px, top + 17);
  }
}
