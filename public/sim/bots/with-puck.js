// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// What a bot does with the puck. The decisions are tried in order; the first one that applies is
// the answer.
import { distance } from '../geometry.js';
import { MID } from '../rink.js';
import { K, STEP_SECONDS } from '../rules.js';
import { bladeOf } from '../state.js';
import {
  depthOf,
  distanceToOpponent,
  findBlocker,
  isInZone,
  isLaneOpen,
  isPassSafe,
} from './lanes.js';
import { PLAY, WITH_HUMAN, spotAt } from './plays.js';
import { isNear, settleAt, skateToNet, skateTowards } from './steering.js';
import { AMOUNT, PLAN } from './tactics.js';

const TAP_SECONDS = 0.05; // the pass button for a pass along the ice
const SAUCER_SECONDS = K.SAUCER_HOLD + 0.08; // ... and for a saucer pass
const SHOT_SECONDS = 0.02; // the shoot button for a wrist shot

const POINT_DEPTH = 55; // farther out from the goal line than this is "at the point"

// What the tactics do to the chance of a pass to a human and of a shot
const PASS_FACTOR = { [AMOUNT.SELDOM]: 0.2, [AMOUNT.NORMAL]: 1, [AMOUNT.OFTEN]: 3 };
const SHOT_FACTOR = { [AMOUNT.SELDOM]: 0.4, [AMOUNT.NORMAL]: 1, [AMOUNT.OFTEN]: 2.5 };
const shotFactorOf = ({ me }) => SHOT_FACTOR[me.tactics.shooting];

const chance = (probability) => Math.random() < probability;

// ---- Actions. Each returns true, for "decided". ----

function startPass(ai, isSaucer) {
  ai.passT = isSaucer ? SAUCER_SECONDS : TAP_SECONDS;
}

function pass(bot, { isSaucer = false } = {}) {
  startPass(bot.ai, isSaucer);
  bot.input.pass = true;
  if (bot.play) {
    bot.play.passes++;
    bot.play.isReturned = isInZone(bot, bot.me);
  }
  return true;
}

function shoot(bot, isSlapshot) {
  bot.ai.windupT = isSlapshot ? 0.5 + Math.random() * 0.3 : SHOT_SECONDS;
  bot.input.shoot = true;
  skateToNet(bot);
  return true;
}

// Dekes the goalie; the shot comes a moment later, when he slides the wrong way
function dekeGoalie(bot) {
  bot.input.deke = true;
  bot.ai.dekeShotT = 0.14 + Math.random() * 0.08;
  return true;
}

function startHandling(bot, seconds) {
  const { ai, me } = bot;
  ai.handleT = seconds;
  ai.handleFx = me.fx;
  ai.handleFz = me.fz;
}

// ---- Going on with what it has started ----

function windUp(bot) {
  const { ai, input, mate } = bot;
  ai.windupT -= STEP_SECONDS;
  if (mate.callShot || mate.deflect) {
    const blade = bladeOf(mate);
    skateTowards(bot, blade.x, blade.z, 1);
  } else {
    skateToNet(bot);
  }
  input.shoot = ai.windupT > 0;
  if (!input.shoot) {
    ai.windupT = -1;
  }
}

function waitForDekeShot(bot) {
  const { ai, input } = bot;
  ai.dekeShotT -= STEP_SECONDS;
  skateToNet(bot);
  if (ai.dekeShotT <= 0) {
    ai.windupT = SHOT_SECONDS;
    input.shoot = true;
  }
}

function continueAction(bot) {
  const { ai, input } = bot;
  if (ai.passT > 0) {
    ai.passT -= STEP_SECONDS;
    input.pass = ai.passT > 0;
    return true;
  }
  if (ai.windupT >= 0) {
    windUp(bot);
    return true;
  }
  if (ai.dekeShotT > 0) {
    waitForDekeShot(bot);
    return true;
  }
  return false;
}

// ---- What it sees ----

function lookAround(s, bot) {
  const { me, mate, ai, goal } = bot;
  const depth = depthOf(bot, me);
  const mateDepth = depthOf(bot, mate);
  const offCenter = Math.abs(me.x - MID);
  const blocker = findBlocker(s, me);
  const blockerDistance = blocker ? distance(blocker, me) : Infinity;
  return {
    depth,
    mateDepth,
    offCenter,
    blocker,
    blockerDistance,
    isPressed: blockerDistance < 14,
    inZone: isInZone(bot, me),
    heldFor: s.t - ai.gotPuckAt,
    hasAngle: depth > 6 && offCenter < 12 + depth * 0.75, // sees enough of the net to shoot
    isShotOpen: isLaneOpen(s, me, { x: MID, z: goal.z }),
    canPass: mate.stun <= 0 && (mate.bot ? isLaneOpen(s, me, mate) : isPassSafe(s, mate)),
    isMateAtNet: mate.stun <= 0 && mateDepth > 4 && mateDepth < 30 && Math.abs(mate.x - MID) < 16,
  };
}

