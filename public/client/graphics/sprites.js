// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Turns the text sprites into canvases: palettes, helmets, the gnu and human looks, jersey numbers.
import { jerseyNumber } from '../hud.js';
import { TEAMS } from '../teams.js';
import { drawText, textWidth } from './pixels.js';
import {
  BACK,
  FRONT,
  GNU_HEAD_B,
  GNU_HEAD_F,
  G_BACK,
  G_BUTTER_B,
  G_BUTTER_F,
  G_FRONT,
  LEGS,
} from './sprite-data.js';

// ---- The people, by slot (0..3) and goalie (4 in the top net, 5 in the bottom net) ----

const TOP_GOALIE = 4;
const BOTTOM_GOALIE = 5;

// [hair, shade]. Slot 2 is bald.
const HAIR = [
  ['#8c4c14', '#5c2c04'],
  ['#f8d878', '#c8a038'],
  ['#fcc898', '#d89860'],
  ['#d84c1c', '#982c04'],
  ['#202020', '#000000'],
  ['#c88c3c', '#8c5c14'],
];
const MOUSTACHES = ['#5c2c04', '#fcc898', '#303030', '#982c04', '#202020', '#8c5c14'];
// [fur, shade, muzzle, beard]
const FUR = [
  ['#8c8078', '#6c6058', '#3c3434', '#202020'],
  ['#a87448', '#80522c', '#3c2818', '#2c1c10'],
  ['#4c4448', '#343034', '#1c1818', '#e8e8e8'],
  ['#d8a850', '#b08030', '#5c3c18', '#f8e0a0'],
  ['#e0d4bc', '#c0b090', '#6c5c48', '#8c7c6c'],
  ['#b85c34', '#8c3c1c', '#3c1c10', '#202020'],
];

// The colours of a sprite: what each letter of the text sprites means
function paletteFor(team, person) {
  const kit = TEAMS[team];
  const [hair, hairShade] = HAIR[person];
  const [fur, furShade, muzzle, beard] = FUR[person];
  return {
    K: '#000', // outline
    R: hair,
    r: hairShade,
    M: gnus ? beard : MOUSTACHES[person],
    T: '#fcfcfc', // teeth
    F: '#fcc898', // skin
    f: '#d89860', // skin in shade
    V: '#a4e4fc', // visor
    J: kit.jersey,
    j: kit.jerseyShade,
    h: kit.jerseyLight,
    W: kit.stripe,
    N: kit.stripe, // number
    O: kit.stripe, // logo
    G: kit.gloves,
    H: kit.gloves,
    g: '#fcfcfc', // glove trim
    D: kit.pants,
    d: kit.stripe, // stripe of the pants
    S: kit.socks,
    B: '#404048', // boots
    b: '#d8dce4', // blades
    P: kit.pads,
    L: '#fce0a8', // blocker
    Q: kit.helmet,
    q: kit.helmetShine,
    Y: kit.helmetStripe,
    U: fur,
    u: furShade,
    Z: muzzle,
    X: '#e8dcc0', // horns
    x: '#a89870', // horns in shade
  };
}

// ---- Looks: humans and gnus ----
// Gnus have the same body with a gnu's head: horns, a long dark face and a beard instead of the
// moustache. The eyes and the teeth sit where a human's are, so the black eye and missing teeth
// work the same.

const HEAD_ROWS = 13; // the first rows of every player sprite are the head
const HEAD_MIDDLE = 12;
const GOALIE_PADDING = 3; // the goalie sprites are this much wider on both sides
const BEARD = ['KMMMMMMK', 'KMMMMK', 'KMMK']; // over the chest, row by row

const overlay = (row, text, at) => row.slice(0, at) + text + row.slice(at + text.length);

function giveGnuHead(rows, head, { hasBeard = false, padding = 0 }) {
  const pad = '.'.repeat(padding);
  const body = rows.slice(HEAD_ROWS).map((row, i) => {
    const maned = row.replace(/R/g, 'M'); // the mullet at the back becomes the mane
    const beard = hasBeard && BEARD[i];
    return beard ? overlay(maned, beard, padding + HEAD_MIDDLE - beard.length / 2) : maned;
  });
  return [...head.map((row) => pad + row + pad), ...body];
}

const HUMAN_LOOK = {
  front: FRONT,
  back: BACK,
  goalieFront: G_FRONT,
  goalieBack: G_BACK,
  butterflyFront: G_BUTTER_F,
  butterflyBack: G_BUTTER_B,
};
const goalieFrontHead = { hasBeard: true, padding: GOALIE_PADDING };
const goalieBackHead = { padding: GOALIE_PADDING };
const GNU_LOOK = {
  front: giveGnuHead(FRONT, GNU_HEAD_F, { hasBeard: true }),
  back: giveGnuHead(BACK, GNU_HEAD_B, {}),
  goalieFront: giveGnuHead(G_FRONT, GNU_HEAD_F, goalieFrontHead),
  goalieBack: giveGnuHead(G_BACK, GNU_HEAD_B, goalieBackHead),
  butterflyFront: giveGnuHead(G_BUTTER_F, GNU_HEAD_F, goalieFrontHead),
  butterflyBack: giveGnuHead(G_BUTTER_B, GNU_HEAD_B, goalieBackHead),
};

