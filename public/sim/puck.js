// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// The puck: on a stick, on its way, over the goal line, and to the player who gets it.
import { distance, distanceToSegment, speedOf, toUnit } from './geometry.js';
import { tryLastScramble } from './goalies.js';
import { touchPuck } from './moves.js';
import { bounceOffBoards, bounceOffNets, isBetweenPosts, slowDown } from './physics.js';
import { GOALS, MID, POST_L, POST_R } from './rink.js';
import { K } from './rules.js';
import { NEVER, addEvent, bladeOf, opponentsOf } from './state.js';

const PUCK_RADIUS = 1.5;
const HARD_SHOT = 110; // a faster shot can slip past sticks

const isFromTeam = (s, player) =>
  s.puck.shooter >= 0 && s.players[s.puck.shooter].team === player.team;

const isFromTeammate = (s, player) => isFromTeam(s, player) && s.puck.shooter !== player.i;

// ---- On a stick ----

function trySteal(s, carrier, dt) {
  for (const opponent of opponentsOf(s, carrier)) {
    if (opponent.stun > 0 || opponent.ai.fooledT > 0) {
      continue;
    }
    const canReach = distance(bladeOf(opponent), s.puck) < K.REACH + 1;
    const chance =
      K.STEAL * (opponent.bot ? K.BOT_STEAL * s.skills[opponent.team].stealing : 1) * dt;
    if (canReach && Math.random() < chance) {
      s.puck.owner = opponent.i;
      carrier.windup = -1;
      touchPuck(s, opponent.i);
      addEvent(s, { t: 'steal', p: opponent.i });
      return;
    }
  }
}

function carryPuck(s, carrier, dt) {
  const { x, z } = bladeOf(carrier);
  Object.assign(s.puck, { x, z, vx: carrier.vx, vz: carrier.vz });
  bounceOffBoards(s.puck, PUCK_RADIUS, 0);
  if (carrier.dekeT <= 0) {
    trySteal(s, carrier, dt);
  }
}

// ---- Goals ----

function scoreGoal(s, team) {
  const { puck } = s;
  s.score[team]++;
  s.lastGoal = team;
  const [scorer = -1, assist = -1] = puck.touches.filter((slot) => s.players[slot].team === team);
  addEvent(s, {
    t: 'goal',
    team,
    scorer,
    assist,
    deflected: puck.deflected && puck.shotT < 1.2,
    kind: puck.kind,
    saucer: puck.saucerAssist,
    how: puck.checked[team] ? puck.beatenBy.join(' ') : '',
  });
  const goal = GOALS[team];
  puck.vx = 0;
  puck.vz = 0;
  puck.owner = -1;
  puck.x = Math.max(POST_L + 2, Math.min(POST_R - 2, puck.x));
  puck.z = (goal.z + goal.back) / 2;
  s.phase = 'goal';
  s.phaseT = K.GOAL_PAUSE;
}

// Where between the posts the puck went over the goal line in this step, or null
function crossingPoint(goal, from, to) {
  const wasInFront = (from.z - goal.z) * goal.dir >= 0;
  const isBehind = (to.z - goal.z) * goal.dir < 0;
  if (!wasInFront || !isBehind) {
    return null;
  }
  const x = from.x + (to.x - from.x) * ((goal.z - from.z) / (to.z - from.z));
  return isBetweenPosts(x) ? x : null;
}

// Returns true when the puck went over a goal line: it was a goal, or the goalie got it after all
function checkGoalLines(s, from) {
  for (const net of [0, 1]) {
    const x = crossingPoint(GOALS[net], from, s.puck);
    if (x !== null) {
      if (!tryLastScramble(s, net, x)) {
        scoreGoal(s, net);
      }
      return true;
    }
  }
  return false;
}

// ---- Boards and nets ----

function isAtPost(puck) {
  const isAtGoalLine = GOALS.some((goal) => Math.abs(puck.z - goal.z) < 4);
  return isAtGoalLine && [POST_L, POST_R].some((post) => Math.abs(puck.x - post) < 3);
}

function bouncePuck(s) {
  const { puck } = s;
  const speed = speedOf(puck);
  if (bounceOffBoards(puck, PUCK_RADIUS, K.PUCK_BOUNCE)) {
    puck.lift = 0;
    if (speed > 110) {
      addEvent(s, { t: 'boards', x: puck.x, z: puck.z });
    }
  }
  const { vx, vz } = puck;
  bounceOffNets(puck, PUCK_RADIUS, K.PUCK_BOUNCE, { isMouthOpen: true });
  const hasBounced = vx !== puck.vx || vz !== puck.vz;
  if (hasBounced && speed > 80) {
    addEvent(s, { t: isAtPost(puck) ? 'post' : 'boards', x: puck.x, z: puck.z });
  }
}

// ---- Who gets a loose puck ----

function letsPuckThrough(s, player) {
  const { puck } = s;
  if (player.i === puck.shooter && puck.shotT < puck.block) {
    return true; // it has just left his own stick
  }
  if (puck.shotT >= 0.8 || speedOf(puck) <= HARD_SHOT) {
    return false;
  }
  if (isFromTeam(s, player)) {
    // A teammate screening the goalie lets the shot through unless his stick is down for a tip
    return !player.deflect && (puck.kind === 'wrist' || puck.kind === 'slap');
  }
  return player.bot && puck.slipsPastBots;
}

