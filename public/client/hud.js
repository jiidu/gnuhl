// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Scoreboard, messages on the ice and the status line.
import { $, setText } from './dom.js';
import { host } from './net/host.js';
import { ping } from './net/online.js';
import { ownLook } from './own-player.js';
import { game } from './state.js';
import { CHAPTER_COUNT, story } from './story.js';
import { TEAMS, teamOf } from './teams.js';

const NUMBERS = [19, 7, 2, 11]; // the usual jersey numbers by slot

// The own player has the number he has chosen. A teammate who already had it takes the own
// player's usual one instead.
export function jerseyNumber(slot) {
  const { mySlot } = game;
  if (slot === mySlot) {
    return ownLook.number;
  }
  const isMate = mySlot >= 0 && teamOf(slot) === teamOf(mySlot);
  return isMate && NUMBERS[slot] === ownLook.number ? NUMBERS[mySlot] : NUMBERS[slot];
}

export function playerName(slot) {
  const name = game.view && game.view.n[slot];
  return name ? name.toUpperCase() : `${TEAMS[teamOf(slot)].team.abbr} #${jerseyNumber(slot)}`;
}

// ---- Scoreboard ----

export function updateScoreboard(view) {
  setText($('sc-home'), String(view.sc[0]));
  setText($('sc-away'), String(view.sc[1]));
  const seconds = Math.floor(view.c);
  const secondsPart = String(seconds % 60).padStart(2, '0');
  setText($('clock'), `${Math.floor(seconds / 60)}:${secondsPart}`);
}

// ---- Messages: a toast is a short shout, a banner is a big announcement ----

const TOAST_SECONDS = 1.1;
const BANNER_SECONDS = 2.6;

let toastSecondsLeft = 0;
let bannerSecondsLeft = 0;

export function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastSecondsLeft = TOAST_SECONDS;
}

export function banner(html, seconds = BANNER_SECONDS) {
  $('banner').innerHTML = html;
  $('banner').hidden = false;
  bannerSecondsLeft = seconds;
}

export function updateMessages(dt) {
  if (toastSecondsLeft > 0) {
    toastSecondsLeft -= dt;
    $('toast').hidden = toastSecondsLeft <= 0;
  }
  if (bannerSecondsLeft > 0) {
    bannerSecondsLeft -= dt;
    $('banner').hidden = bannerSecondsLeft <= 0;
  }
}

// ---- Status line ----

function statusText() {
  switch (game.mode) {
    case 'local':
      return story.isPlaying
        ? `STORY · GAME ${story.chapter + 1} OF ${CHAPTER_COUNT} · ESC = MENU`
        : 'VS BOTS · ESC = MENU';
    case 'tv':
      return 'GNUTV · BOTS VS BOTS · ESC = MENU';
    case 'host': {
      const players = host.peers.size === 1 ? 'PLAYER' : 'PLAYERS';
      return `HOSTING · CODE ${host.code} · ${host.peers.size} ${players} CONNECTED`;
    }
    case 'online': {
      const server = game.serverName ? game.serverName.toUpperCase().slice(0, 24) + ' · ' : '';
      return `${server}ROOM ${game.roomCode} · PING ${ping >= 0 ? ping + ' MS' : '–'}`;
    }
    default:
      return '';
  }
}

export function updateStatusLine() {
  const text = statusText();
  setText($('net'), text);
  $('net').hidden = !text;
}
