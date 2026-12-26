// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// How the players skate: which legs to draw, and the sound and snow of the skates.
import { SKATE } from '../../sim.js';
import { playSound } from '../audio/effects.js';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../canvas.js';
import { game } from '../state.js';
import { addSnow, spread } from './effects.js';

const SLOWEST_WITH_EFFECTS = 5; // rink units per second
const OTHERS_VOLUME = 0.45; // the player's own skates are the loudest
const STRIDE_GAP_MS = 90;
const STOP_SOUND_GAP_MS = 260;
const STOP_SNOW_GAP_MS = 45;

const PUSH_LEGS = ['PUSHL', 'GLIDE', 'PUSHR', 'GLIDE'];

// What each player did in the last frame, by slot
const skaters = [0, 1, 2, 3].map(() => ({
  legs: 'GLIDE',
  x: 0,
  z: 0,
  speedX: 0,
  speedZ: 0,
  soundAt: 0,
  snowAt: 0,
}));

// Alternating pushes, glides, crossovers in turns and hockey stops; a key of LEGS
export function legsFor(player, slot) {
  if (player.skate === SKATE.STOP) {
    return 'STOP';
  }
  if (player.skate === SKATE.CROSSOVER) {
    return Math.floor(game.time * 6 + slot) % 2 ? 'CROSS' : 'GLIDE';
  }
  if (player.skate === SKATE.PUSH && player.speed > 6) {
    const strides = game.time * (1.6 + player.speed * 0.035) + slot * 0.37;
    return PUSH_LEGS[Math.floor(strides) % PUSH_LEGS.length];
  }
  return 'GLIDE';
}

export function trackSkater(slot, { x, z }, dt) {
  const skater = skaters[slot];
  if (dt > 0) {
    skater.speedX = (x - skater.x) / dt;
    skater.speedZ = (z - skater.z) / dt;
  }
  skater.x = x;
  skater.z = z;
}

function volumeFor(slot, px, py) {
  const isOnScreen = px > -20 && px < VIEW_WIDTH + 20 && py > 0 && py < VIEW_HEIGHT + 30;
  if (!isOnScreen) {
    return 0;
  }
  return slot === game.mySlot ? 1 : OTHERS_VOLUME;
}

function playSkate(skater, name, volume, gap) {
  const now = performance.now();
  if (volume && now - skater.soundAt > gap) {
    playSound(name, volume);
    skater.soundAt = now;
  }
}

// Ice shavings fly to the outside of the turn
function sprayCrossover(px, py, directionX, facingX) {
  const outwards =
    (facingX >= 0 ? -1 : 1) * (Math.abs(directionX) > 0.3 ? Math.sign(directionX) : 1);
  for (let i = 0; i < 7; i++) {
    addSnow({
      x: px + spread(10),
      y: py - 1,
      speedX: outwards * (40 + Math.random() * 50) - directionX * 20,
      speedY: -25 - Math.random() * 35,
      secondsLeft: 0.22 + Math.random() * 0.15,
    });
  }
}

function sprayStop(px, py, directionX) {
  for (let i = 0; i < 6; i++) {
    addSnow({
      x: px + spread(16),
      y: py - 1,
      speedX: directionX * 70 + spread(50),
      speedY: -30 - Math.random() * 40,
      secondsLeft: 0.3 + Math.random() * 0.15,
    });
  }
}

// The scrape of each push and the snow of turns and stops. px, py: where the player is on screen.
export function addSkateEffects(slot, legs, facingX, px, py) {
  const skater = skaters[slot];
  const isNewStep = legs !== skater.legs;
  skater.legs = legs;
  const speed = Math.hypot(skater.speedX, skater.speedZ);
  if (speed < SLOWEST_WITH_EFFECTS) {
    return;
  }
  const directionX = skater.speedX / speed;
  const volume = volumeFor(slot, px, py);
  if (legs === 'STOP') {
    const now = performance.now();
    if (now - skater.snowAt > STOP_SNOW_GAP_MS) {
      skater.snowAt = now;
      playSkate(skater, 'stop', volume, STOP_SOUND_GAP_MS);
      sprayStop(px, py, directionX);
    }
  } else if (legs === 'CROSS' && isNewStep) {
    playSkate(skater, 'stride', volume * 0.8, STRIDE_GAP_MS);
    sprayCrossover(px, py, directionX, facingX);
  } else if (legs !== 'GLIDE' && isNewStep) {
    playSkate(skater, 'stride', volume * Math.min(1, speed / 60), STRIDE_GAP_MS);
  }
}
