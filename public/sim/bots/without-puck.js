// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// What a bot does without the puck: helps the teammate who has it, defends, or goes for a loose
// puck.
import { distance, toUnit } from '../geometry.js';
import { MID } from '../rink.js';
import { bladeOf } from '../state.js';
import { depthOf, isInZone } from './lanes.js';
import { PLAY, WITH_HUMAN, spotAt } from './plays.js';
import { isNear, settleAt, skateTowards, steerVelocity } from './steering.js';
import { AMOUNT, SPOTS } from './tactics.js';

// How eagerly a bot throws itself in. The teammate of a human does the hard work for him: he hits
// more, races for loose pucks and dashes back after a carrier who got away. The numbers are chances:
// hit = to take the body instead of the puck; the others for one decision.
const USUAL_ENERGY = { hit: 0.2, looseDash: 0.1, chaseDash: 0 };
const TEAMMATE_ENERGY = { hit: 0.45, looseDash: 0.25, chaseDash: 0.08 };
const energyOf = ({ mate }) => (mate.bot ? USUAL_ENERGY : TEAMMATE_ENERGY);

// What the tactics do to the chance to take the body
const HIT_FACTOR = { [AMOUNT.SELDOM]: 0.3, [AMOUNT.NORMAL]: 1, [AMOUNT.OFTEN]: 2 };

const isPass = (puck) => puck.kind === 'pass' || puck.kind === 'saucer';

// ---- The teammate has it ----

const TIP_REACH = 14; // the stick goes down this close to the spot for the tip

// In front of the goalie with the stick down for a tip
function goToNet(bot) {
  const spot = spotAt(bot.goal, bot.me.i % 2 ? 1 : -1, 4, 13);
  settleAt(bot, spot);
  bot.input.deflect = isNear(bot, spot, TIP_REACH);
}

// Get open on the far lane, ahead of the carrier
function breakOut(bot, carrier) {
  const x = carrier.x < MID ? MID + 34 : MID - 34;
  skateTowards(bot, x, carrier.z - bot.goal.dir * 35, 8);
}

const DEEP = 22; // the human is this close to the goal line, or behind it

function spotInTactics({ me, play }, carrierDepth) {
  const { carrySpot, deepSpot, returnSpot } = me.tactics;
  if (carrierDepth < DEEP) {
    return deepSpot;
  }
  return play.isReturned ? returnSpot : carrySpot;
}

// On the line from the carrier to the net, where the goalie cannot see past the bot
function spotInShootingLane(bot, carrier, depth) {
  const share = depth / Math.max(DEEP, depthOf(bot, carrier));
  return { ...spotAt(bot.goal, 1, 0, depth), x: MID + (carrier.x - MID) * share };
}

// The human has told the bot where to be, see tactics.js. Usually the point is the bot's, so the
// human can go to the net for the tip. When he takes the puck below the goal line, the bot comes
// into the slot for the pass-out.
function supportHuman(bot, carrier) {
  const farSide = carrier.x < MID ? 1 : -1;
  const name = spotInTactics(bot, depthOf(bot, carrier));
  const { wide, depth, isStickDown, isInShootingLane } = SPOTS[name];
  const spot = isInShootingLane
    ? spotInShootingLane(bot, carrier, depth)
    : spotAt(bot.goal, farSide, wide, depth);
  bot.ai.spot = name;
  settleAt(bot, spot);
  bot.input.deflect = !!isStickDown && isNear(bot, spot, TIP_REACH);
}

// Where the bot goes in the set play, or null for the front of the net
function spotInPlay({ play, goal, me }) {
  const { kind, side, passes, first } = play;
  const isBeforePass = passes === 0;
  switch (kind) {
    case PLAY.CROSS:
      return isBeforePass ? spotAt(goal, -side, 16, 40) : null;
    case PLAY.POINT:
      return isBeforePass ? spotAt(goal, -side, 24, 74) : null;
    case PLAY.GIVE_AND_GO:
      if (isBeforePass) {
        return spotAt(goal, side, 30, 50);
      }
      return first === me.i ? spotAt(goal, -side, 8, 14) : null; // the back door
    case PLAY.BEHIND:
      return spotAt(goal, -side * 0.3, 6, 36);
    case PLAY.DANGLE:
      return spotAt(goal, -side, 10, 16);
    default:
      return null;
  }
}

function supportCarrier(bot, carrier) {
  if (!isInZone(bot, carrier)) {
    breakOut(bot, carrier);
  } else if (bot.play?.kind === WITH_HUMAN) {
    supportHuman(bot, carrier);
  } else {
    const spot = bot.play && spotInPlay(bot);
    if (spot) {
      settleAt(bot, spot);
    } else {
      goToNet(bot);
    }
  }
}

