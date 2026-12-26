// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Draws the skaters: the body, the marks of a hard game and what is above the head.
import { CALL_SHOT, PLAYER } from '../../sim.js';
import { ctx } from '../canvas.js';
import { COLORS } from '../colors.js';
import { game } from '../state.js';
import { TEAMS, teamOf } from '../teams.js';
import { toPixel } from './camera.js';
import { faces } from './effects.js';
import { drawMeter, drawNameTag, drawOwnMarker, drawShootBubble } from './markers.js';
import { fillBox } from './pixels.js';
import { addSkateEffects, legsFor, trackSkater } from './skating.js';
import { characterOf, skaterSprite } from './sprites.js';
import { drawRaisedStick, drawStick, stickColors } from './stick.js';

const SPRITE_WIDTH = 24;
const HALF_WIDTH = SPRITE_WIDTH / 2;

const isOwn = (slot) => slot === game.mySlot;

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
  wantsShot: data[PLAYER.CALL] === CALL_SHOT,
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
    isOwn: isOwn(slot),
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

// ---- The face ----

// Columns of the sprite, in the order the teeth go
const TOOTH_COLUMNS = [11, 13, 9, 12, 14, 10];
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
  const { toothRow } = characterOf(teamOf(slot), isOwn(slot));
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

// From the head upwards: the button's meter, the own marker, the call for a shot and the name
function drawAboveHead(player, slot, name, px, top) {
  if (player.windup >= 0) {
    drawMeter(player.windup, px, top - 6);
  }
  let y = top - 7;
  if (slot === game.mySlot) {
    drawOwnMarker(px, y);
    y -= 8;
  }
  if (player.wantsShot) {
    drawShootBubble(px, y);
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
    isOwn: isOwn(slot),
  });
  const left = px - HALF_WIDTH;
  const top = py - sprite.height + 1;
  const drawTheStick = () => {
    if (isCelebrating) {
      drawRaisedStick(TEAMS[team], stickColors(isOwn(slot)), px, top, isFlipped);
    } else {
      drawStick(player, stickColors(isOwn(slot)), px, py);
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
