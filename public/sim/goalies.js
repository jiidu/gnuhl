// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// The goalies: they follow the puck, read the shots and make the saves, with the glove (left), the
// blocker (right) or a butterfly.
import { clamp, distance, pointAlong, shareAlong, speedOf } from './geometry.js';
import { POSE } from './poses.js';
import { GOALS, MID } from './rink.js';
import { K } from './rules.js';
import { addEvent } from './state.js';

const GLOVE_REACH = 8; // the hands are this far from the body
const CATCH_SECONDS = 0.6; // the puck stays in the glove
const SCRAMBLE_PENALTY = 0.12;

// ---- How likely a save is ----

// Players between the place of the shot and the goalie, close to him, block his view of the puck
function countScreens(s, goalie) {
  const { puck } = s;
  const from = { x: puck.shotFromX ?? puck.x, z: puck.shotFromZ };
  let screens = 0;
  for (const player of s.players) {
    const isNearNet = Math.abs(player.z - GOALS[goalie.goal].z) <= 38;
    if (player.i === puck.shooter || player.stun > 0 || !isNearNet) {
      continue;
    }
    const share = shareAlong(player, from, goalie);
    const isBetween = share >= 0.35 && share <= 0.97;
    if (isBetween && distance(pointAlong(from, goalie, share), player) < 8) {
      screens += player.team === goalie.team ? 0.5 : 1; // his own get in the way less
    }
  }
  return Math.min(2, screens);
}

// A clean shot that the goalie sees is nearly always saved
function cleanSaveChance(s, goalie, speed) {
  const { puck } = s;
  const far = Math.max(0, Math.abs(puck.shotFromZ - GOALS[goalie.goal].z) - 40);
  const cornerShare = Math.min(1, Math.max(0, Math.abs(puck.x - MID) - 3) / 5);
  let chance = K.SAVE_CLEAN + Math.min(0.035, (far / 40) * 0.035); // from far out he has time
  chance -= 0.05 * clamp((speed - 160) / 120, 0, 1); // a hard shot
  chance -= 0.04 * cornerShare * Math.max(0, 1 - far / 50); // by the post, from close in
  if (puck.lift > 0.5 && goalie.pose === POSE.BUTTERFLY) {
    chance -= 0.03; // top shelf over the butterfly
  }
  if (Math.abs(puck.x - goalie.x) < 2.5) {
    chance += 0.03; // right at him
  }
  return chance;
}

// A dangle, a tip-in, a one-timer and a screen each take a big bite out of the chance. Returns
// them too, for the goal announcement.
function saveChance(s, goalie, speed) {
  const { puck } = s;
  const beatenBy = [];
  let shareLeft = 1;
  if (goalie.fakeT > 0 || goalie.wasFaked > 0) {
    shareLeft *= 1 - K.DANGLE;
    beatenBy.push('dangle');
  }
  if (puck.deflected && puck.shotT < 0.35) {
    shareLeft *= 1 - K.TIP;
    beatenBy.push('tip');
  }
  if (puck.oneTimer > 0) {
    shareLeft *= 1 - K.ONE_T * puck.oneTimer;
    beatenBy.push('onetimer');
  }
  const screens = countScreens(s, goalie);
  if (screens) {
    shareLeft *= Math.pow(1 - K.SCREEN, screens);
    beatenBy.push('screen');
  }
  const chance = clamp(cleanSaveChance(s, goalie, speed) * shareLeft, 0.1, 0.985);
  return { chance, beatenBy };
}

// ---- Saves ----

// Which way a puck that he does not catch goes: away from the hand that stopped it
function reboundSide(pose) {
  if (pose === POSE.BLOCKER) {
    return 1;
  }
  if (pose === POSE.GLOVE) {
    return -1;
  }
  return Math.random() < 0.5 ? -1 : 1;
}

// penalty: how much harder than usual the save is. Returns true when he makes it.
function trySave(s, goalie, penalty = 0) {
  const { puck } = s;
  const speed = speedOf(puck);
  const { chance, beatenBy } = saveChance(s, goalie, speed);
  puck.beatenBy = beatenBy;
  if (Math.random() >= chance - penalty) {
    return false;
  }
  const how = goalie.pose || POSE.BUTTERFLY;
  const { shooter } = puck;
  Object.assign(puck, { shooter: -1, isPass: false, deflected: false, lift: 0 });
  if (how === POSE.GLOVE && speed < 330 && !penalty) {
    goalie.hold = CATCH_SECONDS;
    goalie.poseT = 0.7;
  } else {
    puck.vz = GOALS[goalie.goal].dir * (Math.abs(puck.vz) * 0.3 + 20);
    puck.vx = puck.vx * 0.3 + reboundSide(how) * (30 + Math.random() * 40);
  }
  addEvent(s, { t: 'save', goal: goalie.goal, how, shooter, spd: Math.round(speed) });
  return true;
}

// A puck that he never got a look at (jammed in from the side of the crease) is about to go over
// the line at x: one more chance along the goal line, if he is anywhere near it
export function tryLastScramble(s, net, x) {
  const goalie = s.goalies[net];
  const { puck } = s;
  const goalieX = goalie.fakeT > 0 ? goalie.fakeX : goalie.x;
  if (puck.checked[net] || goalie.hold > 0 || Math.abs(x - goalieX) >= 15) {
    return false;
  }
  puck.checked[net] = true;
  puck.x = x;
  puck.z = GOALS[net].z + GOALS[net].dir * 0.5;
  if (!trySave(s, goalie, SCRAMBLE_PENALTY)) {
    return false;
  }
  goalie.pose = POSE.BUTTERFLY;
  goalie.poseT = 0.5;
  return true;
}

