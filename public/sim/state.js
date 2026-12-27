// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// The state of a game: two skaters and a goalie on each side, and the puck.
//
// Names used in the state: x, z = place; vx, vz = velocity; fx, fz = the way a player faces (a
// vector of length 1); ...T = seconds left of something; ...Cd = seconds until it can be done again.
import { pickBotNames } from './bot-names.js';
import { cleanTactics } from './bots/tactics.js';
import { GOALS, L, MID } from './rink.js';

const FACEOFF_SECONDS = 1.2;
const GOALIE_DEPTH = 4; // how far in front of the goal line the goalie stands
const LONG_AGO = 9; // seconds, for "a shot long ago"
export const NEVER = -9; // a time before the start of the game

export const MIN_PUSH = 0.1; // a smaller push (mx, mz) does not move the player

// The input of a player who does nothing
export const EMPTY = {
  mx: 0, // where to skate
  mz: 0,
  ax: 0, // where the stick points, from the player; 0, 0 = nowhere
  az: 0,
  shoot: false,
  pass: false,
  deke: false,
  deflect: false,
};

// What a bot remembers between its decisions
const newMind = () => ({
  coolT: 0, // the last decision holds this long
  lastInput: null,
  hadPuck: false,
  gotPuckAt: -1, // game time, -1 = does not have it
  spot: '', // where it is on its way to help a human, a key of SPOTS in bots/tactics.js
  waitsForTip: false, // holds the puck until its human teammate is in front of the net
  windupT: -1, // holding the button for a shot
  passT: 0, // holding the button for a pass
  dekeShotT: 0, // time from the deke to the shot
  nextTrickAt: 0,
  willHit: false, // goes for the body instead of the puck
  // Stickhandling: moving the puck from side to side in front of (handleFx, handleFz)
  handleT: 0,
  handlePhase: 0,
  handleFx: 0,
  handleFz: 0,
  // Fooled by a deke: lunges at a wrong place
  fooledT: 0,
  immuneT: 0,
  fakeX: 0,
  fakeZ: 0,
});

function newPlayer(slot) {
  const team = slot < 2 ? 0 : 1;
  const forwards = team === 0 ? -1 : 1;
  return {
    i: slot,
    team,
    name: '',
    botName: '',
    bot: true,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    fx: 0,
    fz: forwards,
    prev: {}, // the buttons in the last step
    ai: newMind(),
    tactics: cleanTactics(null), // the usual ones; a game may give a bot others after createState
    helmet: true,
    stun: 0, // seconds left on the ice after a hit

    // How he skates, for the drawing
    skate: 0, // see SKATE in poses.js
    lean: 0, // -1, 0 or 1

    // The stick: the place of the blade from the player
    stickX: 0,
    stickZ: forwards * 7,
    side: 1, // forehand or backhand, 1 or -1
    bladeVX: 0,
    sweep: 0, // how far the blade has moved lately
    deflect: false, // the stick is on the ice for a tip
    aimed: false, // the player points the stick with a mouse or a thumb
    aimX: 0,
    aimZ: 0,
    aimLength: 0,

    // The button
    windup: -1, // seconds held with the puck, -1 = up
    passWindup: -1, // the same for a bot's pass button
    heldFor: -1, // seconds held without the puck
    callShot: false, // in front of the net, asking the teammate for a shot
    passReceivedAt: NEVER,
    passWidth: 0, // how far across the ice that pass came

    // Moves
    checkT: 0,
    checkCd: 0,
    dashT: 0,
    dashCd: 0,
    swingT: 0,
    swingCd: 0,
    dekeT: 0,
    dekeCd: 0,
    spinT: 0,
    spinDir: 1,
    spinFx: 0, // the way he faced when the spin began
    spinFz: 0,
  };
}

// How good the bots and the goalie of a team are: each number multiplies a rule, 1 = as it is.
// A game may give one team another skill after createState.
const newSkill = () => ({
  speed: 1, // BOT_SPEED
  thinking: 1, // BOT_THINK: less is faster
  stealing: 1, // BOT_STEAL
  goalie: 1, // the chance of a save
});

