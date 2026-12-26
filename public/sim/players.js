// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// The players in one step: their buttons, their movement and their collisions.
import { dash, dekeToOtherSide, startSpin, swing, tryBodyCheck } from './moves.js';
import { bounceOffBoards, bounceOffNets, slowDown } from './physics.js';
import { SKATE } from './poses.js';
import { GOALS, MID } from './rink.js';
import { K } from './rules.js';
import { passToTeammate, releaseButton, shoot } from './shooting.js';
import { skate } from './skating.js';
import { EMPTY, addEvent } from './state.js';

const PLAYER_RADIUS = 5;
const GOALIE_DISTANCE = 11; // a skater gets no closer to a goalie
const CALL_SECONDS = 1.3;

// ---- Input ----

// The inputs come from a browser, so a missing or odd number counts as 0
const readInput = (input = EMPTY) => ({
  ...input,
  mx: +input.mx || 0,
  mz: +input.mz || 0,
  ax: +input.ax || 0,
  az: +input.az || 0,
});

export function rememberButtons(player, input) {
  const { shoot: shootDown, pass, deke } = input || EMPTY;
  player.prev = { shoot: !!shootDown, pass: !!pass, deke: !!deke };
}

// ---- Buttons ----

// Counts how long a button is down. Returns the new time, and when the button goes up calls
// release(heldFor).
function holdButton(isDown, wasDown, heldFor, dt, release) {
  if (isDown && !wasDown) {
    return 0;
  }
  if (heldFor < 0) {
    return heldFor;
  }
  if (isDown) {
    return heldFor + dt;
  }
  release(heldFor);
  return -1;
}

function useDekeButtons(s, player, input) {
  if (player.dekeCd > 0) {
    return;
  }
  if (input.spin && player.spinT <= 0) {
    startSpin(s, player, input.spin > 0 ? 1 : -1);
  } else if (input.deke && !player.prev.deke) {
    dekeToOtherSide(s, player);
  }
}

function useButtonsWithPuck(s, player, input, dt) {
  useDekeButtons(s, player, input);
  const { prev, bot } = player;
  player.windup = holdButton(input.shoot, prev.shoot, player.windup, dt, (heldFor) => {
    if (bot) {
      shoot(s, player, heldFor);
    } else {
      releaseButton(s, player, heldFor);
    }
  });
  if (bot) {
    // Bots pass with a button of their own (they aim at the teammate themselves)
    const mayPass = input.pass || s.puck.owner === player.i;
    if (mayPass) {
      player.passWindup = holdButton(input.pass, prev.pass, player.passWindup, dt, (heldFor) => {
        passToTeammate(s, player, heldFor >= K.SAUCER_HOLD);
      });
    }
  }
  player.deflect = false;
  player.callPassT = 0;
  player.callShot = false;
  player.heldFor = -1;
}

function useBotButtons(s, player, input, teamHasPuck) {
  if (input.poke) {
    swing(s, player);
  }
  if (input.dash) {
    dash(s, player, input);
  }
  player.deflect = !!input.deflect;
  player.callShot = player.deflect && teamHasPuck; // bots in the slot ask for the shot too
}

// In front of the goal he attacks a human has his stick on the ice for a tip without any button,
// and his bot teammate shoots for it
function isAtNet(player) {
  const goal = GOALS[player.team];
  const depth = (player.z - goal.z) * goal.dir;
  return depth > 3 && depth < 36 && Math.abs(player.x - MID) < 24;
}

// The teammate has just shot; the player has nothing to press while the puck is on its way
function isTeammatesShot(s, player) {
  const { owner, shooter, shotT, kind } = s.puck;
  const isShot = kind !== 'pass' && kind !== 'saucer';
  const isTeammates =
    shooter >= 0 && shooter !== player.i && s.players[shooter].team === player.team;
  return owner < 0 && isTeammates && shotT < 1.2 && isShot;
}

// Without the puck a press is a call for a pass when the teammate has it. Otherwise it is a dash
// with the stick out (a poke check); a dash that runs into an opponent is a body check.
function useHumanButton(s, player, input, teamHasPuck, isTeamShot) {
  const isPressed = input.shoot && !player.prev.shoot;
  if (teamHasPuck) {
    if (isPressed) {
      player.callPassT = CALL_SECONDS;
      addEvent(s, { t: 'call', p: player.i, k: 'pass' });
    }
  } else if (!isTeamShot) {
    if (isPressed) {
      swing(s, player);
      dash(s, player, input);
    }
    player.callPassT = 0;
  }
  player.deflect = isAtNet(player);
  player.callShot = player.deflect && teamHasPuck;
}

