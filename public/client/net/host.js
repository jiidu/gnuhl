// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Hosted games (HOST): the game runs in the host's browser. It runs a room (room.js, the same code
// as the server) and players connect to it directly over WebRTC.
import * as Room from '../../room.js';
import * as Sim from '../../sim.js';
import { $, escapeHtml } from '../dom.js';
import { banner, toast } from '../hud.js';
import { takeInput } from '../input/input.js';
import { hideScreens } from '../menus/screens.js';
import { leaveGame, setUpGame, useDefaultRules } from '../modes.js';
import { advanceSimulation, dropUnplayedTime } from '../simulation.js';
import { game } from '../state.js';
import { closeNet } from './online.js';
import { openPeer, openSignaling, parseMessage, sendJson } from './peer.js';

const MAX_SPECTATORS = 8;
const JOIN_TIMEOUT_MS = 20000;
const REFUSAL_MS = 300; // the refusal gets this long to arrive before the connection closes
const MAX_MESSAGE_LENGTH = 2048;
const MAX_MESSAGES_PER_SECOND = 120; // a normal player sends about 60 inputs a second
const INFO_GAP_MS = 30000; // how often the server list gets the player count
const TICK_MS = 8;
const MAX_CATCH_UP_SECONDS = 0.25;

const LIST_UNREACHABLE = 'Could not reach the server list, so the game cannot be opened.';

export const host = {
  room: null,
  me: null, // the host's own client in the room
  signaling: null, // the connection to the server list
  peers: new Map(), // players by id, also those still connecting
  code: '',
  name: '',
  password: '',
  nextInfoAt: 0,
};

// ---- Opening and closing the game ----

export function startHost(playerName, gameName, password) {
  closeNet();
  useDefaultRules();
  $('status').textContent = 'Opening your game…';
  host.room = Room.create('HOST');
  host.name = gameName;
  host.password = password;
  host.code = '';
  host.me = { name: playerName, slot: -1, send() {}, isOpen: () => true };
  Room.join(host.room, host.me, MAX_SPECTATORS);
  const query = new URLSearchParams({
    name: gameName,
    version: Sim.VERSION,
    protocol: Sim.PROTOCOL,
    pw: password ? '1' : '0',
  });
  try {
    host.signaling = openSignaling('/host?' + query);
  } catch {
    leaveGame(LIST_UNREACHABLE);
    return;
  }
  host.signaling.onmessage = (e) => handleSignalingMessage(parseMessage(e.data));
  host.signaling.onclose = handleSignalingLost;
}

function handleSignalingMessage(message) {
  const peer = host.peers.get(message?.peer);
  switch (message?.t) {
    case 'hosted':
      startPlaying(message.code);
      break;
    case 'peer':
      addPeer(message.peer);
      break;
    case 'signal':
      peer?.setup.receive(message.data);
      break;
    case 'peer-left':
      // Players leave the server list as soon as they are connected, perhaps before their first
      // message has arrived here, so this means "gave up" only when there is no connection
      if (peer && peer.setup.connection.connectionState !== 'connected') {
        dropPeer(peer);
      }
      break;
  }
}

function handleSignalingLost() {
  host.signaling = null;
  if (game.mode === 'host') {
    banner('<b>SERVER LIST LOST</b><span>THE GAME GOES ON, BUT NEW PLAYERS CANNOT JOIN</span>');
  } else {
    leaveGame(LIST_UNREACHABLE);
  }
}

// The game is on the list: start playing at once, bots fill the other places until players join
function startPlaying(code) {
  host.code = code;
  host.nextInfoAt = 0;
  setUpGame({ mode: 'host', mySlot: host.me.slot, state: host.room.state });
  dropUnplayedTime();
  lastTickAt = performance.now();
  ticker.start();
  game.serverName = host.name;
  hideScreens();
  banner(
    `<b>YOU ARE HOSTING</b><span>${escapeHtml(host.name)}</span>` +
      `<span class="y">CODE ${escapeHtml(code)}</span><span class="g">KEEP THIS TAB OPEN</span>`,
  );
}

export function stopHost() {
  if (!host.room) {
    return;
  }
  ticker.stop();
  if (host.signaling) {
    host.signaling.onclose = null;
    host.signaling.close();
    host.signaling = null;
  }
  const peers = [...host.peers.values()];
  host.peers.clear(); // first, so that closing a connection does not announce a player who left
  peers.forEach(closePeer);
  host.room = null;
  host.me = null;
}

// ---- Players ----

// A player asks to join: open a connection with a data channel and send them an offer
function addPeer(id) {
  if (!host.room) {
    return;
  }
  const setup = openPeer((data) => sendJson(host.signaling, { t: 'signal', peer: id, data }));
  const channel = setup.connection.createDataChannel('game');
  const peer = { id, setup, channel, client: null, messages: 0, secondStartedAt: 0 };
  host.peers.set(id, peer);
  setup.connection.onconnectionstatechange = () => {
    if (['failed', 'closed'].includes(setup.connection.connectionState)) {
      dropPeer(peer);
    }
  };
  channel.onmessage = (e) => handlePeerText(peer, e.data);
  channel.onclose = () => dropPeer(peer);
  setup.offer().catch(() => dropPeer(peer));
  setTimeout(() => {
    if (!peer.client) {
      dropPeer(peer); // never got through
    }
  }, JOIN_TIMEOUT_MS);
}

