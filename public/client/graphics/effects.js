// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Things that flash, fly or stay on the ice: sparks, snow, blood, teeth and loose helmets.
import { COLORS } from '../colors.js';
import { TEAMS } from '../teams.js';
import { toPixel } from './camera.js';
import { fillBox } from './pixels.js';
import { isOnIce } from './rink.js';

// A random number around zero, at most range / 2 away from it
export const spread = (range) => (Math.random() - 0.5) * range;

// Moves every item on with update(item), and drops the ones for which it returns false
function updateEach(items, update) {
  for (let i = items.length - 1; i >= 0; i--) {
    if (!update(items[i])) {
      items.splice(i, 1);
    }
  }
}

// ---- What big hits leave on the ice, and on the players ----

const MAX_DECALS = 400;
const DEFAULT_POWER = 0.6; // of a hit, when the event does not tell it

export const decals = []; // { kind: 'blood', 'tooth' or 'helmet', x, z, ... }

const unhurt = () => ({ missingTeeth: 0, hasBlackEye: false });

export const faces = [0, 1, 2, 3].map(unhurt); // by slot

const addDrops = (x, z, width, color, height = 1) =>
  decals.push({ kind: 'blood', x, z, width, height, color });

function knockOutTeeth(x, z, slot, power) {
  const first = Math.random() < 0.3 + 0.5 * power ? 1 : 0;
  const second = Math.random() < 0.25 * power ? 1 : 0;
  const teeth = first + second;
  for (let i = 0; i < teeth; i++) {
    decals.push({ kind: 'tooth', x: x + spread(14), z: z + spread(8) });
  }
  faces[slot].missingTeeth += teeth;
}

// power: 0..1, how hard the hit was
export function addBlood(x, z, slot, power = DEFAULT_POWER) {
  const drops = 10 + Math.round(power * 14);
  for (let i = 0; i < drops; i++) {
    const dropX = x + spread(12);
    const dropZ = z + spread(8);
    const width = 2 + Math.floor(Math.random() * 3);
    addDrops(dropX, dropZ, width, Math.random() < 0.5 ? COLORS.darkBlood : COLORS.red);
  }
  for (let i = 0; i < 3; i++) {
    addDrops(x + spread(4), z + i * 0.9, 5, COLORS.darkBlood);
  }
  knockOutTeeth(x, z, slot, power);
  faces[slot].hasBlackEye = true;
  addDrops(x, z + 2, 7, COLORS.darkBlood, 2);
  while (decals.length > MAX_DECALS) {
    decals.shift();
  }
}

// A new game starts with clean ice and whole faces
export function clearIce() {
  decals.length = 0;
  flyingHelmets.length = 0;
  faces.forEach((face) => Object.assign(face, unhurt()));
}

const DECAL_PAINTERS = {
  blood(x, y, { width, height, color }) {
    fillBox(color, x, y, width, height);
  },
  tooth(x, y) {
    fillBox(COLORS.black, x - 1, y - 1, 5, 4);
    fillBox('#fcf4dc', x, y, 3, 2);
    fillBox(COLORS.darkBlood, x + 2, y + 1, 1, 1);
  },
  helmet(x, y, { team }) {
    fillBox(COLORS.black, x - 4, y - 3, 9, 5);
    fillBox(TEAMS[team].helmet, x - 3, y - 2, 7, 3);
    fillBox(TEAMS[team].helmetStripe, x, y - 2, 1, 3);
    fillBox(COLORS.black, x - 2, y + 1, 5, 1);
  },
};

export function drawDecals() {
  for (const decal of decals) {
    const [x, y] = toPixel(decal.x, decal.z);
    if (isOnIce(x, y)) {
      DECAL_PAINTERS[decal.kind](x, y, decal);
    }
  }
}

// ---- Helmets that fly off in the direction of the hit, spin and land on the ice ----

const GRAVITY = 220;
const SPIN_SPEED = 14; // radians per second

const flyingHelmets = [];

export function addHelmet(x, z, direction, team) {
  flyingHelmets.push({
    x,
    z,
    speedX: (direction.x || 0) * 45 + spread(30),
    speedZ: (direction.z || 0) * 45 + spread(30),
    height: 26,
    speedUp: 60 + Math.random() * 30,
    team,
    spin: Math.random() * 6,
  });
}

