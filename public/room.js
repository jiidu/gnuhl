// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// A game room: player slots, bots, spectators, inputs and snapshots. The same code runs in the
// Node server (server.js) and in the browser of a player who hosts a game (HOST).
//
// A client is any object with { name, send(text), isOpen() }; the room gives it a slot
// (0..3 = player, -1 = spectator). Messages are the same JSON over a WebSocket or a WebRTC channel.
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const m = factory(node ? require('./sim.js') : root.Sim);
  if (node) {
    module.exports = m;
  } else {
    root.Room = m;
  }
})(typeof self !== 'undefined' ? self : this, function (Sim) {
  'use strict';

  const SLOT_ORDER = [0, 2, 1, 3]; // fill the teams evenly: home, away, home, away
  const BUTTONS = ['shoot', 'pass', 'deke'];

  const COUNTDOWN = 2.4; // 3-2-1 at every faceoff, 0.8 s a beat, then PUCK OFF
  const BREAK = 10; // after a game: the celebration (6.5 s), then this break with the stats before the next game
  const OVER_TIME = 6.5 + BREAK;
  function create(code) {
    const state = Sim.createState();
    state.countdown = COUNTDOWN;
    state.phaseT = COUNTDOWN;
    state.overTime = OVER_TIME;
    return {
      code,
      state,
      clients: new Set(),
      inputs: [null, null, null, null],
      press: [{}, {}, {}, {}],
      tick: 0,
      emptySince: 0,
    };
  }

  // A name for a player who did not pick one: an animal and a number, at most 12 characters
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
  function animalName(n) {
    if (n === undefined) {
      n = Math.floor(Math.random() * 1e6);
    }
    const a = ANIMALS[n % ANIMALS.length];
    const num = String(10 + (Math.floor(n / ANIMALS.length) % 90));
    return (a + ' ' + num).length <= 12 ? a + ' ' + num : a + num;
  }

  // Letters, digits, Finnish letters, dash and space, at most 12; a guest name when empty or banned
  function cleanName(raw, id, bannedWords) {
    let name = String(raw || '')
      .replace(/[^A-Za-z0-9ÄÖäö\- ]/g, '')
      .trim()
      .slice(0, 12);
    const low = name.toLowerCase();
    if (!name || (bannedWords || []).some((w) => w && low.includes(String(w).toLowerCase()))) {
      name = animalName(id);
    }
    return name;
  }

  // The first free player slot, else a spectator. Returns the slot, or null when the room is full.
  function join(r, client, maxSpectators) {
    const taken = new Set([...r.clients].map((c) => c.slot));
    let slot = SLOT_ORDER.find((s) => !taken.has(s));
    if (slot === undefined) {
      if ([...r.clients].filter((c) => c.slot < 0).length >= maxSpectators) {
        return null;
      }
      slot = -1;
    }
    client.slot = slot;
    r.clients.add(client);
    if (slot >= 0) {
      const p = r.state.players[slot];
      p.bot = false;
      p.name = client.name;
    }
    return slot;
  }

  // A client leaves. The spectator who has waited longest takes a freed player slot (the set keeps
  // the join order); with nobody waiting, a bot plays it. Returns the spectator who moved, if any.
  function leave(r, client) {
    r.clients.delete(client);
    if (client.slot < 0) {
      return null;
    }
    const slot = client.slot;
    const p = r.state.players[slot];
    r.inputs[slot] = null;
    r.press[slot] = {};
    const next = [...r.clients].find((c) => c.slot < 0 && c.isOpen());
    if (!next) {
      p.bot = true;
      p.name = '';
      return null;
    }
    next.slot = slot;
    p.bot = false;
    p.name = next.name;
    next.send(JSON.stringify({ t: 'slot', slot }));
    return next;
  }

  // A player's input, clamped to sane values. Taps are remembered until the next step.
  function input(r, client, i) {
    if (client.slot < 0 || !i || typeof i !== 'object') {
      return;
    }
    r.inputs[client.slot] = {
      mx: Math.max(-1, Math.min(1, +i.mx || 0)),
      mz: Math.max(-1, Math.min(1, +i.mz || 0)),
      ax: Math.max(-200, Math.min(200, +i.ax || 0)),
      az: Math.max(-400, Math.min(400, +i.az || 0)),
      shoot: !!i.shoot,
      pass: !!i.pass,
      deke: !!i.deke,
      deflect: !!i.deflect,
    };
    for (const b of BUTTONS) {
      if (i[b]) {
        r.press[client.slot][b] = true;
      }
    }
  }

  // One 60 Hz step. Every other step a snapshot (with the events since the last one) goes to every
  // client; those events are returned, so a host can show them too.
  function step(r, dt) {
    const s = r.state;
    const inputs = s.players.map((p) => {
      if (p.bot) {
        return Sim.botInput(s, p.i);
      }
      const base = Object.assign({}, r.inputs[p.i] || Sim.EMPTY);
      for (const b of BUTTONS) {
        if (r.press[p.i][b]) {
          base[b] = true;
        }
      }
      r.press[p.i] = {};
      return base;
    });
    Sim.step(s, inputs, dt);
    r.tick++;
    if (r.tick % 2) {
      return [];
    }
    const events = s.events;
    const msg = JSON.stringify({
      t: 's',
      s: Sim.snapshot(s),
      e: events.length ? events : undefined,
    });
    s.events = [];
    for (const c of r.clients) {
      if (c.isOpen()) {
        c.send(msg);
      }
    }
    return events;
  }

  return { create, cleanName, animalName, join, leave, input, step, SLOT_ORDER };
});
