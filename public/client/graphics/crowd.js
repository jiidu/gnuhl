// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The crowd: pre-drawn tiles that scroll with the camera. Fans are about half a player's size,
// seated in rows with aisles; four frames (two idle, two cheering) are swapped to animate them
// cheaply.
import { VIEW_WIDTH, ctx } from '../canvas.js';
import { mix } from '../colors.js';
import { seededRandom } from '../random.js';
import { game } from '../state.js';
import { VERTICAL_ZOOM, cameraOffset } from './camera.js';
import { fillBox } from './pixels.js';

const TILE_HEIGHT = 280;
const ROW_HEIGHT = 14;
const ROWS = TILE_HEIGHT / ROW_HEIGHT;
const SEAT_WIDTH = 10;
const SEED = 11;
const PARALLAX = 2.2; // how fast the stands pan sideways with the camera

// [left edge, width]
const AISLES = [
  [0, 4],
  [VIEW_WIDTH - 4, 4],
  [156, 10],
];

const SKIN = ['#fcd8b0', '#f0bc8c', '#d8a070', '#b07848', '#7c5030'];
const HAIR = ['#2c1c10', '#5c3418', '#8c5c24', '#d8b060', '#a0a0a8', '#181818', '#c84818'];
const CASUAL_SHIRTS = ['#5c6470', '#28303c', '#3c5c8c', '#8c2c2c', '#2c6c3c', '#c8c8c8', '#6c4c8c'];
const OUTLINE = '#08080c';

const frames = [0, 1, 2, 3].map(() => {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW_WIDTH;
  canvas.height = TILE_HEIGHT;
  return canvas;
});

// ---- Who is in the stands ----

const isInAisle = (x) => x < 4 || x > VIEW_WIDTH - 5 || (x > 155 && x < 166);

function pickShirt(random, home, away) {
  const kind = random();
  if (kind < 0.5) {
    return { color: home.main, stripe: home.stripes };
  }
  if (kind < 0.62) {
    return { color: '#f0f0f0', stripe: home.main };
  }
  if (kind < 0.72) {
    return { color: away.main, stripe: away.stripes };
  }
  return { color: CASUAL_SHIRTS[Math.floor(random() * CASUAL_SHIRTS.length)], stripe: null };
}

function pickCap(random, home) {
  if (random() >= 0.22) {
    return null;
  }
  return random() < 0.6 ? home.main : '#202020';
}

function createFan(random, row, seatX, home, away) {
  return {
    row,
    shirt: pickShirt(random, home, away),
    x: seatX + Math.round(random() * 2 - 1),
    isEmptySeat: random() < 0.1,
    skin: SKIN[Math.floor(random() * SKIN.length)],
    hair: HAIR[Math.floor(random() * HAIR.length)],
    cap: pickCap(random, home),
    isBald: random() < 0.1,
    calmness: random(), // the calmest ones stay seated when the others cheer
    hasScarf: random() < 0.18,
    restlessness: random(), // who moves a little when nothing happens
  };
}

function fillStands(home, away) {
  const random = seededRandom(SEED);
  const fans = [];
  for (let row = 0; row < ROWS; row++) {
    const firstSeat = 9 + (row % 2) * (SEAT_WIDTH / 2);
    for (let x = firstSeat; x < VIEW_WIDTH - 6; x += SEAT_WIDTH) {
      if (!isInAisle(x - SEAT_WIDTH / 2) && !isInAisle(x + SEAT_WIDTH / 2)) {
        fans.push(createFan(random, row, x, home, away));
      }
    }
  }
  return fans;
}

// ---- Drawing them ----
// `box(color, x, y, width, height)` draws into the frame that is being painted.

function paintStands(box, seatShade) {
  for (let row = 0; row < ROWS; row++) {
    const y = row * ROW_HEIGHT;
    box(row % 2 ? '#1a1a24' : '#20202c', 0, y, VIEW_WIDTH, ROW_HEIGHT);
    box(seatShade, 0, y + 11, VIEW_WIDTH, 3);
    box('#0c0c12', 0, y + 13, VIEW_WIDTH, 1);
  }
  // Aisles with steps and, in the wide one, a handrail
  for (const [x, width] of AISLES) {
    box('#4c4c58', x, 0, width, TILE_HEIGHT);
    for (let y = 0; y < TILE_HEIGHT; y += 7) {
      box('#34343e', x, y, width, 1);
    }
    if (width > 6) {
      box('#a0a0ac', x + width / 2, 0, 1, TILE_HEIGHT);
    }
  }
}

function paintHead(box, fan, x, y, lean) {
  box(fan.skin, x, y + 1, 5, 5);
  box('#101010', x + 1, y + 3, 1, 1);
  box('#101010', x + 3, y + 3, 1, 1);
  if (fan.cap) {
    box(fan.cap, x, y + 1, 5, 2);
    box(fan.cap, x + (lean ? 4 : -1), y + 2, 2, 1);
  } else if (!fan.isBald) {
    box(fan.hair, x, y + 1, 5, 1);
    box(fan.hair, x, y + 2, 1, 1);
    box(fan.hair, x + 4, y + 2, 1, 1);
  }
}

