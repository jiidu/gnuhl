// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Scoreboard, messages on the ice and the status line.
import * as Sim from '../sim.js';
import { crowdBed } from './audio/crowd-sounds.js';
import { $ } from './dom.js';
import { tickIntro } from './intro.js';
import { screen } from './menus/screens.js';
import { netGame } from './modes.js';
import { host } from './net/host.js';
import { ping } from './net/online.js';
import { game } from './state.js';
import { netBreak, showStats, statsDone } from './stats.js';
import { NUMS, TEAMS } from './teams.js';

export const hud = {
  home: $('sc-home'),
  away: $('sc-away'),
  clock: $('clock'),
  net: $('net'),
  banner: $('banner'),
  toast: $('toast'),
  status: $('status'),
};

const cache = {};

export function setText(el, k, val) {
  if (cache[k] !== val) {
    cache[k] = val;
    el.textContent = val;
  }
}

let toastT = 0;
let bannerT = 0;

export function toast(msg) {
  hud.toast.textContent = msg;
  hud.toast.hidden = false;
  toastT = 1.1;
}

export function banner(html, seconds = 2.6) {
  hud.banner.innerHTML = html;
  hud.banner.hidden = false;
  bannerT = seconds;
}

export function pname(i) {
  const n = game.lastView && game.lastView.n[i];
  if (n) {
    return n.toUpperCase();
  }
  return TEAMS[i < 2 ? 0 : 1].team.abbr + ' #' + NUMS[i];
}

export function updateHud(v, dt) {
  setText(hud.home, 'h', String(v.sc[0]));
  setText(hud.away, 'a', String(v.sc[1]));
  const c = Math.floor(v.c);
  const mm = (c / 60) | 0;
  const ss = c % 60;
  setText(hud.clock, 'c', mm + ':' + String(ss).padStart(2, '0'));
  if (toastT > 0 && (toastT -= dt) <= 0) {
    hud.toast.hidden = true;
  }
  if (bannerT > 0 && (bannerT -= dt) <= 0) {
    hud.banner.hidden = true;
  }
  tickIntro(dt);
  if (game.statsAt > 0 && game.time >= game.statsAt) {
    showStats();
  }
  netBreak(v);
  if (screen === 'stats' && game.statsAuto > 0) {
    game.statsAuto -= dt;
    $('stats-auto').textContent =
      (netGame() ? 'NEXT GAME IN ' : 'BACK TO THE MENU IN ') + Math.ceil(game.statsAuto);
    if (game.statsAuto <= 0) {
      statsDone();
    }
  }
  // Crowd murmur: louder when the puck is near a net, during goals and at the end of a game
  let crowdLevel = 0;
  if (game.mode !== 'attract' && !screen) {
    const dz = Math.min(Math.abs(v.pk[1] - Sim.GOALS[0].z), Math.abs(v.pk[1] - Sim.GOALS[1].z));
    crowdLevel =
      0.022 +
      0.04 * Math.max(0, 1 - dz / 70) +
      (v.ph === 'goal' ? 0.03 : 0) +
      (v.ph === 'over' ? 0.05 : 0);
  } else if (screen === 'pause' || screen === 'stats') {
    crowdLevel = 0.012;
  }
  crowdBed(crowdLevel);
  let net = '';
  if (game.mode === 'online') {
    net =
      (game.serverName ? game.serverName.toUpperCase().slice(0, 24) + ' · ' : '') +
      'ROOM ' +
      game.roomCode +
      ' · PING ' +
      (ping >= 0 ? ping + ' MS' : '–');
  } else if (game.mode === 'local') {
    net = 'VS BOTS · ESC = MENU';
  } else if (game.mode === 'host') {
    net =
      'HOSTING · CODE ' +
      host.code +
      ' · ' +
      host.peers.size +
      (host.peers.size === 1 ? ' PLAYER' : ' PLAYERS') +
      ' CONNECTED';
  } else if (game.mode === 'tv') {
    net = 'GNUTV · BOTS VS BOTS · ESC = MENU';
  }
  setText(hud.net, 'n', net);
  hud.net.hidden = !net;
}
