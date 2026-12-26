// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Draws one frame of the game from a snapshot.
import { GOALS } from '../../sim.js';
import { VIEW_HEIGHT, VIEW_WIDTH, ctx } from '../canvas.js';
import { COLORS } from '../colors.js';
import { mouse } from '../input/input.js';
import { screen } from '../menus/screens.js';
import { game } from '../state.js';
import { followSpot, toPixel } from './camera.js';
import { drawCrowd } from './crowd.js';
import {
  drawDecals,
  drawFlyingHelmets,
  drawSnow,
  drawSparks,
  moveHelmets,
  removeLooseHelmets,
  screenShake,
} from './effects.js';
import { drawGoalie } from './goalies.js';
import { drawCrosshair, drawEdgeArrow } from './markers.js';
import { fillBox } from './pixels.js';
import { drawPlayer } from './players.js';
import { drawPuck, drawPuckTrail } from './puck.js';
import { drawLamps, drawNet, drawRink } from './rink.js';

const EDGE = 4; // drawn outside the screen too, for when it shakes

let lastPhase = '';

function clearScreen(dt) {
  const shake = screenShake(dt);
  ctx.setTransform(1, 0, 0, 1, shake.x, shake.y);
  fillBox(COLORS.black, -EDGE, -EDGE, VIEW_WIDTH + EDGE * 2, VIEW_HEIGHT + EDGE * 2);
}

// The camera follows the puck, or the players who celebrate
function moveCamera(view, dt, isCelebrating) {
  if (isCelebrating) {
    const [firstX, firstZ] = view.p[view.cel * 2];
    const [secondX, secondZ] = view.p[view.cel * 2 + 1];
    followSpot((firstX + secondX) / 2, (firstZ + secondZ) / 2, dt);
  } else {
    followSpot(view.pk[0], view.pk[1], dt);
  }
}

function drawShadow([x, z], halfWidth) {
  const [px, py] = toPixel(x, z);
  fillBox(COLORS.shadow, px - halfWidth, py, halfWidth * 2 + 1, 1);
  fillBox(COLORS.shadow, px - halfWidth + 1, py - 1, halfWidth * 2 - 1, 1);
  fillBox(COLORS.shadow, px - halfWidth + 1, py + 1, halfWidth * 2 - 1, 1);
  fillBox(COLORS.shadow, px - halfWidth + 3, py + 2, halfWidth * 2 - 5, 1);
}

// Nets, goalies, players and the puck, from the farthest to the closest
function drawStandingThings(view, dt, isReplay, isCelebrating) {
  const [top, bottom] = GOALS;
  const things = [
    { z: top.z, draw: () => drawNet(top) },
    { z: bottom.z + 4, draw: () => drawNet(bottom) },
  ];
  view.g.forEach((goalie, net) => {
    things.push({ z: goalie[1], draw: () => drawGoalie(goalie, net) });
  });
  view.p.forEach((player, slot) => {
    things.push({ z: player[1], draw: () => drawPlayer(view, slot, dt, isReplay) });
  });
  if (!isCelebrating) {
    const [, puckZ, owner] = view.pk;
    const z = owner >= 0 ? view.p[owner][1] + 0.1 : puckZ; // just in front of its owner
    things.push({ z, draw: () => drawPuck(view) });
  }
  things.sort((a, b) => a.z - b.z).forEach((thing) => thing.draw());
}

function updateHelmets(view, dt, isReplay) {
  if (view.ph === 'faceoff' && lastPhase !== 'faceoff') {
    removeLooseHelmets();
  }
  lastPhase = view.ph;
  if (!isReplay) {
    moveHelmets(dt);
  }
}

export function render(view, dt, isReplay) {
  const isCelebrating = !isReplay && view.cel >= 0;
  clearScreen(dt);
  moveCamera(view, dt, isCelebrating);
  drawCrowd(isReplay ? 0 : dt);
  drawRink();
  drawDecals();
  drawPuckTrail(view);
  view.p.forEach((player) => drawShadow(player, 9));
  view.g.forEach((goalie) => drawShadow(goalie, 12));
  drawLamps(view, game.time);
  drawStandingThings(view, dt, isReplay, isCelebrating);
  updateHelmets(view, dt, isReplay);
  drawFlyingHelmets();
  drawSnow(dt);
  drawSparks(dt);

  const me = view.p[game.mySlot];
  if (me) {
    drawEdgeArrow(me[0], me[1]);
    if (mouse.isInside && !screen && !isReplay) {
      drawCrosshair();
    }
  }
}