// ---- Moving ----

// The puck is in the glove: hold it briefly, then toss it aside
function holdPuck(s, goalie, dt) {
  const { puck } = s;
  goalie.hold -= dt;
  Object.assign(puck, {
    x: goalie.x - GLOVE_REACH,
    z: goalie.z,
    vx: 0,
    vz: 0,
    owner: -1,
    frozen: 0.05,
  });
  if (goalie.hold <= 0) {
    puck.vx = -110;
    puck.vz = GOALS[goalie.goal].dir * 60;
    puck.frozen = 0;
    puck.checked[goalie.goal] = true;
  }
}

const isComing = (puck, goalie) => puck.vz * GOALS[goalie.goal].dir < 0;

// Where a shot will cross the goalie's line, or null when no shot is on its way to the net
function readShot(s, goalie) {
  const { puck } = s;
  const isShot = s.phase === 'play' && puck.owner < 0 && !puck.frozen && isComing(puck, goalie);
  if (!isShot || speedOf(puck) <= 75 || Math.abs(puck.z - goalie.z) >= 60) {
    return null;
  }
  const seconds = (goalie.z - puck.z) / puck.vz;
  const x = puck.x + puck.vx * seconds;
  return seconds > 0 && Math.abs(x - MID) < 17 ? x : null;
}

function poseFor(sideways) {
  if (Math.abs(sideways) < 3) {
    return POSE.BUTTERFLY;
  }
  return sideways < 0 ? POSE.GLOVE : POSE.BLOCKER;
}

function runTimers(goalie, dt) {
  goalie.fakeT = Math.max(0, goalie.fakeT - dt);
  goalie.fakeCd = Math.max(0, goalie.fakeCd - dt);
  goalie.wasFaked = goalie.fakeT > 0 ? 0.55 : Math.max(0, goalie.wasFaked - dt);
}

// Decides where across the ice he should be, and how quickly he goes there
function chooseSpot(s, goalie) {
  const shotX = readShot(s, goalie);
  if (goalie.fakeT > 0) {
    return { x: goalie.fakeX, hurry: shotX === null ? 1.6 : 1.4 }; // sliding the wrong way
  }
  if (shotX === null) {
    return { x: MID + clamp((s.puck.x - MID) * 0.25, -9, 9), hurry: 1 };
  }
  if (!goalie.pose || goalie.poseT < 0.1) {
    goalie.pose = poseFor(shotX - goalie.x);
    goalie.poseT = 0.5;
  }
  return { x: clamp(shotX, MID - 10, MID + 10), hurry: 1.4 };
}

// He comes out of the net a little as the puck gets closer
function moveGoalie(s, goalie, dt) {
  const goal = GOALS[goalie.goal];
  const { x, hurry } = chooseSpot(s, goalie);
  const toPuck = Math.abs(s.puck.z - goal.z);
  const out = toPuck < 90 ? 4 + Math.min(4, (90 - toPuck) / 22) : 3;
  const z = goal.z + goal.dir * out;
  const dx = x - goalie.x;
  const dz = z - goalie.z;
  const length = Math.hypot(dx, dz);
  const step = K.GOALIE_V * hurry * dt;
  if (length > step) {
    goalie.x += (dx / length) * step;
    goalie.z += (dz / length) * step;
  } else {
    goalie.x = x;
    goalie.z = z;
  }
}

// ---- One step ----

// From the body, the stretched-out hand or the pads, whichever is the closest
function distanceToSave(puck, goalie) {
  const toBody = distance(puck, goalie);
  if (goalie.pose === POSE.BUTTERFLY) {
    const isOnPads = Math.abs(puck.z - goalie.z) < 3 && Math.abs(puck.x - goalie.x) < 9;
    return isOnPads ? 0 : toBody;
  }
  if (goalie.pose === POSE.STANCE) {
    return toBody;
  }
  const side = goalie.pose === POSE.GLOVE ? -1 : 1;
  const hand = { x: goalie.x + side * GLOVE_REACH, z: goalie.z };
  return Math.min(toBody, distance(puck, hand) + 2);
}

function guardNet(s, goalie, wasComing, speed) {
  const { puck } = s;
  const net = goalie.goal;
  const toBody = distance(puck, goalie);
  if (wasComing && !puck.checked[net] && distanceToSave(puck, goalie) < 8) {
    puck.checked[net] = true;
    trySave(s, goalie);
  }
  // A slow puck at his feet: he clears it. After a catch `hold` stays a little below zero until
  // the next faceoff, so he does this only before his first catch.
  if (toBody < 7 && speed < 50 && !goalie.hold) {
    puck.vx = (puck.x < MID ? -1 : 1) * 125;
    puck.vz = GOALS[net].dir * 70;
    puck.checked[net] = true;
    puck.shooter = -1;
  }
  if (toBody > 20) {
    puck.checked[net] = false;
  }
}

export function updateGoalies(s, dt) {
  const { puck } = s;
  for (const goalie of s.goalies) {
    goalie.poseT = Math.max(0, goalie.poseT - dt);
    if (goalie.poseT <= 0) {
      goalie.pose = POSE.STANCE;
    }
    if (goalie.hold > 0) {
      holdPuck(s, goalie, dt);
      continue;
    }
    runTimers(goalie, dt);
    moveGoalie(s, goalie, dt);
    if (s.phase === 'play' && puck.owner < 0) {
      guardNet(s, goalie, isComing(puck, goalie), speedOf(puck));
    }
  }
}
