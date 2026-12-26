// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// A game room: player slots, bots, spectators, inputs and snapshots. The same code runs in the
// Node server (server.js) and in the browser of a player who hosts a game (HOST).
//
// A client is any object with { name, send(text), isOpen() }; the room gives it a slot
// (0..3 = player, -1 = spectator). Messages are the same JSON over a WebSocket or a WebRTC channel.
import { cleanLook } from './look.js';
import * as Sim from './sim.js';

export const SLOT_ORDER = [0, 2, 1, 3]; // fill the teams evenly: home, away, home, away
const SPECTATOR = -1;

// The buttons whose short taps must not get lost between two steps
const BUTTONS = ['shoot', 'pass', 'deke'];

const COUNTDOWN_SECONDS = 2.4; // 3-2-1 at every faceoff, 0.8 s a beat, then PUCK OFF
const CELEBRATION_SECONDS = 6.5; // after a game, before the stats
const BREAK_SECONDS = 10; // the stats before the next game
const STEPS_PER_SNAPSHOT = 2;

const isPlayer = (client) => client.slot >= 0;

export function create(code) {
  const state = Sim.createState();
  state.countdown = COUNTDOWN_SECONDS;
  state.phaseT = COUNTDOWN_SECONDS;
  state.overTime = CELEBRATION_SECONDS + BREAK_SECONDS;
  return {
    code,
    state,
    clients: new Set(),
    inputs: [null, null, null, null], // the latest input of each slot
    press: [{}, {}, {}, {}], // the buttons tapped since the last step, by slot
    tick: 0,
    emptySince: 0,
  };
}

// ---- Names and codes ----

const MAX_NAME_LENGTH = 12;
const MAX_CODE_LENGTH = 8;

const ANIMALS = [
  'Gnu',
  'Tux',
  'Penguin',
  'Walrus',
  'Moose',
  'Bison',
  'Yak',
  'Lynx',
  'Otter',
  'Beaver',
  'Wolf',
  'Bear',
  'Puffin',
  'Seal',
  'Reindeer',
  'Badger',
  'Fox',
  'Hare',
  'Owl',
  'Orca',
  'Narwhal',
  'Musk Ox',
  'Wolverine',
  'Ermine',
];

// A name for a player who did not pick one: an animal and a number. The same id gives the same name.
export function animalName(id = Math.floor(Math.random() * 1e6)) {
  const animal = ANIMALS[id % ANIMALS.length];
  const number = 10 + (Math.floor(id / ANIMALS.length) % 90);
  const name = `${animal} ${number}`;
  return name.length <= MAX_NAME_LENGTH ? name : animal + number;
}

// Letters, digits, Finnish letters, dash and space; an animal name when empty or banned
export function cleanName(raw, id, bannedWords = []) {
  const name = String(raw || '')
    .replace(/[^A-Za-z0-9ÄÖäö\- ]/g, '')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
  const lowerCase = name.toLowerCase();
  const isBanned = bannedWords.some(
    (word) => word && lowerCase.includes(String(word).toLowerCase()),
  );
  return name && !isBanned ? name : animalName(id);
}

// The code of a room as the players type it
export const cleanCode = (raw) =>
  String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, MAX_CODE_LENGTH);

// ---- Joining and leaving ----

function giveSlot(room, client, slot) {
  client.slot = slot;
  Object.assign(room.state.players[slot], { bot: false, name: client.name });
}

// What the customized players look like, by slot; null for a bot and for a player who did not say
export function looksOf(room) {
  const looks = room.state.players.map(() => null);
  for (const { slot, look } of room.clients) {
    if (slot >= 0 && look) {
      looks[slot] = cleanLook(look);
    }
  }
  return looks;
}

// Everybody gets the looks whenever the players change. Browsers that do not know the message skip
// it, so it needs no new PROTOCOL.
function sendLooks(room) {
  const message = JSON.stringify({ t: 'looks', looks: looksOf(room) });
  for (const client of room.clients) {
    if (client.isOpen()) {
      client.send(message);
    }
  }
}

