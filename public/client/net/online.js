// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Online play: the connection to a server or to a host, and its messages.
import * as Sim from '../../sim.js';
import { $, escapeHtml } from '../dom.js';
import { handleEvent } from '../events.js';
import { banner, toast } from '../hud.js';
import { cancelCountdown } from '../intro.js';
import { forgetLooks, useLooks } from '../looks.js';
import { hideScreens } from '../menus/screens.js';
import { closeStats } from '../menus/stats-screen.js';
import { leaveGame, useServerRules } from '../modes.js';
import { lookToSend } from '../own-player.js';
import { game } from '../state.js';
import { TEAMS, teamOf } from '../teams.js';
import { stopHost } from './host.js';
import { sendJson } from './peer.js';
import { addSnapshot, clearSnapshots } from './snapshots.js';

const INPUT_GAP_MS = 15; // at most this often, whatever the screen's refresh rate is
const PING_SECONDS = 2;

const NEEDS_SERVER =
  'Online play needs the game server. Start it with npm start and open http://localhost:3000 (see the README). Playing against bots works without a server.';
const NO_CONNECTION = 'Could not connect to the server. It may be down or full; try another one.';
const CONNECTION_LOST = 'Lost connection to the server.';

export let ping = -1; // in milliseconds, -1 before the first answer

let lastInputAt = 0;
let nextPingIn = 0;

export function closeNet() {
  if (game.socket) {
    game.socket.onclose = null;
    game.socket.close();
    game.socket = null;
  }
  clearSnapshots();
  forgetLooks();
  ping = -1;
  stopHost();
}

// The WebSocket address of the server this page came from
export const ownServer = () =>
  (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;

// server: a ws:// or wss:// address, or nothing for the server this page came from
export function startOnline({ name, room, server, password }) {
  closeNet();
  game.roomCode = room;
  $('status').textContent = 'Connecting to room ' + room + '…';
  const query = new URLSearchParams({
    v: Sim.PROTOCOL,
    room,
    name,
    look: JSON.stringify(lookToSend()),
  });
  if (password) {
    query.set('pw', password);
  }
  let socket;
  try {
    socket = new WebSocket(`${server || ownServer()}/ws?${query}`);
  } catch {
    leaveGame(server ? NO_CONNECTION : NEEDS_SERVER);
    return;
  }
  attachSocket(socket, {
    failure: server ? NO_CONNECTION : NEEDS_SERVER,
    onWelcome: () => {
      if (!server) {
        history.replaceState(null, '', '?room=' + encodeURIComponent(room)); // a link to share
      }
    },
  });
}

function takeSlot(slot) {
  game.mySlot = slot;
  toast(slot >= 0 ? 'YOU PLAY FOR ' + TEAMS[teamOf(slot)].team.abbr : 'SPECTATING');
}

function startPlaying(welcome) {
  game.mode = 'online';
  game.paused = false;
  game.serverName = welcome.server || '';
  hideScreens();
  useServerRules(welcome.rules);
  closeStats();
  cancelCountdown();
  if (welcome.motd) {
    const server = escapeHtml(game.serverName || 'SERVER');
    banner(`<b>${server}</b><span>${escapeHtml(welcome.motd)}</span>`);
  }
  takeSlot(welcome.slot);
}

// The same messages arrive over a server's WebSocket or a host's data channel (socket is either).
// failure: what to say when the connection never opens.
export function attachSocket(socket, { failure = NO_CONNECTION, onWelcome } = {}) {
  game.socket = socket;
  let opened = false;
  let reason = ''; // why the server closes the connection, if it said

  const handlers = {
    welcome(message) {
      startPlaying(message);
      onWelcome?.();
    },
    s(message) {
      addSnapshot(message.s);
      message.e?.forEach(handleEvent);
    },
    looks: (message) => useLooks(message.looks),
    // A player left and this spectator takes their place
    slot: (message) => takeSlot(message.slot),
    pong(message) {
      ping = Math.round(performance.now() - message.ts);
    },
    say: (message) => banner(`<b>SERVER</b><span>${escapeHtml(message.text)}</span>`),
    error(message) {
      reason = message.text || '';
    },
    kicked(message) {
      reason = message.text || '';
    },
  };

  socket.onopen = () => {
    opened = true;
  };
  socket.onmessage = (e) => {
    const message = JSON.parse(e.data);
    handlers[message.t]?.(message);
  };
  socket.onerror = () => {
    if (!opened) {
      leaveGame(failure);
    }
  };
  socket.onclose = () => leaveGame(reason || (opened ? CONNECTION_LOST : failure));
}

// takeInput() is called only when there is something to send, so no tap gets lost in between
export function sendInput(now, dt, takeInput) {
  if (!game.socket || game.socket.readyState !== WebSocket.OPEN) {
    return;
  }
  if (now - lastInputAt > INPUT_GAP_MS) {
    sendJson(game.socket, { t: 'in', i: takeInput() });
    lastInputAt = now;
  }
  nextPingIn -= dt;
  if (nextPingIn <= 0) {
    sendJson(game.socket, { t: 'ping', ts: performance.now() });
    nextPingIn = PING_SECONDS;
  }
}