// ---- Shots ----

// A human teammate has his stick down for the tip
function answerCallForShot(s, bot, view) {
  const { mate } = bot;
  const isCalling = !mate.bot && mate.callShot && mate.stun <= 0;
  const isAhead = view.mateDepth < view.depth - 10 && view.depth < 120;
  return isCalling && isAhead && chance(0.35) && shoot(bot, view.depth > 55 && chance(0.6));
}

// The pass just arrived and there is a look at the net
function shootOneTimer(s, bot, view) {
  const isFresh = s.t - bot.me.passReceivedAt < 0.25;
  const canShoot = isFresh && view.hasAngle && view.depth < 110;
  return canShoot && chance(0.9) && shoot(bot, view.depth > 60 && chance(0.5));
}

// For a teammate in front of the net: aimed at his stick, or through his screen
function shootFromPoint(s, bot, view) {
  const isAtPoint = view.depth > POINT_DEPTH && view.depth < 95 && view.inZone;
  const canShoot = isAtPoint && view.isMateAtNet && view.hasAngle;
  const share = (bot.mate.deflect ? 0.6 : 0.35) * shotFactorOf(bot);
  return canShoot && chance(share) && shoot(bot, chance(0.6));
}

function shootFromClose(s, bot, view) {
  const isClear = view.hasAngle && view.depth < 34 && view.isShotOpen;
  return isClear && chance(0.25 * shotFactorOf(bot)) && shoot(bot, false);
}

// The human wants him to shoot. From the point he waits for the human to get to the net.
function shootAsPlanned(s, bot, view) {
  const isPlanned = bot.me.tactics.withPuck === PLAN.SHOOT && view.inZone && view.hasAngle;
  const isAtPoint = view.depth > POINT_DEPTH;
  const isReady = !isAtPoint || view.isMateAtNet || view.heldFor > LONGEST_TIP_WAIT;
  return isPlanned && isReady && chance(0.5) && shoot(bot, isAtPoint && chance(0.6));
}

// ---- Tricks ----

const canDeke = (bot) => bot.me.dekeCd <= 0;

// Against a defender in front: a spin-o-rama, a toe drag (deke and cut away), or some
// stickhandling while looking for the gap
function trickBlocker(s, bot, { blocker }) {
  const { me, ai, input } = bot;
  ai.nextTrickAt = s.t + 1.2 + Math.random() * 1.5;
  const sideX = -me.fz;
  const sideZ = me.fx;
  const blockerSide = (blocker.x - me.x) * sideX + (blocker.z - me.z) * sideZ;
  const away = blockerSide > 0 ? -1 : 1;
  const trick = Math.random();
  const x = me.x + sideX * away * 20 + me.fx * 10;
  const z = me.z + sideZ * away * 20 + me.fz * 10;
  skateTowards(bot, x, z, 1);
  if (trick < 0.2) {
    input.spin = away;
    return true;
  }
  if (trick < 0.5) {
    input.deke = true;
    return true;
  }
  if (ai.handleT <= 0) {
    startHandling(bot, 0.6 + Math.random() * 0.5);
  }
  return false;
}

function doTricks(s, bot, view) {
  const { ai } = bot;
  const { blocker, blockerDistance, depth, isPressed, canPass } = view;
  const canTrick = blockerDistance < 20 && canDeke(bot) && s.t > ai.nextTrickAt;
  if (canTrick && !(isPressed && canPass && chance(0.4))) {
    return trickBlocker(s, bot, view);
  }
  if (!blocker && depth < 60 && depth > 20 && ai.handleT <= 0 && chance(0.15)) {
    startHandling(bot, 0.5);
  }
  return false;
}

// ---- Set plays, see plays.js ----