// ---- The opponents have it ----

// Is it this bot that goes after the carrier? The nearer one does, and always when the teammate is
// a human, who might be anywhere.
function shouldChase(bot, carrier) {
  const { me, mate, ownGoal } = bot;
  const apart = distance(me, carrier);
  const isNearest = apart <= distance(mate, carrier) || mate.stun > 0;
  const isDeepInOwnEnd = (carrier.z - ownGoal.z) * ownGoal.dir < 90;
  return isNearest || (!mate.bot && apart < 80) || (isDeepInOwnEnd && apart < 45);
}

function skateIntoCarrier(bot, carrier, apart) {
  const { ownGoal, ai } = bot;
  const lead = Math.min(0.4, apart / 120); // seconds ahead of where he is now
  const x = carrier.x + carrier.vx * lead + (MID - carrier.x) * 0.1;
  const z = carrier.z + carrier.vz * lead + ownGoal.dir * Math.min(6, apart * 0.2);
  skateTowards(bot, x, z, ai.willHit ? 0.5 : 2);
}

// Stay with him: his velocity plus a slow closing speed towards his stick side
function containCarrier(bot, carrier) {
  const blade = bladeOf(carrier);
  const way = toUnit(blade.x - bot.me.x, blade.z - bot.me.z);
  steerVelocity(bot, carrier.vx + way.x * 22, carrier.vz + way.z * 22, 15);
}

function chaseCarrier(bot, carrier) {
  const { me, ai, input } = bot;
  const apart = distance(me, carrier);
  const energy = energyOf(bot);
  // Each time in, decide: take the body, or go for the puck with the stick
  if (apart > 40) {
    ai.willHit = Math.random() < energy.hit * HIT_FACTOR[me.tactics.hitting];
  }
  if (ai.willHit || apart > 30) {
    skateIntoCarrier(bot, carrier, apart);
  } else {
    containCarrier(bot, carrier);
  }
  const isInHittingRange = ai.willHit && apart < 22 && apart > 8;
  const isLeftBehind = apart > 40 && apart < 100;
  input.dash = isInHittingRange || (isLeftBehind && Math.random() < energy.chaseDash);
  const canPoke = distance(bladeOf(carrier), bladeOf(me)) < 11 && me.swingCd <= 0;
  input.poke = canPoke && Math.random() < 0.45;
}

// In front of the own net, between it and the carrier, with the stick in the passing lane
function coverSlot(bot, carrier) {
  const { ownGoal, input } = bot;
  const spot = { x: MID + (carrier.x - MID) * 0.4, z: ownGoal.z + ownGoal.dir * 35 };
  skateTowards(bot, spot.x, spot.z, 8);
  input.deflect = isNear(bot, spot, 12);
}

// ---- Nobody has it ----

function meetPass(bot, puck) {
  const seconds = Math.min(0.6, distance(bot.me, puck) / 140);
  skateTowards(bot, puck.x + puck.vx * seconds, puck.z + puck.vz * seconds, 3);
}

function goForLoosePuck(bot, puck) {
  const { me, mate, ownGoal } = bot;
  const apart = distance(me, puck);
  if (apart <= distance(mate, puck) || mate.stun > 0 || (!mate.bot && apart < 60)) {
    skateTowards(bot, puck.x + puck.vx * 0.2, puck.z + puck.vz * 0.2, 1);
  } else {
    // The teammate gets it: be ready on the other side
    skateTowards(bot, MID + (puck.x < MID ? 26 : -26), (puck.z + ownGoal.z) / 2, 8);
  }
}

function playLoosePuck(bot, puck) {
  const { me, mate, input } = bot;
  const apart = distance(me, puck);
  input.dash = apart > 18 && apart < 40 && Math.random() < energyOf(bot).looseDash;
  const isMates = puck.shooter === mate.i;
  if (isMates && !isPass(puck) && puck.shotT < 1 && depthOf(bot, me) < 35) {
    // The teammate shot: stay set for the tip-in, or let it through behind the screen
    input.deflect = !SPOTS[me.ai.spot]?.isInShootingLane;
  } else if (isMates && isPass(puck) && puck.shotT < 1.5) {
    meetPass(bot, puck);
  } else {
    goForLoosePuck(bot, puck);
  }
}

export function playWithoutPuck(s, bot) {
  const { me, ai } = bot;
  const carrier = s.players[s.puck.owner];
  ai.gotPuckAt = -1;
  ai.dekeShotT = 0;
  if (!carrier) {
    playLoosePuck(bot, s.puck);
  } else if (carrier.team === me.team) {
    supportCarrier(bot, carrier);
  } else if (shouldChase(bot, carrier)) {
    chaseCarrier(bot, carrier);
  } else {
    coverSlot(bot, carrier);
  }
}
