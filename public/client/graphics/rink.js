// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The rink: ice, boards, lines, nets and goal lamps.
import {
  GOALS,
  L as LENGTH,
  LAYOUT,
  MID,
  POST_L,
  POST_R,
  R as CORNER_RADIUS,
  W as WIDTH,
} from '../../sim.js';
import { VIEW_HEIGHT, ctx } from '../canvas.js';
import { COLORS } from '../colors.js';
import { seededRandom } from '../random.js';
import { toPixel, toRinkZ, toScreenX, toScreenY } from './camera.js';
import { drawLine, fillBox } from './pixels.js';

const END_HALF_WIDTH = MID - CORNER_RADIUS; // of the straight part of the end boards

// For every pixel row of the screen the first and last x of the ice, or null outside the ice
const iceRows = new Array(VIEW_HEIGHT).fill(null);

export function isOnIce(x, y) {
  const row = iceRows[y];
  return !!row && x >= row.left && x <= row.right;
}

// ---- Ice and boards ----

const BOARD_HEIGHT = 3.2; // rink units the end boards take up behind the goal line
const GLASS_HEIGHT = 7;

// How far the ice reaches from the middle at z; the corners are round
function iceHalfWidth(z) {
  let fromEnd = CORNER_RADIUS;
  if (z < CORNER_RADIUS) {
    fromEnd = z;
  } else if (z > LENGTH - CORNER_RADIUS) {
    fromEnd = LENGTH - z;
  }
  const inCorner = CORNER_RADIUS - fromEnd;
  const reach = Math.sqrt(Math.max(0, CORNER_RADIUS * CORNER_RADIUS - inCorner * inCorner));
  return MID - CORNER_RADIUS + reach;
}

function rowEdges(halfWidth, z) {
  return {
    left: Math.round(toScreenX(MID - halfWidth, z)),
    right: Math.round(toScreenX(MID + halfWidth, z)),
  };
}

function endBoardColor(distance) {
  if (distance < 1) {
    return COLORS.kickPlate;
  }
  return distance < 2.4 ? COLORS.board : COLORS.black;
}

// The boards behind the goals, and the glass above them: see-through, with a few light streaks
function drawEndRow(y, z, distance) {
  const isGlass = distance > BOARD_HEIGHT;
  if (isGlass && y % 3 !== 0) {
    return;
  }
  const { left, right } = rowEdges(END_HALF_WIDTH, z);
  ctx.globalAlpha = isGlass ? 0.28 : 1;
  fillBox(isGlass ? COLORS.glass : endBoardColor(distance), left, y, right - left + 1, 1);
  ctx.globalAlpha = 1;
}

function drawIceRow(y, { left, right }) {
  fillBox(COLORS.ice, left, y, right - left + 1, 1);
  fillBox(COLORS.kickPlate, left - 1, y, 1, 1);
  fillBox(COLORS.kickPlate, right + 1, y, 1, 1);
  fillBox(COLORS.board, left - 3, y, 2, 1);
  fillBox(COLORS.board, right + 2, y, 2, 1);
  fillBox(COLORS.black, left - 4, y, 1, 1);
  fillBox(COLORS.black, right + 4, y, 1, 1);
  if (y % 3) {
    fillBox(COLORS.glass, left - 6, y, 2, 1);
    fillBox(COLORS.glass, right + 5, y, 2, 1);
  }
}

function drawIceAndBoards() {
  for (let y = 0; y < VIEW_HEIGHT; y++) {
    const z = toRinkZ(y);
    const beyondEnd = Math.max(-z, z - LENGTH); // negative on the ice
    if (beyondEnd <= 0) {
      iceRows[y] = rowEdges(iceHalfWidth(z), z);
      drawIceRow(y, iceRows[y]);
      continue;
    }
    iceRows[y] = null;
    if (beyondEnd <= GLASS_HEIGHT) {
      drawEndRow(y, z, beyondEnd);
    }
  }
}

