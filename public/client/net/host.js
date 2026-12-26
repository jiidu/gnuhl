// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Hosted games (HOST): the game runs in the host's browser.
import * as Room from '../../room.js';
import * as Sim from '../../sim.js';
import { esc } from '../dom.js';
import { handleEvent } from '../events.js';
import { decals, face, marks } from '../graphics/effects.js';
import { banner, hud, toast } from '../hud.js';
import { consume } from '../input/input.js';
import { hideMenu, showMenu } from '../menus/screens.js';
import { DEFAULT_RULES, setWinLabel } from '../modes.js';
import { game } from '../state.js';
import { blankStats } from '../stats.js';
import { closeNet } from './online.js';
import { ICE, SIGNAL } from './signaling.js';
import { lerpSnap } from './snapshots.js';

export const host = {
  room: null,
  me: null,
  sig: null,
  peers: new Map(),
  code: '',
  name: '',
  pw: '',
  infoAt: 0,
};

export function startHost(name, gameName, pw) {
  closeNet();
  Object.assign(Sim.K, DEFAULT_RULES);
  setWinLabel();
  hud.status.textContent = 'Opening your game…';
  host.room = Room.create('HOST');
  host.name = gameName;
  host.pw = pw;
  host.code = '';
  host.me = { name, slot: -1, send() {}, isOpen: () => true };
  Room.join(host.room, host.me, 8);
  let sig;
  try {
    sig = host.sig = new WebSocket(
      SIGNAL +
        '/host?' +
        new URLSearchParams({
          name: gameName,
          version: Sim.VERSION,
          protocol: Sim.PROTOCOL,
          pw: pw ? '1' : '0',
        }),
    );
  } catch (e) {
    stopHost();
    showMenu('Could not reach the server list, so the game cannot be opened.');
    return;
  }
  sig.onmessage = (ev) => {
    let m;
    try {
      m = JSON.parse(ev.data);
    } catch (e) {
      return;
    }
    if (m.t === 'hosted') {
      // Listed: start playing at once, bots fill the other places until players join
      host.code = m.code;
      host.infoAt = 0;
      game.state = host.room.state;
      game.mySlot = host.me.slot;
      game.mode = 'host';
      game.paused = false;
      game.prevSnap = game.curSnap = null;
      game.acc = 0;
      hostLast = performance.now();
      hostTicker.start();
      decals.length = 0;
      marks.length = 0;
      face.forEach((f) => {
        f.teeth = 0;
        f.bruise = false;
      });
      game.stats = blankStats();
      game.statsAt = -1;
      game.overInfo = null;
      game.serverName = gameName;
      hideMenu();
      banner(
        '<b>YOU ARE HOSTING</b><span>' +
          esc(gameName) +
          '</span><span class="y">CODE ' +
          esc(m.code) +
          '</span><span class="g">KEEP THIS TAB OPEN</span>',
      );
    } else if (m.t === 'peer') {
      addPeer(m.peer);
    } else if (m.t === 'signal') {
      const pr = host.peers.get(m.peer);
      if (pr) {
        pr.q = pr.q.then(() => peerSignal(pr, m.data)).catch(() => {});
      }
    } else if (m.t === 'peer-left') {
      const pr = host.peers.get(m.peer);
      if (pr && !pr.client) {
        dropPeer(pr);
      }
    }
  };
  sig.onclose = () => {
    if (host.sig !== sig) {
      return;
    }
    host.sig = null;
    if (game.mode === 'host') {
      banner('<b>SERVER LIST LOST</b><span>THE GAME GOES ON, BUT NEW PLAYERS CANNOT JOIN</span>');
    } else {
      stopHost();
      showMenu('Could not reach the server list, so the game cannot be opened.');
    }
  };
}

export function stopHost() {
  if (!host.room) {
    return;
  }
  hostTicker.stop();
  if (host.sig) {
    host.sig.onclose = null;
    try {
      host.sig.close();
    } catch (e) {}
    host.sig = null;
  }
  for (const pr of [...host.peers.values()]) {
    try {
      pr.ch.close();
      pr.pc.close();
    } catch (e) {}
  }
  host.peers.clear();
  host.room = null;
  host.me = null;
}

const sigSend = (m) => {
  if (host.sig && host.sig.readyState === 1) {
    host.sig.send(JSON.stringify(m));
  }
};

// A player asks to join: open a connection with a data channel and send them an offer
function addPeer(id) {
  if (!host.room) {
    return;
  }
  const pc = new RTCPeerConnection({ iceServers: ICE });
  const ch = pc.createDataChannel('game');
  const pr = { id, pc, ch, client: null, q: Promise.resolve(), msgs: 0, window: 0, held: [] };
  host.peers.set(id, pr);
  // Candidates wait until the offer has gone, so the other side never gets them first
  const ice = (c) => sigSend({ t: 'signal', peer: id, data: { ice: c } });
  pc.onicecandidate = (e) => {
    if (e.candidate) {
      pr.held ? pr.held.push(e.candidate) : ice(e.candidate);
    }
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
      dropPeer(pr);
    }
  };
  ch.onmessage = (e) => peerMessage(pr, e.data);
  ch.onclose = () => dropPeer(pr);
  pr.q = pr.q
    .then(() => pc.createOffer())
    .then((o) => pc.setLocalDescription(o))
    .then(() => {
      sigSend({ t: 'signal', peer: id, data: { sdp: pc.localDescription } });
      pr.held.forEach(ice);
      pr.held = null;
    })
    .catch(() => dropPeer(pr));
  setTimeout(() => {
    if (!pr.client) {
      dropPeer(pr);
    }
  }, 20000); // never got through
}

