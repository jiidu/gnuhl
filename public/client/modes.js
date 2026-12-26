// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Starting games: against bots, and GnuTV where bots play each other.
import * as Sim from '../sim.js';
import { decals, face, marks } from './graphics/effects.js';
import { startIntro } from './intro.js';
import { closeNet } from './net/online.js';
import { game } from './state.js';
import { blankStats } from './stats.js';
import { TEAM_DB, applyTeams, teamSel } from './teams.js';

export const DEFAULT_RULES = Object.assign({}, Sim.K);

// Online and hosted games go on with the next game; the others go back to the menu
export const netGame = () => game.mode === 'online' || game.mode === 'host';

export const counted = () => game.mode === 'local' || game.mode === 'tv'; // modes with a countdown at every faceoff and a pause menu

export function setWinLabel() {
  const el = document.querySelector('#score .l');
  if (el) {
    el.textContent = 'FIRST TO ' + Sim.K.WIN_GOALS;
  }
}

export function startLocal(name) {
  closeNet();
  Object.assign(Sim.K, DEFAULT_RULES);
  setWinLabel();
  game.state = Sim.createState();
  game.prevSnap = game.curSnap = null;
  decals.length = 0;
  marks.length = 0;
  face.forEach((f) => {
    f.teeth = 0;
    f.bruise = false;
  });
  game.mySlot = 0;
  game.state.players[0].bot = false;
  game.state.players[0].name = name;
  game.mode = 'local';
  game.paused = true;
  game.hold = false;
  game.foDone = false;
  game.stats = blankStats();
  game.statsAt = -1;
  game.overInfo = null;
  startIntro();
}

// GnuTV: two random teams, all four skaters are bots, and the viewer just watches
export function startTV() {
  closeNet();
  Object.assign(Sim.K, DEFAULT_RULES);
  setWinLabel();
  game.tvBack = teamSel.slice();
  const a = (Math.random() * TEAM_DB.length) | 0;
  let b = a;
  while (b === a) {
    b = (Math.random() * TEAM_DB.length) | 0;
  }
  applyTeams(a, b);
  game.state = Sim.createState();
  game.prevSnap = game.curSnap = null;
  decals.length = 0;
  marks.length = 0;
  face.forEach((f) => {
    f.teeth = 0;
    f.bruise = false;
  });
  game.mySlot = -1;
  game.mode = 'tv';
  game.paused = true;
  game.hold = false;
  game.foDone = false;
  game.stats = blankStats();
  game.statsAt = -1;
  game.overInfo = null;
  startIntro();
}