function reachOf(s, player, speed, isPassToHim) {
  if (isPassToHim) {
    return K.FEED_R;
  }
  if (player.deflect) {
    return K.DEFLECT_R;
  }
  // A slow loose puck sticks to the blade from a little further away than a pass
  return speed < K.PICK_V && !s.puck.isPass ? K.PICK_R : K.REACH;
}

// How far the player is from the way the puck went in this step, or Infinity when out of reach
function distanceToPuck(s, player, from) {
  const { puck } = s;
  const speed = speedOf(puck);
  const isPassToHim = puck.isPass && isFromTeammate(s, player);
  let apart = distanceToSegment(bladeOf(player), from, puck);
  if (speed < 120 || isPassToHim) {
    // Skating over a slow loose puck, or into a pass, also picks it up
    apart = Math.min(apart, distanceToSegment(player, from, puck) - 1);
  }
  if (isPassToHim) {
    apart -= 6; // he gets it ahead of an opponent
  }
  return apart < reachOf(s, player, speed, isPassToHim) ? apart : Infinity;
}

function findReceiver(s, from) {
  let receiver = null;
  let closest = Infinity;
  for (const player of s.players) {
    if (player.stun > 0 || letsPuckThrough(s, player)) {
      continue;
    }
    const apart = distanceToPuck(s, player, from);
    if (apart < closest) {
      closest = apart;
      receiver = player;
    }
  }
  return receiver;
}

// ---- What the player who reaches it does ----

function tipPuck(s, player, speed) {
  const { puck } = s;
  const targetX = MID + (Math.random() * 2 - 1) * 7;
  const direction = toUnit(targetX - puck.x, GOALS[player.team].z - puck.z);
  const newSpeed = speed * 0.85;
  touchPuck(s, player.i);
  Object.assign(puck, {
    vx: direction.x * newSpeed,
    vz: direction.z * newSpeed,
    deflected: true,
    shooter: player.i,
    shotT: 0,
    block: 0.25,
    isPass: false,
    checked: [false, false],
    lift: Math.random() * 0.8,
    liftLength: 30,
    shotFromZ: puck.z,
  });
  addEvent(s, { t: 'deflect', p: player.i });
}

function receivePass(s, player) {
  player.passReceivedAt = s.t;
  player.passWidth = Math.abs(bladeOf(player).x - s.puck.passFromX);
  // A human holding the button as the pass arrives loads a one-timer
  if (!player.bot && player.heldFor >= 0) {
    player.windup = player.heldFor < 0.6 ? player.heldFor : -1;
    player.heldFor = -1;
  }
}

function catchPuck(s, player) {
  const { puck } = s;
  const fromTeammate = isFromTeammate(s, player);
  puck.owner = player.i;
  puck.isPass = false;
  touchPuck(s, player.i);
  if (fromTeammate && puck.kind === 'saucer') {
    puck.saucerAssist = true;
  }
  if (fromTeammate && ['pass', 'saucer'].includes(puck.kind) && puck.shotT < 2) {
    receivePass(s, player);
  } else {
    player.passReceivedAt = NEVER;
  }
}

// Too fast to catch: it bounces off him
function blockPuck(s, player) {
  const { puck } = s;
  puck.vx = puck.vx * 0.35 + (Math.random() - 0.5) * 80;
  puck.vz = puck.vz * 0.35 + (Math.random() - 0.5) * 80;
  puck.shooter = player.i;
  puck.shotT = 0;
  puck.block = 0.15;
  puck.isPass = false;
  touchPuck(s, player.i);
}

function playPuck(s, player) {
  const { puck } = s;
  const speed = speedOf(puck);
  const isPassToHim = puck.isPass && isFromTeammate(s, player) && speed < K.PASS_V + 60;
  const isOwnShot = puck.shooter === player.i;
  if (player.deflect && speed > K.DEFLECT_MIN && !isOwnShot && !isPassToHim) {
    tipPuck(s, player, speed); // a pass is caught, not tipped
  } else if (speed < K.PICK_V || isPassToHim) {
    catchPuck(s, player);
  } else {
    blockPuck(s, player);
  }
}

// ---- One step ----

function slidePuck(puck, dt) {
  puck.x += puck.vx * dt;
  puck.z += puck.vz * dt;
  if (puck.air > 0) {
    puck.air = Math.max(0, puck.air - dt);
    if (puck.air === 0) {
      slowDown(puck, 1.2, 0.1); // the saucer lands
    }
    return;
  }
  const isFreshShot = speedOf(puck) > 120 && puck.shotT < 1;
  slowDown(puck, isFreshShot ? K.PUCK_FRIC * 0.4 : K.PUCK_FRIC, dt);
}

export function updatePuck(s, dt) {
  const { puck } = s;
  puck.shotT += dt;
  if (puck.owner >= 0) {
    carryPuck(s, s.players[puck.owner], dt);
    return;
  }
  if (puck.frozen > 0) {
    puck.frozen -= dt;
    return;
  }
  const from = { x: puck.x, z: puck.z };
  slidePuck(puck, dt);
  if (checkGoalLines(s, from)) {
    return;
  }
  bouncePuck(s);
  if (puck.air > 0.08) {
    return; // a saucer in the air is out of reach
  }
  const receiver = findReceiver(s, from);
  if (receiver) {
    playPuck(s, receiver);
  }
}