// The players get their helmets back at every faceoff
export function removeLooseHelmets() {
  flyingHelmets.length = 0;
  updateEach(decals, ({ kind }) => kind !== 'helmet');
}

export function moveHelmets(dt) {
  updateEach(flyingHelmets, (helmet) => {
    helmet.x += helmet.speedX * dt;
    helmet.z += helmet.speedZ * dt;
    helmet.height += helmet.speedUp * dt;
    helmet.speedUp -= GRAVITY * dt;
    helmet.spin += dt * SPIN_SPEED;
    if (helmet.height > 0) {
      return true;
    }
    decals.push({ kind: 'helmet', x: helmet.x, z: helmet.z, team: helmet.team });
    return false;
  });
}

export function drawFlyingHelmets() {
  for (const { x, z, height, spin, team } of flyingHelmets.toReversed()) {
    const [px, shadowY] = toPixel(x, z);
    const [, py] = toPixel(x, z, height);
    const isUpright = Math.cos(spin) > 0;
    const kit = TEAMS[team];
    fillBox(COLORS.shadow, px - 3, shadowY, 7, 1);
    fillBox(COLORS.black, px - 5, py - 3, 11, 7);
    fillBox(kit.helmet, px - 4, py - 2, 9, 5);
    fillBox(kit.helmetStripe, px, py - 2, 1, 5);
    fillBox(kit.helmetShine, px - 3, isUpright ? py - 2 : py + 1, 2, 1);
    fillBox(COLORS.black, px - 2, isUpright ? py + 2 : py - 2, 5, 1);
  }
}

// ---- Snow from the skates. It moves in screen pixels: it is gone before the camera has moved. ----

const SNOW_GRAVITY = 60;

const snow = []; // { x, y, speedX, speedY, secondsLeft }

export function addSnow(flake) {
  snow.push(flake);
}

export function drawSnow(dt) {
  updateEach(snow, (flake) => {
    flake.secondsLeft -= dt;
    flake.x += flake.speedX * dt;
    flake.y += flake.speedY * dt;
    flake.speedY += SNOW_GRAVITY * dt;
    if (flake.secondsLeft <= 0) {
      return false;
    }
    const x = Math.round(flake.x);
    const y = Math.round(flake.y);
    fillBox(flake.secondsLeft > 0.15 ? COLORS.white : '#c4dcf0', x, y, 1, 1);
    fillBox('#9cbcdc', x + 1, y, 1, 1);
    return true;
  });
}

// ---- Sparks: a ring that grows out of a hit ----

const SPARK_SECONDS = 0.45;
const SPARKS_IN_RING = 10;

const sparkRings = [];

export function addSparks(x, z) {
  sparkRings.push({ x, z, secondsLeft: SPARK_SECONDS, turn: Math.random() });
}

export function drawSparks(dt) {
  updateEach(sparkRings, (ring) => {
    ring.secondsLeft -= dt;
    if (ring.secondsLeft <= 0) {
      return false;
    }
    const [x, iceY] = toPixel(ring.x, ring.z);
    const y = iceY - 20;
    const radius = Math.round((0.5 - ring.secondsLeft) * 44);
    const color = ring.secondsLeft > 0.28 ? COLORS.white : COLORS.yellow;
    for (let i = 0; i < SPARKS_IN_RING; i++) {
      const angle = (i * Math.PI * 2) / SPARKS_IN_RING + ring.turn;
      const sparkX = x + Math.round(Math.cos(angle) * radius);
      const sparkY = y + Math.round(Math.sin(angle) * radius * 0.7);
      fillBox(color, sparkX, sparkY, 3, 1);
    }
    return true;
  });
}

// ---- The screen shakes for a moment after a hit ----

const SHAKE_PIXELS_PER_SECOND_LEFT = 9;

const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let shakeSecondsLeft = 0;

export function shakeScreen(seconds) {
  shakeSecondsLeft = seconds;
}

// How many pixels the picture is off its place in this frame
export function screenShake(dt) {
  shakeSecondsLeft = Math.max(0, shakeSecondsLeft - dt);
  const reach = prefersReducedMotion.matches ? 0 : shakeSecondsLeft * SHAKE_PIXELS_PER_SECOND_LEFT;
  return { x: Math.round(spread(2) * reach), y: Math.round(spread(2) * reach) };
}