function isFlooding(peer) {
  const now = performance.now();
  if (now - peer.secondStartedAt >= 1000) {
    peer.secondStartedAt = now;
    peer.messages = 0;
  }
  peer.messages++;
  return peer.messages > MAX_MESSAGES_PER_SECOND;
}

function handlePeerText(peer, text) {
  if (typeof text !== 'string' || text.length > MAX_MESSAGE_LENGTH || !host.room) {
    return;
  }
  if (isFlooding(peer)) {
    return;
  }
  const message = parseMessage(text);
  if (!message) {
    return;
  }
  if (!peer.client) {
    // The first message says who they are
    if (message.t === 'hello') {
      welcomePeer(peer, message);
    }
  } else if (message.t === 'in') {
    Room.input(host.room, peer.client, message.i);
  } else if (message.t === 'ping' && Number.isFinite(message.ts)) {
    sendJson(peer.channel, { t: 'pong', ts: message.ts });
  }
}

function refusePeer(peer, reason) {
  sendJson(peer.channel, { t: 'error', text: reason });
  setTimeout(() => dropPeer(peer), REFUSAL_MS);
}

function welcomePeer(peer, hello) {
  if (hello.v !== Sim.PROTOCOL) {
    refusePeer(peer, 'This game runs a different version of GnuHL. Reload the page.');
    return;
  }
  if (host.password && hello.pw !== host.password) {
    refusePeer(peer, 'Wrong or missing password.');
    return;
  }
  const isOpen = () => peer.channel.readyState === 'open';
  const client = {
    name: Room.cleanName(hello.name, host.room.clients.size + 1),
    slot: -1,
    isOpen,
    send(text) {
      if (isOpen()) {
        peer.channel.send(text);
      }
    },
  };
  const slot = Room.join(host.room, client, MAX_SPECTATORS);
  if (slot === null) {
    refusePeer(peer, 'This game is full.');
    return;
  }
  peer.client = client;
  host.nextInfoAt = 0;
  sendJson(peer.channel, {
    t: 'welcome',
    slot,
    room: host.code,
    server: host.name,
    motd: '',
    rules: {},
    protocol: Sim.PROTOCOL,
  });
  toast(client.name.toUpperCase() + (slot >= 0 ? ' JOINED' : ' IS WATCHING'));
}

function closePeer(peer) {
  peer.channel.close();
  peer.setup.connection.close();
}

function dropPeer(peer) {
  if (host.peers.get(peer.id) !== peer) {
    return;
  }
  host.peers.delete(peer.id);
  closePeer(peer);
  if (!peer.client || !host.room) {
    return;
  }
  const replacement = Room.leave(host.room, peer.client);
  if (game.mode === 'host') {
    const news = replacement ? ` · ${replacement.name.toUpperCase()} PLAYS` : '';
    toast(`${peer.client.name.toUpperCase()} LEFT${news}`);
  }
  host.nextInfoAt = 0;
}

// ---- Running the game ----
// A hosted game runs on the clock, not on the screen: a browser stops drawing a tab in the
// background, but the game must go on for the others. A worker's timer keeps ticking there.

let lastTickAt = 0;
let hostInput = {}; // the host's own controls, from the latest frame

function createTicker(onTick) {
  try {
    const source = `
      let timer = null;
      onmessage = ({ data: milliseconds }) => {
        clearInterval(timer);
        timer = milliseconds ? setInterval(() => postMessage(0), milliseconds) : null;
      };`;
    const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
    worker.onmessage = onTick;
    return { start: () => worker.postMessage(TICK_MS), stop: () => worker.postMessage(0) };
  } catch {
    // No workers here (a page opened from a file): a plain timer, slower in the background
    let timer = null;
    const stop = () => clearInterval(timer);
    const start = () => {
      stop();
      timer = setInterval(onTick, TICK_MS);
    };
    return { start, stop };
  }
}

const ticker = createTicker(() => advanceHostedGame());

function stepRoom() {
  // In the background the host's own player stands still: no keys reach a hidden tab
  Room.input(host.room, host.me, takeInput(document.hidden ? {} : hostInput));
  return Room.step(host.room, Sim.STEP_SECONDS);
}

function advanceHostedGame() {
  if (game.mode !== 'host' || !host.room) {
    return;
  }
  const now = performance.now();
  const seconds = Math.min(MAX_CATCH_UP_SECONDS, (now - lastTickAt) / 1000);
  lastTickAt = now;
  advanceSimulation(seconds, stepRoom);
  sendInfo(now);
}

// The player count for the list, now and then and soon after someone joins or leaves
function sendInfo(now) {
  if (!host.signaling || now < host.nextInfoAt) {
    return;
  }
  host.nextInfoAt = now + INFO_GAP_MS;
  const clients = [...host.room.clients];
  const players = clients.filter((client) => client.slot >= 0).length;
  sendJson(host.signaling, { t: 'info', players, spectators: clients.length - players });
}

// The host's own frame: its input goes straight into the room
export function advanceHostFrame(input) {
  hostInput = input;
  advanceHostedGame();
}
