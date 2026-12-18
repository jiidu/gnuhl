// GnuHL game server: serves the game to browsers and runs the game rooms.
// The server is authoritative: it is the only one that simulates the game (60 Hz).
// Browsers only send their inputs, so a modified client cannot teleport, speed up or change the score.
//
// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { WebSocketServer } = require('ws');
const Sim = require('./public/sim.js');
const pkg = require('./package.json');

// ---------- Configuration ----------
// server.config.json (or the file in $GNUHL_CONFIG) is merged over these defaults.
const DEFAULTS = {
  name: 'GnuHL server',
  motd: '',                     // message of the day, shown to players when they join
  port: 3000,
  password: '',                 // empty = no password
  maxRooms: 50,
  maxSpectatorsPerRoom: 8,
  maxConnectionsPerIp: 6,
  messagesPerSecond: 120,       // inputs arrive ~60/s; anything far above that is kicked
  trustProxy: false,            // true when behind Caddy/nginx: take the client IP from X-Forwarded-For
  bannedWords: [],              // nicknames containing these are replaced with a guest name
  rules: {},                    // gameplay overrides, e.g. { "WIN_GOALS": 5, "BOT_SPEED": 0.9 }
  bansFile: 'bans.json',
  publicUrl: '',                // e.g. "wss://gnuhl.example.com": set it to show this server in the in-game server list
  serverList: 'https://gnuhl-servers.jp-hakoluoto.workers.dev', // the list servers announce themselves to
};
const CONFIG_PATH = process.env.GNUHL_CONFIG || path.join(__dirname, 'server.config.json');
let config = { ...DEFAULTS };
try {
  if (fs.existsSync(CONFIG_PATH)) config = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) };
} catch (e) { console.error('Could not read', CONFIG_PATH + ':', e.message); process.exit(1); }
if (process.env.PORT) config.port = +process.env.PORT;
const rules = Sim.applyRules(config.rules);

// ---------- Bans (persisted) ----------
const BANS_PATH = path.isAbsolute(config.bansFile) ? config.bansFile : path.join(__dirname, config.bansFile);
let bans = [];
try { if (fs.existsSync(BANS_PATH)) bans = JSON.parse(fs.readFileSync(BANS_PATH, 'utf8')); } catch { bans = []; }
const saveBans = () => { try { fs.writeFileSync(BANS_PATH, JSON.stringify(bans, null, 2)); } catch (e) { console.error('Could not save bans:', e.message); } };
const isBanned = ip => bans.some(b => b.ip === ip);

// ---------- HTTP: the game files and a status endpoint ----------
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png' };
const rooms = new Map();
const clients = new Set();
let nextId = 1;

function status() {
  let players = 0, spectators = 0;
  for (const c of clients) c.slot >= 0 ? players++ : spectators++;
  return {
    name: config.name, motd: config.motd, version: pkg.version, protocol: Sim.PROTOCOL,
    passworded: !!config.password, players, spectators, rooms: rooms.size, maxRooms: config.maxRooms, rules,
  };
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(status()));
  }
  if (['/LICENSE', '/NOTICE', '/ADDITIONAL-TERMS.md'].includes(url.pathname)) {
    return fs.readFile(path.join(__dirname, url.pathname.slice(1)), (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(err ? 'Not found' : data);
    });
  }
  const file = url.pathname === '/' ? '/index.html' : url.pathname;
  const full = path.normalize(path.join(PUBLIC, file));
  if (!full.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(full)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
  });
});

// ---------- Rooms ----------
const SLOT_ORDER = [0, 2, 1, 3]; // fill the teams evenly
const BUTTONS = ['shoot', 'pass', 'check', 'deke'];

function getRoom(code, create) {
  let r = rooms.get(code);
  if (!r && create) {
    r = { code, state: Sim.createState(), clients: new Set(), inputs: [null, null, null, null], press: [{}, {}, {}, {}], tick: 0, emptySince: 0 };
    rooms.set(code, r);
    console.log('Room created', code);
  }
  return r;
}

function cleanName(raw, id) {
  let name = String(raw || '').replace(/[^A-Za-z0-9ÄÖäö\- ]/g, '').trim().slice(0, 12);
  const low = name.toLowerCase();
  if (!name || config.bannedWords.some(w => w && low.includes(String(w).toLowerCase()))) name = 'Guest-' + (1000 + (id % 9000));
  return name;
}

function reject(ws, code, text) {
  ws.send(JSON.stringify({ t: 'error', code, text }));
  ws.close(4000, code);
}

