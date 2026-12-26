// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The close broadcast camera: follows the play and turns rink coordinates into screen pixels.
import { L as RINK_LENGTH, MID } from '../../sim.js';
import { VIEW_WIDTH } from '../canvas.js';

export const VERTICAL_ZOOM = 1.75; // pixels per rink unit
export const TOP_MARGIN = 20; // pixels above the rink line `top`

const FOCUS_FROM_TOP = 68; // rink units from the top of the view to what the camera follows
const HIGHEST_TOP = -14;
const LOWEST_TOP = RINK_LENGTH - 105;
const MAX_PAN = 24;

let top = 120; // the rink z near the top edge of the screen
let middle = MID; // the rink x in the middle of the screen

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Things further down the screen are closer and therefore larger
const pixelsPerUnit = (z) => 2.05 + 0.0034 * (z - top);

export const toScreenY = (z) => TOP_MARGIN + (z - top) * VERTICAL_ZOOM;
export const toScreenX = (x, z) => VIEW_WIDTH / 2 + (x - middle) * pixelsPerUnit(z);
export const toRinkZ = (y) => top + (y - TOP_MARGIN) / VERTICAL_ZOOM;

// The whole pixel where a spot on the rink is; height is in pixels above the ice
export const toPixel = (x, z, height = 0) => [
  Math.round(toScreenX(x, z)),
  Math.round(toScreenY(z) - height),
];

export function screenToRink(x, y) {
  const z = toRinkZ(y);
  return { x: middle + (x - VIEW_WIDTH / 2) / pixelsPerUnit(z), z };
}

// How far the camera has moved from the middle of the rink and from its top end, in rink units
export const cameraOffset = () => ({ x: middle - MID, z: top });

// Glides towards the spot, faster along the rink than across it
export function followSpot(x, z, dt) {
  const targetTop = clamp(z - FOCUS_FROM_TOP, HIGHEST_TOP, LOWEST_TOP);
  const targetMiddle = clamp(x, MID - MAX_PAN, MID + MAX_PAN);
  top += (targetTop - top) * Math.min(1, dt * 4);
  middle += (targetMiddle - middle) * Math.min(1, dt * 3);
}