let gnus = true;

export const areGnus = () => gnus;

export function setGnus(on) {
  gnus = on;
  clearSprites();
}

const look = () => (gnus ? GNU_LOOK : HUMAN_LOOK);

// ---- Helmets ----

const HUMAN_HELMET_ROWS = { front: 6, back: 8 };

// The top of the hair becomes the helmet; the mullet still shows below it at the back. A stripe on
// the shell keeps it from looking like hair.
function putHumanHelmet(rows, facing, padding) {
  const middle = HEAD_MIDDLE - 1 + padding;
  return rows.map((row, i) => {
    if (i >= HUMAN_HELMET_ROWS[facing]) {
      return row;
    }
    let helmet = row.replace(/R/g, 'Q').replace(/r/g, 'q');
    if (i >= 1 && i <= 3) {
      for (const column of [middle, middle + 1]) {
        if ('Qq'.includes(helmet[column])) {
          helmet = overlay(helmet, 'Y', column);
        }
      }
    }
    return helmet;
  });
}

// The helmet covers the top of the head; the horns come out through it
function putGnuHelmet(rows, padding) {
  const left = 7 + padding;
  const right = 17 + padding;
  return rows.map((row, i) => {
    if (i < 2 || i > 5) {
      return row;
    }
    const shell = row.slice(left, right).replace(/[UuM]/g, 'Q');
    const helmet = overlay(row, shell, left);
    return i <= 4 ? overlay(helmet, 'YY', HEAD_MIDDLE - 1 + padding) : helmet;
  });
}

const putHelmet = (rows, facing, padding = 0) =>
  gnus ? putGnuHelmet(rows, padding) : putHumanHelmet(rows, facing, padding);

// The upper body leans one pixel into a turn
function leanRows(rows, lean) {
  if (lean === 0) {
    return rows;
  }
  return rows.map((row) => (lean > 0 ? '.' + row.slice(0, -1) : row.slice(1) + '.'));
}

// ---- Painting ----

const JERSEY_NUMBER_ROW = 15;

const spriteCache = new Map();

export function clearSprites() {
  spriteCache.clear();
}

function cached(key, paint) {
  if (!spriteCache.has(key)) {
    spriteCache.set(key, paint());
  }
  return spriteCache.get(key);
}

function paintSprite(rows, palette, { isFlipped = false, number = null } = {}) {
  const sprite = document.createElement('canvas');
  sprite.width = Math.max(...rows.map((row) => row.length));
  sprite.height = rows.length;
  const target = sprite.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((letter, x) => {
      if (letter !== '.') {
        target.fillStyle = palette[letter];
        target.fillRect(isFlipped ? sprite.width - 1 - x : x, y, 1, 1);
      }
    });
  });
  if (number !== null) {
    // Drawn on top, so that a flipped sprite does not have a mirrored number
    const text = String(number);
    const left = Math.floor(sprite.width / 2) - Math.floor(textWidth(text, 2) / 2);
    drawText(text, left, JERSEY_NUMBER_ROW, palette.N, { target, stretch: 2 });
  }
  return sprite;
}

// facing: 'front' or 'back'. legs: a key of LEGS. lean: -1, 0 or 1.
export function skaterSprite({ team, slot, facing, legs, lean, hasHelmet, isFlipped }) {
  const key = ['skater', team, slot, facing, legs, lean, hasHelmet, isFlipped].join();
  return cached(key, () => {
    const body = hasHelmet ? putHelmet(look()[facing], facing) : look()[facing];
    const rows = [...leanRows(body, lean), ...LEGS[legs]];
    const number = facing === 'back' ? jerseyNumber(slot) : null;
    return paintSprite(rows, paletteFor(team, slot), { isFlipped, number });
  });
}

// The goalie of the top net faces the viewer, the other one is seen from behind
const goalieTeam = (net) => 1 - net;
export const goaliePalette = (net) =>
  paletteFor(goalieTeam(net), net === 0 ? TOP_GOALIE : BOTTOM_GOALIE);

export function goalieSprite(net, isButterfly) {
  return cached(['goalie', net, isButterfly].join(), () => {
    const facing = net === 0 ? 'front' : 'back';
    const { goalieFront, goalieBack, butterflyFront, butterflyBack } = look();
    const standing = net === 0 ? goalieFront : goalieBack;
    const kneeling = net === 0 ? butterflyFront : butterflyBack;
    const rows = putHelmet(isButterfly ? kneeling : standing, facing, GOALIE_PADDING);
    return paintSprite(rows, goaliePalette(net));
  });
}

// The player on a card of the team select screen
export const previewSprite = (side) =>
  skaterSprite({
    team: side,
    slot: side === 0 ? 0 : 3,
    facing: 'front',
    legs: 'GLIDE',
    lean: 0,
    hasHelmet: true,
    isFlipped: false,
  });
