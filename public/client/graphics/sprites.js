// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Turns the text sprites into canvases: who plays as which character, in which colours and with
// which number.
import { TEAMS_OWN } from '../../look.js';
import { jerseyNumber } from '../hud.js';
import { ownLook } from '../own-player.js';
import { TEAMS } from '../teams.js';
import { CHARACTERS, GOALIE_PADDING } from './characters.js';
import { drawText, textWidth } from './pixels.js';
import { LEGS } from './sprite-data.js';

// Goalies are persons 4 (in the top net) and 5 (in the bottom net), after the four skaters
const TOP_GOALIE = 4;
const BOTTOM_GOALIE = 5;

// ---- Who plays as what ----

let gnus = true; // the teams without a character of their own play as gnus, or else as humans

export const areGnus = () => gnus;

export function setGnus(on) {
  gnus = on;
  clearSprites();
}

const teamCharacter = (team) => TEAMS[team].team.character ?? (gnus ? 'gnu' : 'human');

// look: what a customized player has chosen (see look.js), or null for the others
export function characterOf(team, look) {
  const hasChosen = look && look.character !== TEAMS_OWN;
  return CHARACTERS[hasChosen ? look.character : teamCharacter(team)];
}

// The colours of a sprite: what each letter of the text sprites means
function paletteFor(team, person, look = null) {
  const kit = TEAMS[team];
  const character = characterOf(team, look);
  const tone = look?.tone ?? character.usualTone(person);
  return {
    K: '#000', // outline
    T: '#fcfcfc', // teeth and the white of the eyes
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
    ...character.colors(character.tones[tone], person),
  };
}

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

// facing: 'front' or 'back'. legs: a key of LEGS. lean: -1, 0 or 1. look: see
// characterOf.
export function skaterSprite(options) {
  const { team, slot, facing, legs, lean, hasHelmet, isFlipped, look } = options;
  const usualNumber = facing === 'back' ? jerseyNumber(slot) : null;
  const number = facing === 'back' && look ? look.number : usualNumber;
  const lookKey = look && `${look.character} ${look.tone}`;
  const key = ['skater', team, slot, facing, legs, lean, hasHelmet, isFlipped, lookKey, number];
  return cached(key.join(), () => {
    const { sprites, putHelmet } = characterOf(team, look);
    const body = hasHelmet ? putHelmet(sprites[facing], facing, 0) : sprites[facing];
    const rows = [...leanRows(body, lean), ...LEGS[legs]];
    return paintSprite(rows, paletteFor(team, slot, look), { isFlipped, number });
  });
}

// The goalie of the top net faces the viewer, the other one is seen from behind
const goalieTeam = (net) => 1 - net;
export const goaliePalette = (net) =>
  paletteFor(goalieTeam(net), net === 0 ? TOP_GOALIE : BOTTOM_GOALIE);

export function goalieSprite(net, isButterfly) {
  return cached(['goalie', net, isButterfly].join(), () => {
    const facing = net === 0 ? 'front' : 'back';
    const { sprites, putHelmet } = characterOf(goalieTeam(net), null);
    const { goalieFront, goalieBack, butterflyFront, butterflyBack } = sprites;
    const standing = net === 0 ? goalieFront : goalieBack;
    const kneeling = net === 0 ? butterflyFront : butterflyBack;
    const rows = putHelmet(isButterfly ? kneeling : standing, facing, GOALIE_PADDING);
    return paintSprite(rows, goaliePalette(net));
  });
}

const STANDING = { legs: 'GLIDE', lean: 0, hasHelmet: true, isFlipped: false };

// The player on a card of the team select screen: the player's own character for the home team
export const previewSprite = (side) =>
  skaterSprite({
    ...STANDING,
    team: side,
    slot: side === 0 ? 0 : 3,
    facing: 'front',
    look: side === 0 ? ownLook : null,
  });

// The player's own character in the home team's gear
export const ownSprite = (facing) =>
  skaterSprite({ ...STANDING, team: 0, slot: 0, facing, look: ownLook });
