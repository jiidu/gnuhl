// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Marks on top of the game: the own player's arrow, names, calls, the button's meter and the
// crosshair.
import { K } from '../../sim.js';
import { VIEW_HEIGHT, VIEW_WIDTH, ctx } from '../canvas.js';
import { COLORS } from '../colors.js';
import { mouse } from '../input/input.js';
import { toScreenX, toScreenY } from './camera.js';
import { drawText, fillBox, textWidth } from './pixels.js';

// ---- Above a player. x is the middle and y the bottom of the mark. ----

// A green arrow with a black outline, easy to spot on white ice and dark jerseys
export function drawOwnMarker(x, y) {
  for (let row = 0; row < 6; row++) {
    fillBox(COLORS.black, x - 5 + row, y - 6 + row, 11 - row * 2, 1);
  }
  for (let row = 0; row < 4; row++) {
    fillBox(COLORS.ownPlayer, x - 3 + row, y - 5 + row, 7 - row * 2, 1);
  }
}

const CALLS = {
  1: { text: 'PASS!', color: COLORS.white },
  2: { text: 'SHOOT!', color: COLORS.yellow },
};

export function drawCallBubble(call, x, y) {
  const { text, color } = CALLS[call];
  const width = textWidth(text) + 6;
  const left = x - Math.floor(width / 2);
  const top = y - 11;
  fillBox(COLORS.black, left - 1, top - 1, width + 2, 9);
  fillBox(COLORS.black, x - 1, top + 8, 3, 2);
  fillBox(color, left, top, width, 7);
  fillBox(color, x, top + 7, 1, 2);
  drawText(text, left + 3, top + 1, COLORS.black);
}

const MAX_NAME_LENGTH = 14;

// Quiet white, a little see-through, with a soft shadow instead of an outline
export function drawNameTag(name, x, y) {
  const text = name.slice(0, MAX_NAME_LENGTH).toUpperCase();
  const left = x - Math.floor(textWidth(text) / 2);
  const top = y - 6;
  ctx.globalAlpha = 0.7;
  drawText(text, left + 1, top + 1, '#000');
  drawText(text, left, top, '#fff');
  ctx.globalAlpha = 1;
}

const FULL_METER_SECONDS = 1.2;

// What letting go of the button would do: white = a pass, yellow = a shot, red = a slapshot
function meterColor(windup) {
  if (windup < K.PASS_TAP) {
    return COLORS.white;
  }
  return windup < K.SLAP_HOLD ? COLORS.yellow : COLORS.red;
}

export function drawMeter(windup, x, y) {
  const share = Math.min(1, windup / FULL_METER_SECONDS);
  fillBox(COLORS.black, x - 11, y, 22, 4);
  fillBox(meterColor(windup), x - 10, y + 1, Math.round(share * 20), 2);
}

// ---- Crosshair ----

export function drawCrosshair() {
  const x = Math.round(mouse.x);
  const y = Math.round(mouse.y);
  const color = mouse.isPressed ? COLORS.red : COLORS.yellow;
  fillBox(COLORS.black, x - 4, y - 1, 9, 3);
  fillBox(COLORS.black, x - 1, y - 4, 3, 9);
  fillBox(color, x - 3, y, 7, 1);
  fillBox(color, x, y - 3, 1, 7);
  fillBox(COLORS.black, x, y, 1, 1);
}

// ---- The arrow at the edge of the screen that points to the own player outside it ----

const EDGE_MARGIN = 11;

// Which side of the line from a to b the point is on, as the sign of the result
const sideOf = (a, b, x, y) => (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);

function fillTriangle(corners, color) {
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  const [a, b, c] = corners;
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
      const sides = [
        [a, b],
        [b, c],
        [c, a],
      ].map(([from, to]) => sideOf(from, to, x + 0.5, y + 0.5));
      if (sides.every((side) => side >= 0) || sides.every((side) => side <= 0)) {
        fillBox(color, x, y, 1, 1);
      }
    }
  }
}

// direction: a unit vector
function drawArrowHead(center, direction, size, color) {
  const point = (forward, sideways) => ({
    x: center.x + (direction.x * forward - direction.y * sideways) * size,
    y: center.y + (direction.y * forward + direction.x * sideways) * size,
  });
  fillTriangle([point(6, 0), point(-5, 6), point(-5, -6)], color);
}

export function drawEdgeArrow(playerX, playerZ) {
  const x = toScreenX(playerX, playerZ);
  const y = toScreenY(playerZ) - 16;
  if (x >= 0 && x <= VIEW_WIDTH && y >= 0 && y <= VIEW_HEIGHT) {
    return;
  }
  const middle = { x: VIEW_WIDTH / 2, y: VIEW_HEIGHT / 2 };
  const distance = Math.hypot(x - middle.x, y - middle.y) || 1;
  const direction = { x: (x - middle.x) / distance, y: (y - middle.y) / distance };
  const toEdge = Math.min(
    (middle.x - EDGE_MARGIN) / Math.max(1e-3, Math.abs(direction.x)),
    (middle.y - EDGE_MARGIN) / Math.max(1e-3, Math.abs(direction.y)),
  );
  const center = { x: middle.x + direction.x * toEdge, y: middle.y + direction.y * toEdge };
  drawArrowHead(center, direction, 1.35, COLORS.black);
  drawArrowHead(center, direction, 1, COLORS.ownPlayer);
}