async function peerSignal(pr, d) {
  if (d && d.sdp) {
    await pr.pc.setRemoteDescription(d.sdp);
  } else if (d && d.ice) {
    await pr.pc.addIceCandidate(d.ice);
  }
}

function peerMessage(pr, text) {
  if (typeof text !== 'string' || text.length > 2048 || !host.room) {
    return;
  }
  const now = performance.now();
  if (now - pr.window >= 1000) {
    pr.window = now;
    pr.msgs = 0;
  }
  if (++pr.msgs > 120) {
    return;
  } // a normal player sends ~60 inputs a second
  let m;
  try {
    m = JSON.parse(text);
  } catch (e) {
    return;
  }
  const out = (o) => {
    if (pr.ch.readyState === 'open') {
      pr.ch.send(JSON.stringify(o));
    }
  };
  if (!pr.client) {
    // The first message says who they are
    if (m.t !== 'hello') {
      return;
    }
    const refuse = (why) => {
      out({ t: 'error', text: why });
      setTimeout(() => dropPeer(pr), 300);
    };
    if (m.v !== Sim.PROTOCOL) {
      return refuse('This game runs a different version of GnuHL. Reload the page.');
    }
    if (host.pw && m.pw !== host.pw) {
      return refuse('Wrong or missing password.');
    }
    const client = {
      name: Room.cleanName(m.name, host.room.clients.size + 1),
      slot: -1,
      send: (t) => {
        if (pr.ch.readyState === 'open') {
          pr.ch.send(t);
        }
      },
      isOpen: () => pr.ch.readyState === 'open',
    };
    const slot = Room.join(host.room, client, 8);
    if (slot === null) {
      return refuse('This game is full.');
    }
    pr.client = client;
    host.infoAt = 0;
    out({
      t: 'welcome',
      slot,
      room: host.code,
      server: host.name,
      motd: '',
      rules: {},
      protocol: Sim.PROTOCOL,
    });
    toast(client.name.toUpperCase() + (slot >= 0 ? ' JOINED' : ' IS WATCHING'));
    return;
  }
  if (m.t === 'in') {
    Room.input(host.room, pr.client, m.i);
  } else if (m.t === 'ping' && Number.isFinite(m.ts)) {
    out({ t: 'pong', ts: m.ts });
  }
}

function dropPeer(pr) {
  if (host.peers.get(pr.id) !== pr) {
    return;
  }
  host.peers.delete(pr.id);
  try {
    pr.ch.close();
    pr.pc.close();
  } catch (e) {}
  if (pr.client && host.room) {
    const moved = Room.leave(host.room, pr.client);
    if (game.mode === 'host') {
      toast(
        pr.client.name.toUpperCase() +
          ' LEFT' +
          (moved ? ' · ' + moved.name.toUpperCase() + ' PLAYS' : ''),
      );
    }
    host.infoAt = 0;
  }
}

// The host's own frame: its input goes straight into the room, which steps and sends snapshots
// The hosted game runs on the clock, not on the screen: a browser stops drawing a tab in the
// background, but the game must go on for the others. A worker's timer keeps ticking there.
let hostLast = 0;

let hostInp = {};

const hostTicker = (() => {
  try {
    const src =
      'let t=null;onmessage=e=>{clearInterval(t);t=e.data?setInterval(()=>postMessage(0),e.data):null}';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    w.onmessage = () => hostAdvance();
    return { start: () => w.postMessage(8), stop: () => w.postMessage(0) };
  } catch (e) {
    let t = null; // No workers here (a page opened from a file): a plain timer, slower in the background
    return {
      start: () => {
        clearInterval(t);
        t = setInterval(hostAdvance, 8);
      },
      stop: () => {
        clearInterval(t);
        t = null;
      },
    };
  }
})();

function hostAdvance() {
  if (game.mode !== 'host' || !host.room) {
    return;
  }
  const now = performance.now();
  game.acc += Math.min(0.25, (now - hostLast) / 1000);
  hostLast = now;
  // In the background the host's own player stands still: no keys reach a hidden tab
  const inp = document.hidden ? {} : hostInp;
  while (game.acc >= 1 / 60) {
    Room.input(host.room, host.me, consume(inp));
    game.prevSnap = game.curSnap || Sim.snapshot(game.state);
    const events = Room.step(host.room, 1 / 60);
    game.curSnap = Sim.snapshot(game.state);
    for (const e of events) {
      handleEvent(e);
    }
    game.acc -= 1 / 60;
  }
  if (host.sig && now >= host.infoAt) {
    // The player count for the list, every 30 s and soon after someone joins or leaves
    host.infoAt = now + 30000;
    let players = 0;
    let spectators = 0;
    for (const c of host.room.clients) {
      c.slot >= 0 ? players++ : spectators++;
    }
    sigSend({ t: 'info', players, spectators });
  }
}

export function hostFrame(inp) {
  hostInp = inp;
  hostAdvance();
  if (!game.curSnap) {
    game.curSnap = Sim.snapshot(game.state);
  }
  return game.prevSnap
    ? lerpSnap(game.prevSnap, game.curSnap, Math.min(1, game.acc * 60))
    : game.curSnap;
}