// The first bot's half of each play: skate to the place, and pass when the partner is in his
const FIRST_HALF = {
  [PLAY.CROSS](bot, view, side) {
    const farSlot = spotAt(bot.goal, -side, 16, 40);
    if (view.depth < 75 && distance(bot.mate, farSlot) < 18 && view.canPass) {
      return pass(bot);
    }
    settleAt(bot, spotAt(bot.goal, side, 26, 50));
    return false;
  },
  [PLAY.POINT](bot, view, side) {
    if (view.mateDepth > 60 && view.canPass && view.depth < 70) {
      return pass(bot);
    }
    settleAt(bot, spotAt(bot.goal, side, 34, 50));
    return false;
  },
  [PLAY.GIVE_AND_GO](bot, view, side) {
    const isMateOnWall = view.mateDepth > 30 && view.mateDepth < 70;
    if (isMateOnWall && view.canPass && view.depth < 75) {
      return pass(bot);
    }
    settleAt(bot, spotAt(bot.goal, side, 22, 58));
    return false;
  },
  [PLAY.BEHIND](bot, view, side) {
    const corner = spotAt(bot.goal, side, 28, 2);
    const isMateInSlot =
      view.mateDepth > 22 && view.mateDepth < 50 && Math.abs(bot.mate.x - MID) < 16;
    if (isNear(bot, corner, 18) && isMateInSlot && view.canPass) {
      return pass(bot);
    }
    settleAt(bot, corner);
    return false;
  },
  [PLAY.DANGLE](bot, view, side) {
    if (isInFrontOfGoalie(bot, view)) {
      dekeGoalie(bot);
      skateToNet(bot);
      return true;
    }
    skateTowards(bot, MID + side * 6, bot.goal.z + bot.goal.dir * 20, 2);
    return false;
  },
};

const isInFrontOfGoalie = (bot, view) =>
  view.depth < 36 && view.depth > 8 && view.offCenter < 18 && canDeke(bot);

// Pressed hard, any open pass to the partner will do
function passUnderPressure(bot, view) {
  const isUseless = bot.play.kind === PLAY.DANGLE || bot.play.kind === WITH_HUMAN;
  if (!view.isPressed || isUseless || bot.mate.stun > 0) {
    return false;
  }
  if (view.canPass) {
    return pass(bot);
  }
  return view.mateDepth < view.depth + 30 && chance(0.4) && pass(bot, { isSaucer: true });
}

function playFirstHalf(s, bot, view) {
  const { play, me, input } = bot;
  if (!view.inZone || !play || play.first !== me.i || play.passes > 0) {
    return false;
  }
  if (passUnderPressure(bot, view)) {
    return true;
  }
  if (play.kind === WITH_HUMAN) {
    return false;
  }
  if (!FIRST_HALF[play.kind](bot, view, play.side) && view.blocker && canDeke(bot)) {
    input.deke = chance(0.1);
  }
  return true;
}

// The give-and-go return pass, or the shot from the point; otherwise just get it to the net
function playSecondHalf(s, bot, view) {
  const { play, me, mate } = bot;
  if (!view.inZone || !play || play.kind === WITH_HUMAN || play.passes === 0) {
    return false;
  }
  const isMateAtBackDoor = view.mateDepth < 30 && Math.abs(mate.x - MID) < 22;
  const canGiveBack = play.kind === PLAY.GIVE_AND_GO && play.first !== me.i;
  if (canGiveBack && isMateAtBackDoor && view.canPass) {
    return pass(bot);
  }
  if (play.kind === PLAY.POINT && play.second === me.i && !view.isMateAtNet) {
    settleAt(bot, spotAt(bot.goal, -play.side, 24, 72));
    return view.heldFor > 1.6 ? shoot(bot, true) : true;
  }
  return false;
}

// ---- With a human teammate ----
// The bot itself decides when to pass. It passes a lot, but only when the pass makes sense, and now
// and then it keeps the puck until the human is in front of the net for a tip.

// Share of the bot's possessions in which it waits for that
const TIP_WAIT_SHARE = {
  [PLAN.DECIDE]: 0.35,
  [PLAN.GIVE_BACK]: 0,
  [PLAN.SHOOT]: 1,
  [PLAN.DRIVE]: 0,
};
const LONGEST_TIP_WAIT = 3; // seconds
const FIRST_LOOK = 0.4; // no pass sooner than this, or the puck only bounces between the two
const PASS_RANGE = { min: 18, max: 130 };
const CLOSING_IN_DISTANCE = 42; // later, with a stick in the way, half of the passes fail
const COVERED_DISTANCE = 14; // an opponent this close to the human would get the puck

// How good a pass to the human would be, as the chance to give it in one decision; 0 = a bad pass
function passValue(s, bot, view) {
  const { me, mate } = bot;
  const apart = distance(me, mate);
  const isInRange = apart > PASS_RANGE.min && apart < PASS_RANGE.max;
  if (!view.canPass || !isInRange || distanceToOpponent(s, mate) < COVERED_DISTANCE) {
    return 0;
  }
  if (distanceToOpponent(s, me) < CLOSING_IN_DISTANCE) {
    return 0.6; // draws the defender in and gives it to the free man before he is on the puck
  }
  const isAhead = view.mateDepth > 4 && view.mateDepth < view.depth - 8;
  const isAcross = view.mateDepth > 4 && view.mateDepth < 60 && Math.abs(me.x - mate.x) > 30;
  if (isAhead || (view.inZone && isAcross)) {
    return 0.45; // a better place than the bot's own, or a chance for a one-timer
  }
  return view.inZone && view.mateDepth < 90 ? 0.15 : 0.06; // keeps the puck moving
}

