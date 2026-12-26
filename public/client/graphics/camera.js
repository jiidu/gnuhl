// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The close broadcast camera: turns rink coordinates into screen pixels.
import { MID } from '../rink-size.js';

// Close broadcast camera: ZY = vertical zoom, the view also pans sideways (camX).
export const ZY = 1.75;

export const cam = { z: 120, x: MID };

// What the camera sees: the rink z at the top of the screen and the x in the middle
export let zTop = 120;
export let camX = MID;

export function pointCamera(z, x) {
  zTop = z;
  camX = x;
}

export const SY = (z) => 20 + (z - zTop) * ZY;

export const SC = (z) => 2.05 + 0.0034 * (z - zTop);

export const SX = (x, z) => 160 + (x - camX) * SC(z);
