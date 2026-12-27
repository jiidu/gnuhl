// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Starting and leaving games: against bots, and GnuTV where bots play each other.
// Online and hosted games start in net/.
import * as Sim from '../sim.js';
import { clearIce } from './graphics/effects.js';
import { cancelCountdown, startIntro } from './intro.js';
import { show } from './menus/screens.js';
import { closeStats } from './menus/stats-screen.js';
import { closeNet } from './net/online.js';
import { teammateName } from './own-player.js';
import { endReplay } from './replay.js';
import { useState } from './simulation.js';
import { game, teammateSlot } from './state.js';
import { chapterAt, opponentSkill, story } from './story.js';
import { tactics } from './tactics.js';
import { TEAM_DB } from './team-data.js';
import { applyTeams, chosenTeams } from './teams.js';

const DEFAULT_RULES = { ...Sim.K };

// GnuTV and the story choose the teams themselves; the player's own choice comes back
// on the title screen
let borrowedTeams = null;

export function borrowTeams(home, away) {
  borrowedTeams ??= chosenTeams;
  applyTeams(home, away);
}

export function returnTeams() {
  if (borrowedTeams) {
    applyTeams(...borrowedTeams);
    borrowedTeams = null;
  }
}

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

// The names and the teammate's tactics, at the start of a game or changed in the middle of it. The
// looks need nothing: they are read for every frame.
export function usePlayersInGame(name) {
  const me = game.state.players[game.mySlot];
  const teammate = game.state.players[teammateSlot(game.mySlot)];
  me.name = name;
  teammate.botName = teammateName() || teammate.botName;
  teammate.tactics = { ...tactics };
}

export function startLocal(name) {
  startGameWithIntro('local', 0);
  game.state.players[game.mySlot].bot = false;
  usePlayersInGame(name);
}

// The next chapter of the story: a game against a team that is a little better than the last one
export function startStoryGame(name) {
  story.chapter = story.wins;
  borrowTeams(story.team, chapterAt(story.chapter).team);
  startLocal(name);
  game.state.skills[1] = opponentSkill(story.chapter);
  story.isPlaying = true;
}

const randomTeam = () => Math.floor(Math.random() * TEAM_DB.length);

// GnuTV: two random teams, all four skaters are bots, and the viewer just watches
export function startTV() {
  const home = randomTeam();
  let away = randomTeam();
  while (away === home) {
    away = randomTeam();
  }
  borrowTeams(home, away);
  startGameWithIntro('tv', -1);
}

// Back to the title screen (or to the story), where bots play in the background
export function leaveGame(message) {
  if (game.replay) {
    endReplay();
  }
  closeNet();
  cancelCountdown();
  useDefaultRules();
  setUpGame({ mode: 'attract', mySlot: -1, state: Sim.createState() });
  const next = story.isPlaying ? 'story' : 'menu';
  story.isPlaying = false;
  show(next, message);
}
