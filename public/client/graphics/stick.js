// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Draws the sticks. A customized player's stick and the tape on its blade have the colours he has
// chosen.
import { COLORS } from '../colors.js';
import { STICKS, TAPES } from '../own-player.js';
import { toScreenX, toScreenY } from './camera.js';
import { drawLine, fillBox } from './pixels.js';

// look: see look.js, or null for the usual stick
export function stickColors(look) {
  const stick = STICKS[look?.stick ?? 0];
  const tape = TAPES[look?.tape ?? 0];
  return { shaft: stick.color, shaftShade: stick.shade, tape: tape.color, tapeShade: tape.shade };
}

// The lower edge is darker, so that white tape shows on the ice
function drawBlade(colors, x, y, width, height) {
  fillBox(colors.tape, x, y, width, height - 1);
  fillBox(colors.tapeShade, x, y + height - 1, width, 1);
}

// Celebrating: short arms raised beside the helmet, the stick held crosswise in one glove
export function drawRaisedStick(kit, colors, px, top, isFlipped) {
  const side = isFlipped ? -1 : 1;
  const gloveY = top + 2;
  for (const arm of [-1, 1]) {
    drawLine(px + 8 * arm, top + 14, px + 9 * arm, gloveY + 3, COLORS.black);
    drawLine(px + 9 * arm, top + 14, px + 10 * arm, gloveY + 3, kit.jersey);
  }
  const shaftEnd = px + 3 * side;
  const bladeEnd = px + 29 * side;
  drawLine(shaftEnd, gloveY, bladeEnd, gloveY, colors.shaft);
  drawLine(shaftEnd, gloveY + 1, bladeEnd, gloveY + 1, colors.shaftShade);
  drawBlade(colors, side > 0 ? bladeEnd - 1 : bladeEnd - 4, gloveY - 1, 6, 3);
  for (const arm of [-1, 1]) {
    fillBox(COLORS.black, px + 10 * arm - 3, gloveY - 2, 6, 6);
    fillBox(kit.gloves, px + 10 * arm - 2, gloveY - 1, 4, 4);
  }
}

// The stick goes up behind the player, higher the longer the button is down
function drawWindup(windup, colors, handsX, handsY, side) {
  const bladeX = handsX - 10 * side;
  const bladeY = handsY - 13 - Math.min(7, windup * 8);
  drawLine(handsX, handsY, bladeX, bladeY, colors.shaft);
  drawLine(handsX + 1, handsY, bladeX + 1, bladeY, colors.shaft);
  drawBlade(colors, bladeX - 2, bladeY, 5, 2);
}

function drawStickOnIce(player, colors, bladeX, bladeY, handsX, handsY, side) {
  drawLine(handsX, handsY, bladeX, bladeY, colors.shaft);
  drawLine(handsX + 1, handsY, bladeX + 1, bladeY, colors.shaftShade);
  const x = Math.round(bladeX);
  const y = Math.round(bladeY);
  drawBlade(colors, side > 0 ? x : x - 5, y, 6, 2);
  if (player.isSwinging) {
    for (let streak = 1; streak < 5; streak++) {
      fillBox(COLORS.white, x - streak * 3 * side, y - streak * 2, 2, 1);
    }
  }
}

export function drawStick(player, colors, px, py) {
  const reach = player.isDeflecting ? 2 : 0; // stretched out to tip the puck
  const rinkX = player.x + player.stickX + player.facingX * reach;
  const rinkZ = player.z + player.stickZ + player.facingZ * reach;
  const bladeX = toScreenX(rinkX, rinkZ);
  const bladeY = toScreenY(rinkZ);
  const side = bladeX > px ? 1 : -1;
  const handsX = px + 9 * side;
  const handsY = py - 15;
  if (player.windup >= 0) {
    drawWindup(player.windup, colors, handsX, handsY, side);
  } else {
    drawStickOnIce(player, colors, bladeX, bladeY, handsX, handsY, side);
  }
}