// ---- Scratches ----

const SCRATCH_COUNT = 2600;
const SCRATCH_SEED = 1861796964; // any number will do; this one gives an even spread

function createScratches() {
  const random = seededRandom(SCRATCH_SEED);
  const created = Array.from({ length: SCRATCH_COUNT }, () => ({
    x: 4 + random() * (WIDTH - 8),
    z: random() * LENGTH,
    width: random() < 0.5 ? 2 : 1,
  }));
  return created.sort((a, b) => a.z - b.z);
}

const scratches = createScratches();

function drawScratches() {
  const lastZ = toRinkZ(VIEW_HEIGHT) + 2;
  const first = scratches.findIndex(({ z }) => z >= toRinkZ(0) - 2);
  if (first < 0) {
    return;
  }
  for (let i = first; i < scratches.length && scratches[i].z <= lastZ; i++) {
    const { x, z, width } = scratches[i];
    const [px, py] = toPixel(x, z);
    if (isOnIce(px, py)) {
      fillBox(COLORS.scratch, px, py, width, 1);
    }
  }
}

// ---- Lines, creases and circles ----

const CREASE_RADIUS = 12;
const CIRCLE_POINTS = 480; // enough for a line without gaps

function drawCrossLine(z, thickness, color) {
  const top = Math.round(toScreenY(z - thickness / 2));
  const bottom = Math.max(top, Math.round(toScreenY(z + thickness / 2)) - 1);
  for (let y = Math.max(0, top); y <= Math.min(VIEW_HEIGHT - 1, bottom); y++) {
    if (iceRows[y]) {
      const { left, right } = iceRows[y];
      fillBox(color, left, y, right - left + 1, 1);
    }
  }
}

function drawCrease(goal) {
  for (let y = 0; y < VIEW_HEIGHT; y++) {
    const z = toRinkZ(y);
    const distance = (z - goal.z) * goal.dir;
    if (!iceRows[y] || distance < 0 || distance > CREASE_RADIUS) {
      continue;
    }
    const halfWidth = Math.sqrt(CREASE_RADIUS * CREASE_RADIUS - distance * distance);
    const { left, right } = rowEdges(halfWidth, z);
    fillBox(COLORS.crease, left, y, right - left + 1, 1);
    fillBox(COLORS.red, left, y, 1, 1);
    fillBox(COLORS.red, right, y, 1, 1);
  }
}

function drawCircle(x, z, color) {
  const radius = LAYOUT.circleR;
  for (let i = 0; i < CIRCLE_POINTS; i++) {
    const angle = (i / CIRCLE_POINTS) * Math.PI * 2;
    const [px, py] = toPixel(x + radius * Math.cos(angle), z + radius * Math.sin(angle));
    if (isOnIce(px, py)) {
      fillBox(color, px, py, 1, 1);
    }
  }
}

function drawFaceoffDot(x, z, color) {
  const [px, py] = toPixel(x, z);
  if (isOnIce(px, py)) {
    fillBox(color, px, py, 2, 2);
  }
}

function drawMarkings() {
  for (const goal of GOALS) {
    drawCrossLine(goal.z, 1.2, COLORS.red);
  }
  for (const z of LAYOUT.blue) {
    drawCrossLine(z, 6, COLORS.blue);
  }
  drawCrossLine(LAYOUT.center, 2.5, COLORS.red);
  GOALS.forEach(drawCrease);
  for (const x of LAYOUT.circleX) {
    for (const z of LAYOUT.circleZ) {
      drawCircle(x, z, COLORS.red);
      drawFaceoffDot(x, z, COLORS.red);
    }
    for (const z of LAYOUT.neutralZ) {
      drawFaceoffDot(x, z, COLORS.red);
    }
  }
  drawCircle(MID, LAYOUT.center, COLORS.blue);
  drawFaceoffDot(MID, LAYOUT.center, COLORS.blue);
}