// client: { name, look (optional, see look.js), send(text), isOpen() }. It gets a slot here.
// The first free player slot, else a spectator. Returns the slot, or null when the room is full.
export function join(room, client, maxSpectators) {
  const clients = [...room.clients];
  const freeSlot = SLOT_ORDER.find((slot) => !clients.some((other) => other.slot === slot));
  if (freeSlot !== undefined) {
    giveSlot(room, client, freeSlot);
  } else if (clients.filter((other) => !isPlayer(other)).length < maxSpectators) {
    client.slot = SPECTATOR;
  } else {
    return null;
  }
  room.clients.add(client);
  sendLooks(room);
  return client.slot;
}

// A client leaves. The spectator who has waited longest takes a freed player slot (the set keeps
// the join order); with nobody waiting, a bot plays it. Returns the spectator who moved, if any.
export function leave(room, client) {
  room.clients.delete(client);
  if (!isPlayer(client)) {
    return null;
  }
  const { slot } = client;
  room.inputs[slot] = null;
  room.press[slot] = {};
  const next = [...room.clients].find((other) => !isPlayer(other) && other.isOpen());
  if (!next) {
    Object.assign(room.state.players[slot], { bot: true, name: '' });
    sendLooks(room);
    return null;
  }
  giveSlot(room, next, slot);
  next.send(JSON.stringify({ t: 'slot', slot }));
  sendLooks(room);
  return next;
}

// ---- Messages ----

// The message as an object, or null when it is not one
export function parseMessage(text) {
  try {
    const message = JSON.parse(text);
    return message && typeof message === 'object' ? message : null;
  } catch {
    return null;
  }
}

// What a client needs to know when it gets in
export const welcomeMessage = (room, client, { server, motd = '', rules = {} }) =>
  JSON.stringify({
    t: 'welcome',
    slot: client.slot,
    room: room.code,
    server,
    motd,
    rules,
    protocol: Sim.PROTOCOL,
  });

const clampNumber = (value, limit) => Math.max(-limit, Math.min(limit, Number(value) || 0));

// A player's input, clamped to sane values. Taps are remembered until the next step.
export function input(room, client, raw) {
  if (!isPlayer(client) || !raw || typeof raw !== 'object') {
    return;
  }
  room.inputs[client.slot] = {
    mx: clampNumber(raw.mx, 1),
    mz: clampNumber(raw.mz, 1),
    ax: clampNumber(raw.ax, 200),
    az: clampNumber(raw.az, 400),
    shoot: !!raw.shoot,
    pass: !!raw.pass,
    deke: !!raw.deke,
    deflect: !!raw.deflect,
  };
  for (const button of BUTTONS) {
    if (raw[button]) {
      room.press[client.slot][button] = true;
    }
  }
}

// Handles a message of a client who is in the room
export function receive(room, client, message) {
  if (message.t === 'in') {
    input(room, client, message.i);
  } else if (message.t === 'ping' && Number.isFinite(message.ts)) {
    client.send(JSON.stringify({ t: 'pong', ts: message.ts }));
  }
}

// Counts the messages of one client. The returned function is called for each message with the
// time in milliseconds, and says whether there are too many of them.
export function createFloodGuard(maxPerSecond) {
  let secondStartedAt = -Infinity;
  let count = 0;
  return (now) => {
    if (now - secondStartedAt >= 1000) {
      secondStartedAt = now;
      count = 0;
    }
    count++;
    return count > maxPerSecond;
  };
}

// ---- Running the game ----

function takeInput(room, player) {
  if (player.bot) {
    return Sim.botInput(room.state, player.i);
  }
  const taken = { ...(room.inputs[player.i] || Sim.EMPTY), ...room.press[player.i] };
  room.press[player.i] = {};
  return taken;
}

// One step of the game. Every other step a snapshot (with the events since the last one) goes to
// every client; those events are returned, so a host can show them too.
export function step(room, dt) {
  const { state } = room;
  const inputs = state.players.map((player) => takeInput(room, player));
  Sim.step(state, inputs, dt);
  room.tick++;
  if (room.tick % STEPS_PER_SNAPSHOT) {
    return [];
  }
  const { events } = state;
  state.events = [];
  const message = JSON.stringify({
    t: 's',
    s: Sim.snapshot(state),
    e: events.length ? events : undefined,
  });
  for (const client of room.clients) {
    if (client.isOpen()) {
      client.send(message);
    }
  }
  return events;
}
