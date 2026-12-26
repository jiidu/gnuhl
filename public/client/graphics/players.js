// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Draws the skaters: the body, the stick, the marks of a hard game and what is above the head.
import { PLAYER } from '../../sim.js';
import { ctx } from '../canvas.js';
import { COLORS } from '../colors.js';
import { game } from '../state.js';
import { TEAMS, teamOf } from '../teams.js';
import { toPixel, toScreenX, toScreenY } from './camera.js';
import { faces } from './effects.js';
import { drawCallBubble, drawMeter, drawNameTag, drawOwnMarker } from './markers.js';
import { drawLine, fillBox } from './pixels.js';
import { addSkateEffects, legsFor, trackSkater } from './skating.js';
import { areGnus, skaterSprite } from './sprites.js';

const SPRITE_WIDTH = 24;
const HALF_WIDTH = SPRITE_WIDTH / 2;

// A snapshot carries a player as an array to keep the messages short; this gives the numbers names
const readPlayer = (data) => ({
  x: data[PLAYER.X],
  z: data[PLAYER.Z],
  facingX: data[PLAYER.FACING_X],
  facingZ: data[PLAYER.FACING_Z],
  isStunned: !!data[PLAYER.STUNNED],
  windup: data[PLAYER.WINDUP], // seconds the button has been down, -1 = it is up
  isDeflecting: !!data[PLAYER.DEFLECTING],
  speed: data[PLAYER.SPEED],
  isLunging: !!data[PLAYER.LUNGING],
  stickX: data[PLAYER.STICK_X],
  stickZ: data[PLAYER.STICK_Z],
  call: data[PLAYER.CALL],
  skate: data[PLAYER.SKATE],
  lean: data[PLAYER.LEAN],
  isSwinging: !!data[PLAYER.SWINGING],
  isDashing: !!data[PLAYER.DASHING],
  hasHelmet: !!data[PLAYER.HELMET],
});

// ---- Knocked down ----

// Flat on the ice, seeing stars
function drawFallen(player, slot, px, py) {
  const sprite = skaterSprite({
    team: teamOf(slot),
    slot,
    facing: 'front',
    legs: 'GLIDE',
    lean: 0,
    hasHelmet: player.hasHelmet,
    isFlipped: false,
  });
  ctx.save();
  ctx.translate(px, py - 6);
  ctx.rotate(((player.facingX < 0 ? -1 : 1) * Math.PI) / 2);
  ctx.drawImage(sprite, -HALF_WIDTH, -17);
  ctx.restore();
  for (let star = 0; star < 3; star++) {
    const angle = game.time * 5 + star * 2.1;
    const x = px + Math.round(Math.cos(angle) * 9);
    const y = py - 18 + Math.round(Math.sin(angle) * 3);
    fillBox(COLORS.yellow, x, y, 2, 2);
  }
  if (slot === game.mySlot) {
    drawOwnMarker(px, py - 28);
  }
}

// ---- The stick ----

// Celebrating: short arms raised beside the helmet, the stick held crosswise in one glove
function drawRaisedStick(kit, px, top, isFlipped) {
  const side = isFlipped ? -1 : 1;
  const gloveY = top + 2;
  for (const arm of [-1, 1]) {
    drawLine(px + 8 * arm, top + 14, px + 9 * arm, gloveY + 3, COLORS.black);
    drawLine(px + 9 * arm, top + 14, px + 10 * arm, gloveY + 3, kit.jersey);
  }
  const shaftEnd = px + 3 * side;
  const bladeEnd = px + 29 * side;
  drawLine(shaftEnd, gloveY, bladeEnd, gloveY, COLORS.stick);
  drawLine(shaftEnd, gloveY + 1, bladeEnd, gloveY + 1, COLORS.stickShade);
  fillBox(COLORS.black, side > 0 ? bladeEnd - 1 : bladeEnd - 4, gloveY - 1, 6, 3);
  for (const arm of [-1, 1]) {
    fillBox(COLORS.black, px + 10 * arm - 3, gloveY - 2, 6, 6);
    fillBox(kit.gloves, px + 10 * arm - 2, gloveY - 1, 4, 4);
  }
}

// The stick goes up behind the player, higher the longer the button is down
function drawWindup(windup, handsX, handsY, side) {
  const bladeX = handsX - 10 * side;
  const bladeY = handsY - 13 - Math.min(7, windup * 8);
  drawLine(handsX, handsY, bladeX, bladeY, COLORS.stick);
  drawLine(handsX + 1, handsY, bladeX + 1, bladeY, COLORS.stick);
  fillBox(COLORS.black, bladeX - 2, bladeY, 5, 2);
}

function drawStickOnIce(player, bladeX, bladeY, handsX, handsY, side) {
  drawLine(handsX, handsY, bladeX, bladeY, COLORS.stick);
  drawLine(handsX + 1, handsY, bladeX + 1, bladeY, COLORS.stickShade);
  const x = Math.round(bladeX);
  const y = Math.round(bladeY);
  const bladeColor = player.isDeflecting ? COLORS.yellow : COLORS.black;
  fillBox(bladeColor, side > 0 ? x : x - 5, y, 6, 2);
  if (player.isSwinging) {
    for (let streak = 1; streak < 5; streak++) {
      fillBox(COLORS.white, x - streak * 3 * side, y - streak * 2, 2, 1);
    }
  }
}