export function drawRink() {
  drawIceAndBoards();
  drawScratches();
  drawMarkings();
}

// ---- Goal lamps ----

const LAMP_FLASHES_PER_SECOND = 4;
const LAMP_TURN_SPEED = 7; // radians per second

function drawLampGlow(x, y, isBright, time) {
  const disc = (radius, alpha) => {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.fillStyle = '#ff1010';
  disc(isBright ? 30 : 22, isBright ? 0.22 : 0.1);
  disc(13, isBright ? 0.35 : 0.15);
  // Two rotating beams
  ctx.globalAlpha = 0.18;
  for (const side of [0, Math.PI]) {
    const angle = time * LAMP_TURN_SPEED + side;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, 48, angle - 0.18, angle + 0.18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function lampColor(isLit, isBright) {
  if (isBright) {
    return '#ff2a1a';
  }
  return isLit ? '#b80c00' : '#5c0c08';
}

// Red lamps on the glass behind the nets; one flashes while a goal is being celebrated
export function drawLamps(view, time) {
  GOALS.forEach((goal, index) => {
    const isTop = goal.dir > 0;
    const [x, glassY] = toPixel(MID, isTop ? -6 : LENGTH + 6);
    const y = glassY - (isTop ? 8 : 12);
    if (y < -20 || y > VIEW_HEIGHT + 20) {
      return;
    }
    const isLit = view.ph === 'goal' && view.cel === index;
    const isBright = isLit && Math.floor(time * LAMP_FLASHES_PER_SECOND) % 2 === 0;
    if (isLit) {
      drawLampGlow(x, y, isBright, time);
    }
    fillBox(COLORS.black, x - 5, y - 4, 11, 9);
    fillBox('#3c3c44', x - 4, y + 2, 9, 2);
    fillBox(lampColor(isLit, isBright), x - 4, y - 3, 9, 5);
    fillBox(isBright ? '#ffd8c8' : '#8c2c24', x - 2, y - 2, 2, 1);
  });
}

// ---- Nets ----

const FRONT_HEIGHT = 15; // pixels
const BACK_HEIGHT = 11;

function createMesh() {
  const tile = document.createElement('canvas');
  tile.width = 2;
  tile.height = 2;
  const target = tile.getContext('2d');
  fillBox(COLORS.white, 0, 0, 2, 2, target);
  fillBox(COLORS.steel, 0, 0, 1, 1, target);
  fillBox(COLORS.steel, 1, 1, 1, 1, target);
  return ctx.createPattern(tile, 'repeat');
}

const mesh = createMesh();

function fillMesh(corners) {
  ctx.fillStyle = mesh;
  ctx.beginPath();
  corners.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function drawPipe([fromX, fromY], [toX, toY]) {
  drawLine(fromX, fromY, toX, toY, COLORS.red);
  drawLine(fromX + 1, fromY, toX + 1, toY, COLORS.red);
}

export function drawNet(goal) {
  const corner = (x, z, height) => [toScreenX(x, z), toScreenY(z) - height];
  const cornersAt = (x) => ({
    frontFoot: corner(x, goal.z, 0),
    frontTop: corner(x, goal.z, FRONT_HEIGHT),
    backFoot: corner(x, goal.back, 0),
    backTop: corner(x, goal.back, BACK_HEIGHT),
  });
  const left = cornersAt(POST_L);
  const right = cornersAt(POST_R);
  fillMesh([
    left.backFoot,
    left.backTop,
    left.frontTop,
    right.frontTop,
    right.backTop,
    right.backFoot,
  ]);
  for (const side of [left, right]) {
    drawPipe(side.frontFoot, side.frontTop);
    drawPipe(side.frontTop, side.backTop);
    drawPipe(side.frontFoot, side.backFoot);
  }
  drawPipe(left.frontTop, right.frontTop);
  drawPipe(left.backTop, right.backTop);
  drawPipe(left.backFoot, right.backFoot);
}
