// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Online play: the connection to a server or to a host, and its messages.
import * as Sim from '../../sim.js';
import { $, esc } from '../dom.js';
import { handleEvent } from '../events.js';
import { banner, hud, toast } from '../hud.js';
import { clearNetCountdown } from '../intro.js';
import { hideMenu, showMenu } from '../menus/screens.js';
import { DEFAULT_RULES, setWinLabel } from '../modes.js';
import { game } from '../state.js';
import { blankStats } from '../stats.js';
import { TEAMS } from '../teams.js';
import { stopHost } from './host.js';

export let snaps = [];

export let ping = -1;

let serverMsg = '';

export function closeNet() {
  if (game.ws) {
    game.ws.onclose = null;
    game.ws.close();
    game.ws = null;
  }
  snaps = [];
  ping = -1;
  stopHost();
  clearNetCountdown();
}

// base: the server's ws:// or wss:// address; by default the server this page came from
export function startOnline(name, code, base, pw) {
  closeNet();
  game.roomCode = code;
  hud.status.textContent = 'Connecting to room ' + code + '…';
  const here = !base;
  base = base || (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
  pw = pw ?? $('pw').value;
  try {
    game.ws = new WebSocket(
      base +
        '/ws?v=' +
        Sim.PROTOCOL +
        '&room=' +
        encodeURIComponent(code) +
        '&name=' +
        encodeURIComponent(name) +
        (pw ? '&pw=' + encodeURIComponent(pw) : ''),
    );
  } catch (e) {
    netFail(here);
    return;
  }
  attachNet(here, code);
}

// The same messages arrive over a server's WebSocket or a host's WebRTC channel (ws is either)
export function attachNet(here, code) {
  let opened = false;
  game.ws.onopen = () => {
    opened = true;
  };
  game.ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.t === 'welcome') {
      game.mySlot = m.slot;
      game.mode = 'online';
      game.paused = false;
      hideMenu();
      Sim.applyRules(m.rules || {});
      setWinLabel();
      game.serverName = m.server || '';
      if (m.motd) {
        banner('<b>' + esc(game.serverName || 'SERVER') + '</b><span>' + esc(m.motd) + '</span>');
      }
      if (here) {
        window.history.replaceState(null, '', '?room=' + encodeURIComponent(code));
      }
      game.stats = blankStats();
      game.statsAt = -1;
      game.overInfo = null;
      toast(m.slot >= 0 ? 'YOU PLAY FOR ' + TEAMS[m.slot < 2 ? 0 : 1].team.abbr : 'SPECTATING');
    } else if (m.t === 's') {
      snaps.push({ at: performance.now(), s: m.s });
      if (snaps.length > 40) {
        snaps.shift();
      }
      if (m.e) {
        for (const e of m.e) {
          handleEvent(e);
        }
      }
    } else if (m.t === 'slot') {
      // A player left and this spectator takes their place
      game.mySlot = m.slot;
      toast('YOU PLAY FOR ' + TEAMS[m.slot < 2 ? 0 : 1].team.abbr);
    } else if (m.t === 'pong') {
      ping = Math.round(performance.now() - m.ts);
    } else if (m.t === 'say') {
      banner('<b>SERVER</b><span>' + esc(m.text) + '</span>');
    } else if (m.t === 'error' || m.t === 'kicked') {
      serverMsg = m.text || '';
    }
  };
  game.ws.onerror = () => {
    if (!opened) {
      netFail(here);
    }
  };
  game.ws.onclose = () => {
    const why = serverMsg;
    serverMsg = '';
    if (why) {
      closeNet();
      game.mode = 'attract';
      game.mySlot = -1;
      Object.assign(Sim.K, DEFAULT_RULES);
      setWinLabel();
      showMenu(why);
      return;
    }
    if (opened) {
      game.mode = 'attract';
      game.mySlot = -1;
      Object.assign(Sim.K, DEFAULT_RULES);
      setWinLabel();
      showMenu('Lost connection to the server.');
    } else {
      netFail(here);
    }
  };
}

function netFail(here) {
  closeNet();
  game.mode = 'attract';
  game.mySlot = -1;
  showMenu(
    here
      ? 'Online play needs the game server. Start it with npm start and open http://localhost:3000 (see the README). Playing against bots works without a server.'
      : 'Could not connect to the server. It may be down or full; try another one.',
  );
}