const newGoalie = (net) => ({
  team: 1 - net,
  goal: net, // the index of the net he guards
  x: MID,
  z: GOALS[net].z + GOALS[net].dir * GOALIE_DEPTH,
  pose: 0, // see POSE in poses.js
  poseT: 0,
  hold: 0, // seconds left with the puck in the glove
  fakeT: 0, // sliding to fakeX after a deke
  fakeX: 0,
  fakeCd: 0,
  wasFaked: 0, // seconds left until he has recovered from it
});

const newPuck = () => ({
  x: MID,
  z: L / 2,
  vx: 0,
  vz: 0,
  owner: -1, // the slot of the player who has it
  touches: [], // the last three players on it, the latest first
  frozen: 0, // seconds left in the goalie's glove
  air: 0, // seconds left in the air, and the length of the whole flight
  airT: 0,

  // The last shot or pass
  kind: '', // 'pass', 'saucer', 'wrist' or 'slap'
  shooter: -1,
  shotT: LONG_AGO, // seconds since it
  block: 0, // the shooter cannot touch it again before this
  isPass: false,
  saucerAssist: false,
  deflected: false,
  checked: [false, false], // the goalie of each net has had his chance
  lift: 0, // how high a shot rises, 0..1, over `liftLength` units from shotFromZ
  liftLength: 1,
  shotFromZ: 0,
});

// Things that only a shot or a pass sets; they stay over a faceoff
const noShotYet = () => ({
  shotFromX: null,
  passFromX: 0,
  oneTimer: 0, // how hard a one-timer it was for the goalie, 0..1
  slipsPastBots: false,
  beatenBy: [], // what made the save harder, see saveChance
});

export function createState() {
  const s = {
    t: 0,
    clock: 0, // playing time
    phase: 'faceoff', // 'faceoff', 'play', 'goal' or 'over'
    phaseT: FACEOFF_SECONDS,
    score: [0, 0],
    lastGoal: -1, // the team that scored it
    winner: -1,
    plays: [null, null], // the set play of each team, see bot-plays.js
    events: [], // what has happened; whoever runs the game empties this
    // An online room also sets countdown (the length of a faceoff) and overTime (the break
    // between games)
    players: [0, 1, 2, 3].map(newPlayer),
    goalies: [0, 1].map(newGoalie),
    skills: [newSkill(), newSkill()], // by team
    puck: { ...newPuck(), ...noShotYet() },
  };
  const names = pickBotNames(s.players.length);
  s.players.forEach((player, slot) => {
    player.botName = names[slot];
  });
  faceoff(s);
  return s;
}

function placeForFaceoff(player) {
  const isLeft = player.i % 2 === 0;
  const forwards = player.team === 0 ? -1 : 1;
  Object.assign(player, {
    helmet: true, // helmets go back on at every stoppage
    x: isLeft ? MID - 23 : MID + 23,
    z: L / 2 - forwards * 16,
    vx: 0,
    vz: 0,
    fx: 0,
    fz: forwards,
    stun: 0,
    windup: -1,
    checkT: 0,
    deflect: false,
    spinT: 0,
  });
  player.ai.windupT = -1;
}

export function faceoff(s) {
  s.players.forEach(placeForFaceoff);
  for (const goalie of s.goalies) {
    const { x, z } = newGoalie(goalie.goal);
    Object.assign(goalie, { x, z, pose: 0, poseT: 0, hold: 0 });
  }
  Object.assign(s.puck, newPuck());
  // An online room holds every faceoff for the 3-2-1; in a local game the browser counts
  s.phase = 'faceoff';
  s.phaseT = s.countdown || FACEOFF_SECONDS;
}

export function addEvent(s, event) {
  s.events.push(event);
}

export const teammateOf = (s, player) => s.players[player.i ^ 1]; // 0 and 1, 2 and 3

export const opponentsOf = (s, player) => s.players.filter((other) => other.team !== player.team);

// The place of the blade; it is stretched out a little for a tip
export function bladeOf(player) {
  const reach = player.deflect ? 2 : 0;
  return {
    x: player.x + player.stickX + player.fx * reach,
    z: player.z + player.stickZ + player.fz * reach,
  };
}
