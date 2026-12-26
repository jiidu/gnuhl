// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// Bots: the input of a player that nobody controls.
//
// Bots make a decision every BOT_THINK seconds (±40 %) and hold it in between: human-like reaction
// time. While winding up a shot, holding a pass or finishing a deke they act every step, and a bot
// that has just got the puck reacts at once (that is what makes a one-timer).
import { toUnit } from '../geometry.js';
import { GOALS } from '../rink.js';
import { K, STEP_SECONDS } from '../rules.js';
import { teammateOf } from '../state.js';
import { isLaneOpen } from './lanes.js';
import { currentPlay } from './plays.js';
import { celebrate } from './steering.js';
import { playWithPuck, startPass } from './with-puck.js';
import { playWithoutPuck } from './without-puck.js';

const HANDLING_SPEED = 12; // radians per second of the blade's swing from side to side
const HANDLING_WIDTH = 5;

const newInput = () => ({
  mx: 0,
  mz: 0,
  shoot: false,
  pass: false,
  deke: false,
  deflect: false,
});

function decide(s, me) {
  const input = newInput();
  if (me.stun > 0 || s.phase === 'faceoff') {
    return input;
  }
  const bot = {
    me,
    ai: me.ai,
    mate: teammateOf(s, me),
    goal: GOALS[me.team], // the one it attacks
    ownGoal: GOALS[1 - me.team],
    play: null,
    input,
  };
  if (s.phase !== 'play') {
    celebrate(s, bot);
    return input;
  }
  bot.play = currentPlay(s, me);
  if (s.puck.owner === me.i) {
    playWithPuck(s, bot);
  } else {
    playWithoutPuck(s, bot);
  }
  return input;
}

// A human teammate called for the puck: always give it, at once. Saucer it if someone is in the
// lane.
function answerCall(s, me) {
  const { ai } = me;
  const mate = teammateOf(s, me);
  const isCalled = !mate.bot && mate.callPassT > 0 && mate.stun <= 0;
  if (s.phase !== 'play' || !isCalled || me.stun > 0 || ai.passT > 0) {
    return;
  }
  me.windup = -1;
  ai.windupT = -1;
  ai.coolT = 0;
  ai.dekeShotT = 0;
  mate.callPassT = 0;
  startPass(ai, !isLaneOpen(s, me, mate));
}

function lungeAtFake(me) {
  const { ai } = me;
  ai.fooledT -= STEP_SECONDS;
  const way = toUnit(ai.fakeX - me.x, ai.fakeZ - me.z);
  return { ...newInput(), mx: way.x, mz: way.z };
}

// The last decision holds for a while; its buttons are not pressed again
function repeatDecision(ai) {
  ai.coolT -= STEP_SECONDS;
  const { mx, mz, deflect } = ai.lastInput;
  return { ...newInput(), mx, mz, deflect };
}

function decideOrRepeat(s, me) {
  const { ai } = me;
  const isBusy = ai.windupT >= 0 || ai.passT > 0 || ai.dekeShotT > 0;
  if (ai.coolT > 0 && !isBusy && ai.lastInput) {
    return repeatDecision(ai);
  }
  const input = decide(s, me);
  ai.coolT = K.BOT_THINK * (0.6 + Math.random() * 0.8);
  ai.lastInput = input;
  return input;
}

// Stickhandling: the blade works the puck from side to side in front of the bot, only for show and
// to keep it away from sticks (a deke is a decision of its own)
function handlePuck(ai, input) {
  ai.handleT -= STEP_SECONDS;
  ai.handlePhase += STEP_SECONDS;
  const sideways = Math.sin(ai.handlePhase * HANDLING_SPEED) * HANDLING_WIDTH;
  input.ax = ai.handleFx * K.STICK - ai.handleFz * sideways;
  input.az = ai.handleFz * K.STICK + ai.handleFx * sideways;
}

export function botInput(s, slot) {
  const me = s.players[slot];
  const { ai } = me;
  const hasPuck = s.puck.owner === slot;
  ai.immuneT = Math.max(0, ai.immuneT - STEP_SECONDS);
  if (hasPuck && !ai.hadPuck) {
    ai.coolT = 0;
  }
  ai.hadPuck = hasPuck;
  if (hasPuck) {
    answerCall(s, me);
  }
  if (ai.fooledT > 0) {
    return lungeAtFake(me);
  }
  const input = decideOrRepeat(s, me);
  if (!hasPuck) {
    ai.handleT = 0;
  } else if (ai.handleT > 0 && ai.windupT < 0 && me.spinT <= 0) {
    handlePuck(ai, input);
  }
  return input;
}