function useButtonsWithoutPuck(s, player, input, dt) {
  const carrier = s.players[s.puck.owner];
  const teamHasPuck = !!carrier && carrier.team === player.team;
  player.windup = -1;
  player.passWindup = -1;
  if (player.bot) {
    useBotButtons(s, player, input, teamHasPuck);
  } else {
    useHumanButton(s, player, input, teamHasPuck, isTeammatesShot(s, player));
  }
  // Pressed as a pass arrives, the button loads a one-timer (a long hold before it does not)
  if (!input.shoot) {
    player.heldFor = -1;
  } else {
    player.heldFor = player.heldFor >= 0 ? player.heldFor + dt : 0;
  }
}

// ---- One player ----

const TIMERS = [
  'checkT',
  'checkCd',
  'dashT',
  'dashCd',
  'swingT',
  'swingCd',
  'dekeT',
  'dekeCd',
  'callPassT',
];

function runTimers(player, dt) {
  for (const timer of TIMERS) {
    player[timer] = Math.max(0, player[timer] - dt);
  }
}

// Knocked down: he slides on the ice and can do nothing
function slideStunned(player, dt) {
  player.stun -= dt;
  slowDown(player, 3, dt);
  Object.assign(player, {
    deflect: false,
    windup: -1,
    aimed: false,
    heldFor: -1,
    spinT: 0,
    dashT: 0,
  });
}

function keepOffGoalies(s, player) {
  for (const goalie of s.goalies) {
    const dx = player.x - goalie.x;
    const dz = player.z - goalie.z;
    const apart = Math.hypot(dx, dz);
    if (apart < GOALIE_DISTANCE && apart > 0) {
      player.x = goalie.x + (dx / apart) * GOALIE_DISTANCE;
      player.z = goalie.z + (dz / apart) * GOALIE_DISTANCE;
    }
  }
}

function movePlayer(s, player, input, dt, isPlayOn) {
  runTimers(player, dt);
  player.skate = SKATE.GLIDE;
  player.lean = 0;
  if (player.stun > 0) {
    slideStunned(player, dt);
  } else {
    skate(s, player, input, dt, isPlayOn);
    if (isPlayOn && s.puck.owner === player.i) {
      useButtonsWithPuck(s, player, input, dt);
    } else if (isPlayOn) {
      useButtonsWithoutPuck(s, player, input, dt);
    }
  }
  rememberButtons(player, input);
  player.x += player.vx * dt;
  player.z += player.vz * dt;
  bounceOffBoards(player, PLAYER_RADIUS, K.PLAYER_BOUNCE);
  bounceOffNets(player, PLAYER_RADIUS, K.PLAYER_BOUNCE);
  keepOffGoalies(s, player);
}

// ---- Collisions ----

function collide(s, a, b, isPlayOn) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const apart = Math.hypot(dx, dz);
  if (apart === 0 || apart >= PLAYER_RADIUS * 2) {
    return;
  }
  const nx = dx / apart; // from a to b
  const nz = dz / apart;
  const overlap = (PLAYER_RADIUS * 2 - apart) / 2;
  a.x -= nx * overlap;
  a.z -= nz * overlap;
  b.x += nx * overlap;
  b.z += nz * overlap;
  const separatingSpeed = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  const closingSpeed = -separatingSpeed;
  const isHard = isPlayOn && a.team !== b.team && closingSpeed > K.HIT_V;
  if (isHard && tryBodyCheck(s, a, b, nx, nz, closingSpeed)) {
    return;
  }
  if (closingSpeed > 0) {
    const push = closingSpeed * 0.6;
    a.vx -= nx * push;
    a.vz -= nz * push;
    b.vx += nx * push;
    b.vz += nz * push;
  }
}

// isPlayOn: false while a goal is being celebrated, when the buttons do nothing
export function movePlayers(s, inputs, dt, isPlayOn) {
  const { players } = s;
  for (const player of players) {
    movePlayer(s, player, readInput(inputs[player.i] || EMPTY), dt, isPlayOn);
  }
  players.forEach((player, slot) => {
    for (const other of players.slice(slot + 1)) {
      collide(s, player, other, isPlayOn);
    }
  });
}