// A scarf held up over the head, in the home colours
function paintScarf(box, home, x, y) {
  box(OUTLINE, x - 7, y - 1, 15, 4);
  box(home.main, x - 6, y, 13, 2);
  for (let stripe = -6; stripe < 7; stripe += 3) {
    box(home.stripes, x + stripe, y, 1, 2);
  }
}

// Both arms up, one higher than the other; they change places between the two cheering frames
function paintRaisedArms(box, fan, y, leftUp, rightUp) {
  box(fan.shirt.color, fan.x - 5, y + 5 - leftUp, 2, leftUp + 2);
  box(fan.shirt.color, fan.x + 4, y + 5 - rightUp, 2, rightUp + 2);
  box(fan.skin, fan.x - 5, y - leftUp + 3, 2, 2);
  box(fan.skin, fan.x + 4, y - rightUp + 3, 2, 2);
}

function paintFan(box, fan, frame, home) {
  const isFirstCheer = frame === 2;
  const isCheering = frame >= 2;
  const isStanding = isCheering && fan.calmness < 0.7;
  let rise = 0;
  if (isStanding) {
    rise = isFirstCheer ? 3 : 2;
  } else if (frame === 1 && fan.restlessness < 0.25) {
    rise = 1;
  }
  const lean = frame === 1 && fan.restlessness > 0.85 ? 1 : 0;
  const { x, shirt } = fan;
  const y = fan.row * ROW_HEIGHT - rise;
  const headX = x - 2 + lean;
  const bodyHeight = 6 + rise;

  box(OUTLINE, x - 5, y + 5, 11, bodyHeight + 1);
  box(OUTLINE, headX - 1, y, 7, 7);
  box(shirt.color, x - 4, y + 6, 9, bodyHeight);
  const sleeve = mix(shirt.color, '#000000', 0.3);
  box(sleeve, x - 4, y + 6, 1, bodyHeight);
  box(sleeve, x + 4, y + 6, 1, bodyHeight);
  if (shirt.stripe) {
    box(shirt.stripe, x - 4, y + 9, 9, 1);
  }
  paintHead(box, fan, headX, y, lean);

  if (isStanding && fan.hasScarf) {
    paintScarf(box, home, x, y - (isFirstCheer ? 3 : 4));
  } else if (isStanding) {
    paintRaisedArms(box, fan, y, isFirstCheer ? 5 : 3, isFirstCheer ? 3 : 5);
  } else if (isCheering && fan.calmness < 0.85) {
    box(fan.skin, x - 1 + (isFirstCheer ? 0 : 1), y + 7, 2, 2); // clapping in front of the chest
  }
}

export function buildCrowd(home, away) {
  const fans = fillStands(home, away);
  const seat = mix(home.main, '#202030', 0.55);
  const seatShade = mix(seat, '#000000', 0.45);
  frames.forEach((canvas, frame) => {
    const target = canvas.getContext('2d');
    const box = (...shape) => fillBox(...shape, target);
    paintStands(box, seatShade);
    for (const fan of fans) {
      if (fan.isEmptySeat) {
        const y = fan.row * ROW_HEIGHT;
        box(seat, fan.x - 4, y + 6, 8, 5);
        box(seatShade, fan.x - 4, y + 10, 8, 1);
      } else {
        paintFan(box, fan, frame, home);
      }
    }
  });
}

// ---- Mood ----

// Seconds left of each mood; without either the crowd is idle
const mood = { cheer: 0, ooh: 0 };

export function exciteCrowd(change) {
  Object.assign(mood, change);
}

function currentFrame() {
  if (mood.cheer > 0) {
    return frames[2 + (Math.floor(game.time * 5) % 2)];
  }
  if (mood.ooh > 0) {
    return frames[2]; // half of them stand up
  }
  return frames[Math.floor(game.time * 1.3) % 2];
}

export function drawCrowd(dt) {
  mood.cheer = Math.max(0, mood.cheer - dt);
  mood.ooh = Math.max(0, mood.ooh - dt);
  const tile = currentFrame();
  const camera = cameraOffset();
  const scrolled = (camera.z * VERTICAL_ZOOM) % TILE_HEIGHT;
  const offsetY = (scrolled + TILE_HEIGHT) % TILE_HEIGHT; // never negative
  const offsetX = Math.round((camera.x * PARALLAX) % VIEW_WIDTH);
  for (const x of [-VIEW_WIDTH, 0, VIEW_WIDTH]) {
    ctx.drawImage(tile, x - offsetX, -offsetY);
    ctx.drawImage(tile, x - offsetX, TILE_HEIGHT - offsetY);
  }
}