const GIVE_BACK_CHANCE = 0.9; // in one decision, when the pass would get there

function passChance(s, bot, view) {
  const { passing, withPuck } = bot.me.tactics;
  const value = passValue(s, bot, view);
  if (view.inZone && withPuck === PLAN.GIVE_BACK && value > 0) {
    return GIVE_BACK_CHANCE;
  }
  return value * PASS_FACTOR[passing];
}

function passToHuman(s, bot, view) {
  const { ai, mate, me } = bot;
  if (mate.bot || view.heldFor < FIRST_LOOK) {
    return false;
  }
  const isWaiting = ai.waitsForTip && view.inZone && view.heldFor < LONGEST_TIP_WAIT;
  const isDriving = me.tactics.withPuck === PLAN.DRIVE && view.inZone;
  if ((isWaiting || isDriving) && !view.isPressed) {
    return false;
  }
  return chance(passChance(s, bot, view)) && pass(bot);
}

// Waits at the point for the human to get to the net, then shoots for his stick
function waitForHuman(s, bot, view) {
  const isAtPoint = bot.play?.kind === WITH_HUMAN && view.inZone && view.depth > POINT_DEPTH;
  const isWaiting = isAtPoint && bot.ai.waitsForTip && view.heldFor < LONGEST_TIP_WAIT;
  if (!isWaiting || view.isMateAtNet) {
    return false;
  }
  settleAt(bot, spotAt(bot.goal, bot.me.x < MID ? -1 : 1, 28, 72));
  return true;
}

// ---- On its own ----

function dekeInClose(s, bot, view) {
  return view.depth < 34 && isInFrontOfGoalie(bot, view) && chance(0.3) && dekeGoalie(bot);
}

function shootEventually(s, bot, view) {
  const canShoot = view.hasAngle && view.depth < 110;
  const factor = shotFactorOf(bot);
  const isImpatient = view.heldFor > 3.5 / factor;
  const wantsTo = canShoot && (isImpatient || (view.isShotOpen && chance(0.08 * factor)));
  return wantsTo && shoot(bot, view.depth > 60 && chance(0.4));
}

// The human wants him to go all the way by himself
function driveToNet(s, bot, view) {
  const isPlanned = bot.me.tactics.withPuck === PLAN.DRIVE && view.inZone;
  if (isPlanned) {
    FIRST_HALF[PLAY.DANGLE](bot, view, bot.me.x < MID ? -1 : 1);
  }
  return isPlanned;
}

function passForward(s, bot, view) {
  const { blocker, depth, mateDepth, canPass } = view;
  if (!blocker) {
    // A stretch pass up the ice
    const isMateFarAhead = mateDepth < depth - 20 && canPass && depth > 100;
    return isMateFarAhead && chance(0.03) && pass(bot);
  }
  if (canDeke(bot) && chance(0.15)) {
    bot.input.deke = true;
    return false;
  }
  if (bot.mate.bot && mateDepth < depth - 15 && chance(0.1)) {
    return pass(bot, { isSaucer: true }); // over the blocker
  }
  return bot.mate.bot && canPass && chance(0.06) && pass(bot);
}

function skateForward(s, bot, { blocker }) {
  const { me, goal } = bot;
  const roundBlocker = blocker && (blocker.x < me.x ? 24 : -24);
  const x = MID + (me.x < MID ? -11 : 11) + (roundBlocker ?? 0);
  skateTowards(bot, x, goal.z + goal.dir * 36, 4);
  return true;
}

const DECISIONS = [
  answerCallForShot,
  shootOneTimer,
  shootFromPoint,
  shootFromClose,
  shootAsPlanned,
  passToHuman,
  doTricks,
  playFirstHalf,
  playSecondHalf,
  waitForHuman,
  dekeInClose,
  shootEventually,
  driveToNet,
  passForward,
  skateForward,
];

export function playWithPuck(s, bot) {
  if (continueAction(bot)) {
    return;
  }
  if (bot.ai.gotPuckAt < 0) {
    bot.ai.gotPuckAt = s.t;
    bot.ai.waitsForTip = !bot.mate.bot && chance(TIP_WAIT_SHARE[bot.me.tactics.withPuck]);
  }
  const view = lookAround(s, bot);
  DECISIONS.some((decide) => decide(s, bot, view));
}