function drawStick(player, px, py) {
  const reach = player.isDeflecting ? 2 : 0; // stretched out to tip the puck
  const rinkX = player.x + player.stickX + player.facingX * reach;
  const rinkZ = player.z + player.stickZ + player.facingZ * reach;
  const bladeX = toScreenX(rinkX, rinkZ);
  const bladeY = toScreenY(rinkZ);
  const side = bladeX > px ? 1 : -1;
  const handsX = px + 9 * side;
  const handsY = py - 15;
  if (player.windup >= 0) {
    drawWindup(player.windup, handsX, handsY, side);
  } else {
    drawStickOnIce(player, bladeX, bladeY, handsX, handsY, side);
  }
}

// ---- The face ----

// Columns of the sprite, in the order the teeth go
const TOOTH_COLUMNS = [11, 13, 9, 12, 14, 10];
const TOOTH_ROW = { gnu: 12, human: 9 };
const BLACK_EYE_PIXELS = [
  [7, 6],
  [7, 7],
  [8, 7],
  [9, 7],
];

function drawFaceDamage(slot, left, top, isFlipped) {
  const { missingTeeth, hasBlackEye } = faces[slot];
  const dot = (color, column, row) => {
    const x = left + (isFlipped ? SPRITE_WIDTH - 1 - column : column);
    fillBox(color, x, top + row, 1, 1);
  };
  const toothRow = areGnus() ? TOOTH_ROW.gnu : TOOTH_ROW.human;
  for (const column of TOOTH_COLUMNS.slice(0, missingTeeth)) {
    dot(COLORS.black, column, toothRow);
  }
  if (hasBlackEye) {
    BLACK_EYE_PIXELS.forEach(([column, row]) => dot('#6c3c8c', column, row));
  }
}

// ---- Streaks behind a fast player ----

function drawStreaks(player, px, py, top) {
  if (player.isDashing && player.speed > 40) {
    const x = px - Math.round(player.facingX * 14) - 6;
    for (let i = 0; i < 2; i++) {
      fillBox('#c4d4e8', x + i * 8, py - 2 - i * 3, 5, 1);
    }
  }
  if (player.isLunging) {
    const x = px - Math.round(player.facingX * 16) - 4;
    for (let i = 0; i < 3; i++) {
      fillBox(COLORS.steel, x + i * 4, top + 10 + i * 6, 6, 1);
    }
  }
}

// ---- Everything ----

// From the head upwards: the button's meter, the own marker, a call and the name
function drawAboveHead(player, slot, name, px, top) {
  if (player.windup >= 0) {
    drawMeter(player.windup, px, top - 6);
  }
  let y = top - 7;
  if (slot === game.mySlot) {
    drawOwnMarker(px, y);
    y -= 8;
  }
  if (player.call) {
    drawCallBubble(player.call, px, y);
    y -= 11;
  }
  if (name) {
    drawNameTag(name, px, y);
  }
}

function drawStanding(player, slot, legs, { px, py, isCelebrating }) {
  const team = teamOf(slot);
  const isSeenFromBehind = player.facingZ < 0.15;
  const isFlipped = player.facingX < -0.2;
  const sprite = skaterSprite({
    team,
    slot,
    facing: isSeenFromBehind ? 'back' : 'front',
    legs,
    lean: player.lean,
    hasHelmet: player.hasHelmet,
    isFlipped,
  });
  const left = px - HALF_WIDTH;
  const top = py - sprite.height + 1;
  const drawTheStick = () => {
    if (isCelebrating) {
      drawRaisedStick(TEAMS[team], px, top, isFlipped);
    } else {
      drawStick(player, px, py);
    }
  };
  if (isSeenFromBehind) {
    drawTheStick(); // the body is in front of it
    ctx.drawImage(sprite, left, top);
  } else {
    ctx.drawImage(sprite, left, top);
    drawFaceDamage(slot, left, top, isFlipped);
    drawTheStick();
  }
  return top;
}

export function drawPlayer(view, slot, dt, isReplay) {
  const player = readPlayer(view.p[slot]);
  const [px, py] = toPixel(player.x, player.z);
  if (!isReplay) {
    trackSkater(slot, player, dt);
  }
  if (player.isStunned) {
    drawFallen(player, slot, px, py);
    return;
  }
  const legs = legsFor(player, slot);
  if (!isReplay) {
    addSkateEffects(slot, legs, player.facingX, px, py);
  }
  const isCelebrating = view.cel === teamOf(slot);
  const top = drawStanding(player, slot, legs, { px, py, isCelebrating });
  drawStreaks(player, px, py, top);
  drawAboveHead(player, slot, view.n[slot], px, top);
}
