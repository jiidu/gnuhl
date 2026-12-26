// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The puck and the trail behind it.
import { COLORS } from '../colors.js';
import { game } from '../state.js';
import { toPixel, toScreenX, toScreenY } from './camera.js';
import { drawLine, fillBox } from './pixels.js';

const TRAIL_SECONDS = 0.28;
const SLOWEST_TRAIL = 60; // rink units per second
const THICK_TRAIL = 170;
const HOT_TRAIL = 230; // a hard shot leaves a burning trail

const trail = []; // { x, z, height, time }, oldest first

function updateTrail(view) {
  const [x, z, owner, height] = view.pk;
  if (owner < 0 && view.ph === 'play') {
    trail.push({ x, z, height, time: game.time });
  } else {
    trail.length = 0;
  }
  while (trail.length && trail[0].time < game.time - TRAIL_SECONDS) {
    trail.shift();
  }
}

// age: 0 = just now, 1 = about to disappear
function trailColor(speed, age) {
  if (speed > HOT_TRAIL) {
    return age < 0.5 ? COLORS.yellow : '#fca044';
  }
  return age < 0.4 ? '#505060' : COLORS.steel;
}

// Shows the flight of passes, shots and tip-ins
export function drawPuckTrail(view) {
  updateTrail(view);
  for (let i = 1; i < trail.length; i++) {
    const from = trail[i - 1];
    const to = trail[i];
    const seconds = Math.max(1e-3, to.time - from.time);
    const speed = Math.hypot(to.x - from.x, to.z - from.z) / seconds;
    if (speed < SLOWEST_TRAIL) {
      continue;
    }
    const color = trailColor(speed, (game.time - to.time) / TRAIL_SECONDS);
    const fromX = toScreenX(from.x, from.z);
    const fromY = toScreenY(from.z) - from.height;
    const toX = toScreenX(to.x, to.z);
    const toY = toScreenY(to.z) - to.height;
    drawLine(fromX, fromY, toX, toY, color);
    if (speed > THICK_TRAIL) {
      drawLine(fromX, fromY + 1, toX, toY + 1, color);
    }
  }
}

export function drawPuck(view) {
  const [x, z, , flightHeight] = view.pk;
  const [px, iceY] = toPixel(x, z);
  const height = Math.round(flightHeight);
  const py = iceY - height;
  fillBox(COLORS.shadow, px - 3, iceY + 2, 7, 1);
  if (height > 0) {
    fillBox(COLORS.steel, px - 3, iceY + 1, 7, 2);
  }
  fillBox(COLORS.black, px - 3, py - 1, 7, 3);
  fillBox(COLORS.black, px - 2, py + 2, 5, 1);
  fillBox('#505060', px - 2, py - 2, 5, 1);
  fillBox(COLORS.steel, px - 1, py - 2, 2, 1);
}
