// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The drawing of the set play on the TACTICS page: the attacking zone from above, the player with
// the puck, and where the teammate goes in each step.
import { MID, SPOTS, W } from '../../sim.js';
import { COLORS } from '../colors.js';
import { drawLine, drawText, fillBox, textWidth } from '../graphics/pixels.js';
import { tactics } from '../tactics.js';

const ICE = '#e8f0f8';
const RED_LINE = '#d02020';
const BLUE_LINE = '#2060d8';
const PUCK_WAY = '#8090a8';

const GOAL_LINE_Y = 16; // pixels from the top of the drawing; one pixel is one rink unit
const BLUE_LINE_DEPTH = 82;
const HUMAN_SPOT = { x: 30, depth: 54 }; // an example: he carries it in on the left
const HUMAN_DEEP_SPOT = { x: 42, depth: -6 };
const BADGE_SIZE = 9;

const yOf = (depth) => GOAL_LINE_Y + depth;

function drawIce(target, { width, height }) {
  fillBox(ICE, 0, 0, width, height, target);
  fillBox(RED_LINE, 0, GOAL_LINE_Y, W, 1, target);
  fillBox(BLUE_LINE, 0, yOf(BLUE_LINE_DEPTH), W, 3, target);
  fillBox('#a4d4fc', MID - 11, GOAL_LINE_Y + 1, 22, 8, target); // the crease
  fillBox(RED_LINE, MID - 9, GOAL_LINE_Y - 7, 18, 7, target); // the net
  fillBox('#fcfcfc', MID - 8, GOAL_LINE_Y - 6, 16, 6, target);
}

function drawBadge(target, text, color, x, y) {
  const width = textWidth(text) + 4;
  const left = Math.round(x - width / 2);
  const top = Math.round(y - BADGE_SIZE / 2);
  fillBox(COLORS.black, left - 1, top - 1, width + 2, BADGE_SIZE + 2, target);
  fillBox(color, left, top, width, BADGE_SIZE, target);
  drawText(text, left + 2, top + 2, COLORS.black, { target });
}

// Where the teammate goes. A screen is on the line from the player to the net.
function placeOf(name) {
  const { wide, depth, isInShootingLane } = SPOTS[name];
  const x = isInShootingLane ? MID + (HUMAN_SPOT.x - MID) * (depth / HUMAN_SPOT.depth) : MID + wide;
  return { x, y: yOf(depth) };
}

// The steps by the spot where they happen, so that the badge of two steps in one place is "1 4"
function stepsBySpot() {
  const steps = { 1: tactics.carrySpot, 2: tactics.deepSpot, 4: tactics.returnSpot };
  const bySpot = new Map();
  for (const [step, spot] of Object.entries(steps)) {
    bySpot.set(spot, [...(bySpot.get(spot) ?? []), step]);
  }
  return bySpot;
}

export function drawPlay(canvas) {
  const target = canvas.getContext('2d');
  drawIce(target, canvas);
  const first = placeOf(tactics.carrySpot);
  const human = { x: HUMAN_SPOT.x, y: yOf(HUMAN_SPOT.depth) };
  drawLine(human.x, human.y, first.x, first.y, PUCK_WAY, target);
  for (const [name, steps] of stepsBySpot()) {
    const { x, y } = placeOf(name);
    drawBadge(target, steps.join(' '), COLORS.yellow, x, y);
  }
  drawBadge(target, 'ME', COLORS.ownPlayer, human.x, human.y);
  drawBadge(target, 'ME 2', COLORS.ownPlayer, HUMAN_DEEP_SPOT.x, yOf(HUMAN_DEEP_SPOT.depth));
}
