// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Starting and leaving games: against bots, and GnuTV where bots play each other.
// Online and hosted games start in net/.
import * as Sim from '../sim.js';
import { clearIce } from './graphics/effects.js';
import { cancelCountdown, startIntro } from './intro.js';
import { show } from './menus/screens.js';
import { closeStats } from './menus/stats-screen.js';
import { closeNet } from './net/online.js';
import { endReplay } from './replay.js';
import { useState } from './simulation.js';
import { game } from './state.js';
import { TEAM_DB } from './team-data.js';
import { applyTeams, chosenTeams } from './teams.js';

const DEFAULT_RULES = { ...Sim.K };

let teamsBeforeTv = null; // GnuTV borrows the teams; the player's own come back afterwards

function showWinLabel() {
  document.querySelector('#score .l').textContent = 'FIRST TO ' + Sim.K.WIN_GOALS;
}

// A server may play by rules of its own
export function useServerRules(rules) {
  Sim.applyRules(rules || {});
  showWinLabel();
}

export function useDefaultRules() {
  Object.assign(Sim.K, DEFAULT_RULES);
  showWinLabel();
}

// Everything the last game left behind goes away
export function setUpGame({ mode, mySlot, state }) {
  game.mode = mode;
  game.mySlot = mySlot;
  game.paused = false;
  useState(state);
  clearIce();
  closeStats();
}

function startGameWithIntro(mode, mySlot) {
  closeNet();
  useDefaultRules();
  setUpGame({ mode, mySlot, state: Sim.createState() });
  cancelCountdown();
  game.paused = true; // until the intro is over
  startIntro();
}

export function startLocal(name) {
  startGameWithIntro('local', 0);
  const [me] = game.state.players;
  me.bot = false;
  me.name = name;
}

const randomTeam = () => Math.floor(Math.random() * TEAM_DB.length);

// GnuTV: two random teams, all four skaters are bots, and the viewer just watches
export function startTV() {
  teamsBeforeTv = chosenTeams;
  const home = randomTeam();
  let away = randomTeam();
  while (away === home) {
    away = randomTeam();
  }
  applyTeams(home, away);
  startGameWithIntro('tv', -1);
}

// Back to the title screen, where bots play in the background
export function leaveGame(message) {
  if (teamsBeforeTv) {
    applyTeams(...teamsBeforeTv);
    teamsBeforeTv = null;
  }
  if (game.replay) {
    endReplay();
  }
  closeNet();
  cancelCountdown();
  useDefaultRules();
  setUpGame({ mode: 'attract', mySlot: -1, state: Sim.createState() });
  show('menu', message);
}