function freeSlot(room, client) {
  room.clients.delete(client);
  if (client.slot < 0) return;
  const slot = client.slot, p = room.state.players[slot];
  room.inputs[slot] = null; room.press[slot] = {};
  // The spectator who has waited longest takes the place (room.clients keeps the join order);
  // with nobody waiting, a bot plays it
  const next = [...room.clients].find(c => c.slot < 0 && c.ws.readyState === 1);
  if (!next) { p.bot = true; p.name = ''; return; }
  next.slot = slot; p.bot = false; p.name = next.name;
  next.ws.send(JSON.stringify({ t: 'slot', slot }));
  console.log(`#${next.id} ${next.name} moved from spectating to slot ${slot} in room ${room.code}`);
}

// ---------- WebSocket ----------
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
wss.on('connection', (ws, req) => {
  const url = new URL(req.url, 'http://x');
  const fwd = config.trustProxy && req.headers['x-forwarded-for'];
  const ip = (fwd ? String(fwd).split(',')[0].trim() : req.socket.remoteAddress) || '?';

  // Version, bans, password, connection and room limits
  if (+url.searchParams.get('v') !== Sim.PROTOCOL) return reject(ws, 'version', 'This server runs a different version of GnuHL (protocol ' + Sim.PROTOCOL + '). Reload the page or use a matching client.');
  if (isBanned(ip)) return reject(ws, 'banned', 'You are banned from this server.');
  if (config.password && url.searchParams.get('pw') !== config.password) return reject(ws, 'password', 'Wrong or missing server password.');
  if ([...clients].filter(c => c.ip === ip).length >= config.maxConnectionsPerIp) return reject(ws, 'too-many', 'Too many connections from your address.');
  const code = (url.searchParams.get('room') || 'PUBLIC').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'PUBLIC';
  if (!rooms.has(code) && rooms.size >= config.maxRooms) return reject(ws, 'full', 'The server is full: no new rooms can be created right now.');
  const room = getRoom(code, true);
  const taken = new Set([...room.clients].map(c => c.slot));
  let slot = SLOT_ORDER.find(s => !taken.has(s));
  if (slot === undefined) {
    const specs = [...room.clients].filter(c => c.slot < 0).length;
    if (specs >= config.maxSpectatorsPerRoom) return reject(ws, 'room-full', 'This room is full.');
    slot = -1;
  }

  const id = nextId++;
  const client = { id, ws, ip, slot, name: cleanName(url.searchParams.get('name'), id), room, msgs: 0, window: Date.now() };
  clients.add(client); room.clients.add(client);
  if (slot >= 0) { const p = room.state.players[slot]; p.bot = false; p.name = client.name; }
  ws.send(JSON.stringify({ t: 'welcome', slot, room: code, server: config.name, motd: config.motd, rules, protocol: Sim.PROTOCOL }));
  console.log(`#${id} ${client.name} (${ip}) joined room ${code} in slot ${slot}`);

  ws.on('message', buf => {
    // Rate limit: a normal client sends ~60 inputs per second
    const now = Date.now();
    if (now - client.window >= 1000) { client.window = now; client.msgs = 0; }
    if (++client.msgs > config.messagesPerSecond) { kick(client, 'Too many messages.'); return; }
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (m.t === 'in' && client.slot >= 0 && m.i && typeof m.i === 'object') {
      const i = m.i;
      room.inputs[client.slot] = {
        mx: Math.max(-1, Math.min(1, +i.mx || 0)), mz: Math.max(-1, Math.min(1, +i.mz || 0)),
        ax: Math.max(-200, Math.min(200, +i.ax || 0)), az: Math.max(-400, Math.min(400, +i.az || 0)),
        sprint: !!i.sprint, shoot: !!i.shoot, pass: !!i.pass, check: !!i.check, deke: !!i.deke, deflect: !!i.deflect,
      };
      for (const b of BUTTONS) if (i[b]) room.press[client.slot][b] = true;
    } else if (m.t === 'ping' && Number.isFinite(m.ts)) ws.send(JSON.stringify({ t: 'pong', ts: m.ts }));
  });
  ws.on('close', () => {
    console.log(`#${id} ${client.name} left room ${code}`);
    clients.delete(client); freeSlot(room, client);
  });
});

function kick(client, reason) {
  try { client.ws.send(JSON.stringify({ t: 'kicked', text: reason || 'Kicked by the server admin.' })); } catch { }
  client.ws.close(4001, 'kicked');
}

