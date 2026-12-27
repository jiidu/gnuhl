// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// Set plays for two bots in the attacking zone. In all of them the first bot is the one that
// carried the puck in, and the second is its partner.
import { MID } from '../rink.js';
import { teammateOf } from '../state.js';

export const PLAY = {
  // The first drives down one wing, the second sneaks into the far slot; a cross-ice pass, and the
  // second one-times it
  CROSS: 'cross',
  // The first feeds the second at the blue line and goes to the net; the second shoots for the tip
  // or through the screen
  POINT: 'point',
  // The first gives it to the second on the half wall and cuts to the back door; the second gives
  // it right back
  GIVE_AND_GO: 'givego',
  // The first takes it below the goal line, the second waits in the slot for the pass-out one-timer
  BEHIND: 'behind',
  // The first drives the net and dekes the goalie; the second crashes the far post for the rebound
  DANGLE: 'dangle',
};
const BOT_PLAYS = Object.values(PLAY);
export const WITH_HUMAN = 'human'; // one of the two is a human: no set play

const LONGEST_PLAY = 9; // seconds

function startPlay(s, carrier) {
  const mate = teammateOf(s, carrier);
  const areBots = mate.bot && carrier.bot;
  return {
    kind: areBots ? BOT_PLAYS[Math.floor(Math.random() * BOT_PLAYS.length)] : WITH_HUMAN,
    first: carrier.i,
    second: mate.i,
    startedAt: s.t,
    passes: 0,
    isReturned: false, // with a human: the bot has passed it back in the attacking zone
    side: carrier.x < MID ? -1 : 1, // the wing it goes down
  };
}

// The play that the player's team is running, or null. A play ends when the other team touches the
// puck, and a new one starts when somebody of the team has it.
export function currentPlay(s, { team }) {
  const { puck, players, plays } = s;
  const [lastTouch] = puck.touches;
  const hasTouchedLast = lastTouch !== undefined && players[lastTouch].team === team;
  if (plays[team] && (!hasTouchedLast || s.t - plays[team].startedAt > LONGEST_PLAY)) {
    plays[team] = null;
  }
  const carrier = players[puck.owner];
  if (!plays[team] && carrier && carrier.team === team) {
    plays[team] = startPlay(s, carrier);
  }
  return plays[team];
}

// A spot in the attacking zone: `wide` to the side from the middle, `depth` out from the goal line
export const spotAt = (goal, side, wide, depth) => ({
  x: MID + side * wide,
  z: goal.z + goal.dir * depth,
});