// ---------- Game loop for all rooms: simulation at 60 Hz, snapshots to browsers at 30 Hz ----------
const DT = 1 / 60;
setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    if (r.clients.size === 0) {
      if (!r.emptySince) r.emptySince = now;
      if (now - r.emptySince > 60000) { rooms.delete(r.code); console.log('Room closed', r.code); }
      continue;
    }
    r.emptySince = 0;
    const s = r.state;
    // Taps: a button pressed between two messages is still seen by the simulation for one tick.
    const inputs = s.players.map(p => {
      if (p.bot) return Sim.botInput(s, p.i);
      const base = Object.assign({}, r.inputs[p.i] || Sim.EMPTY);
      for (const b of BUTTONS) if (r.press[p.i][b]) base[b] = true;
      r.press[p.i] = {};
      return base;
    });
    Sim.step(s, inputs, DT);
    r.tick++;
    if (r.tick % 2 === 0) {
      const msg = JSON.stringify({ t: 's', s: Sim.snapshot(s), e: s.events.length ? s.events : undefined });
      s.events = [];
      for (const c of r.clients) if (c.ws.readyState === 1) c.ws.send(msg);
    }
  }
}, 1000 * DT);

// ---------- Admin console (type commands in the terminal running the server) ----------
const findClient = q => [...clients].find(c => String(c.id) === String(q).replace('#', '') || c.name.toLowerCase() === String(q).toLowerCase());
const COMMANDS = {
  help: () => console.log('Commands: status | rooms | players | kick <#id|name> [reason] | ban <#id|name> [reason] | bans | unban <ip> | say <text> | rules | quit'),
  status: () => console.log(status()),
  rooms: () => { for (const r of rooms.values()) console.log(`${r.code}: ${r.clients.size} connected, score ${r.state.score.join('-')}, phase ${r.state.phase}`); if (!rooms.size) console.log('No rooms.'); },
  players: () => { for (const c of clients) console.log(`#${c.id} ${c.name} ${c.ip} room ${c.room.code} slot ${c.slot}`); if (!clients.size) console.log('Nobody online.'); },
  kick: (q, ...why) => { const c = findClient(q); if (!c) return console.log('No such player.'); kick(c, why.join(' ')); console.log('Kicked', c.name); },
  ban: (q, ...why) => {
    const c = findClient(q); if (!c) return console.log('No such player.');
    bans.push({ ip: c.ip, name: c.name, reason: why.join(' '), at: new Date().toISOString() }); saveBans();
    kick(c, 'You have been banned from this server.'); console.log('Banned', c.name, c.ip);
  },
  bans: () => { for (const b of bans) console.log(`${b.ip} ${b.name} ${b.at} ${b.reason || ''}`); if (!bans.length) console.log('No bans.'); },
  unban: ip => { const n = bans.length; bans = bans.filter(b => b.ip !== ip); saveBans(); console.log(n - bans.length ? 'Unbanned ' + ip : 'No ban for ' + ip); },
  say: (...words) => { const msg = JSON.stringify({ t: 'say', text: words.join(' ').slice(0, 120) }); for (const c of clients) if (c.ws.readyState === 1) c.ws.send(msg); },
  rules: () => console.log(Object.keys(rules).length ? rules : 'Default rules.'),
  quit: () => shutdown(),
};
if (process.stdin.isTTY || process.env.GNUHL_CONSOLE) {
  readline.createInterface({ input: process.stdin }).on('line', line => {
    const [cmd, ...args] = line.trim().split(/\s+/);
    if (!cmd) return;
    (COMMANDS[cmd.toLowerCase()] || (() => console.log('Unknown command. Type help.')))(...args);
  });
}

function shutdown() {
  console.log('Shutting down...');
  const msg = JSON.stringify({ t: 'say', text: 'The server is shutting down.' });
  for (const c of clients) { try { c.ws.send(msg); c.ws.close(1001, 'shutdown'); } catch { } }
  server.close(); setTimeout(() => process.exit(0), 300);
}
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);

// ---------- Server list: announce this server once a minute when publicUrl is set ----------
let listed = null; // last announcement result, to log only changes
async function announce() {
  try {
    const r = await fetch(config.serverList.replace(/\/$/, '') + '/announce', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: config.publicUrl }), signal: AbortSignal.timeout(10000),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || 'HTTP ' + r.status);
    if (listed !== true) console.log('Listed in the server list as', config.publicUrl);
    listed = true;
  } catch (e) {
    if (listed !== false) console.log('Server list announcement failed:', e.message);
    listed = false;
  }
}

server.listen(config.port, () => {
  console.log(`${config.name} – GnuHL ${pkg.version} (protocol ${Sim.PROTOCOL}) running on http://localhost:${config.port}`);
  if (config.password) console.log('Password protected.');
  if (Object.keys(rules).length) console.log('Custom rules:', rules);
  console.log('Type help for admin commands.');
  if (config.publicUrl && config.serverList) { announce(); setInterval(announce, 60000).unref(); }
});
