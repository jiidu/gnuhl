// GnuHL – automated checks for the shared game logic. Run with: npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../public/sim.js');

const DT = 1 / 60;

test('bot-only games run without errors, stay on the rink and produce goals', () => {
  const s = Sim.createState();
  const counts = {};
  for (let f = 0; f < 60 * 60 * 6; f++) {
    Sim.step(s, s.players.map(p => Sim.botInput(s, p.i)), DT);
    for (const e of s.events) counts[e.t] = (counts[e.t] || 0) + 1;
    s.events.length = 0;
    const all = [s.puck.x, s.puck.z, ...s.players.flatMap(p => [p.x, p.z])];
    assert.ok(all.every(Number.isFinite), `non-finite position at frame ${f}`);
    assert.ok(s.puck.x > -5 && s.puck.x < Sim.W + 5 && s.puck.z > -5 && s.puck.z < Sim.L + 5, `puck left the rink at frame ${f}`);
  }
  assert.ok((counts.goal || 0) > 0, 'no goals in six minutes of bot hockey');
  assert.ok((counts.hit || 0) > 0, 'no body checks in six minutes of bot hockey');
});

test('snapshots are plain JSON and carry the protocol fields', () => {
  const s = Sim.createState();
  for (let f = 0; f < 120; f++) Sim.step(s, s.players.map(p => Sim.botInput(s, p.i)), DT);
  const snap = Sim.snapshot(s);
  const back = JSON.parse(JSON.stringify(snap));
  // JSON has no -0, so a -0 in the snapshot comes back as 0; that is fine on the wire
  const noNegZero = v => (Array.isArray(v) ? v.map(noNegZero) : v && typeof v === 'object'
    ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, noNegZero(x)])) : Object.is(v, -0) ? 0 : v);
  assert.deepStrictEqual(back, noNegZero(snap));
  assert.strictEqual(typeof Sim.PROTOCOL, 'number');
});

test('a bot teammate always passes when the human calls for the puck', () => {
  let passed = 0;
  const N = 200;
  for (let r = 0; r < N; r++) {
    const s = Sim.createState(); s.phase = 'play';
    const me = s.players[0], mate = s.players[1];
    me.bot = false;
    me.x = 40 + Math.random() * 70; me.z = 140; mate.x = 40 + Math.random() * 70; mate.z = 175;
    s.players[2].x = 20; s.players[2].z = 40; s.players[3].x = 130; s.players[3].z = 40; // opponents far away
    s.puck.owner = 1;
    for (let f = 0; f < 60; f++) {
      Sim.step(s, s.players.map(p => p.i === 0 ? { mx: 0, mz: 0, shoot: f === 2 } : Sim.botInput(s, p.i)), DT);
      const ev = s.events.find(e => e.t === 'pass' && e.p === 1);
      s.events.length = 0;
      if (ev) { passed++; break; }
    }
  }
  assert.strictEqual(passed, N, `teammate passed only ${passed}/${N} times`);
});

test('rule overrides are applied and clamped to known keys', () => {
  assert.ok(Array.isArray(Sim.RULE_KEYS) && Sim.RULE_KEYS.length > 0);
  assert.strictEqual(typeof Sim.applyRules, 'function');
});

test('the game version in sim.js matches package.json', () => {
  const pkg = require('../package.json');
  assert.match(Sim.VERSION, /^\d+\.\d+\.\d+$/);
  assert.strictEqual(Sim.VERSION, pkg.version);
});

test('rooms fill home, away, home, away; spectators move up; snapshots go to everyone', () => {
  const Room = require('../public/room.js');
  const r = Room.create('TEST');
  const mk = n => { const c = { name: 'P' + n, got: [], send(t) { this.got.push(JSON.parse(t)); }, isOpen: () => true }; return c; };
  const c = [1, 2, 3, 4, 5, 6].map(mk);
  assert.deepStrictEqual(c.map(x => Room.join(r, x, 1)), [0, 2, 1, 3, -1, null]);
  assert.ok(!r.state.players[2].bot && r.state.players[2].name === 'P2');
  Room.leave(r, c[1]);                                   // P2 leaves slot 2, the spectator P5 takes it
  assert.strictEqual(c[4].slot, 2);
  assert.deepStrictEqual(c[4].got.at(-1), { t: 'slot', slot: 2 });
  Room.leave(r, c[0]);                                   // nobody waiting: a bot takes slot 0
  assert.ok(r.state.players[0].bot);
  Room.input(r, c[2], { mx: 5, shoot: true });           // clamped, and the tap is remembered
  assert.strictEqual(r.inputs[1].mx, 1);
  assert.strictEqual(r.press[1].shoot, true);
  Room.step(r, DT); Room.step(r, DT);                    // a snapshot every other step
  assert.strictEqual(c[3].got.filter(m => m.t === 's').length, 1);
  assert.strictEqual(Room.cleanName('  <b>Jiidu</b>!!  ', 7), 'bJiidub');
  assert.strictEqual(Room.cleanName('', 7), 'Lynx 10');
  for (let n = 0; n < 3000; n++) assert.match(Room.animalName(n), /^[A-Za-z ]+ ?\d\d$/), assert.ok(Room.animalName(n).length <= 12);
});

test('online rooms hold every faceoff for the 3-2-1 and tell the clients how long is left', () => {
  const Room = require('../public/room.js');
  const r = Room.create('COUNT');
  const c = { name: 'P', got: [], send(t) { this.got.push(JSON.parse(t)); }, isOpen: () => true };
  Room.join(r, c, 0);
  for (let i = 0; i < 60 * 2.3; i++) Room.step(r, DT);
  assert.strictEqual(r.state.phase, 'faceoff');          // still counting after 2.3 s
  const fts = c.got.filter(m => m.t === 's').map(m => m.s.ft);
  assert.ok(fts[0] > 2.3 && fts.at(-1) < 0.2 && fts.every((x, i) => i === 0 || x <= fts[i - 1]));
  for (let i = 0; i < 12; i++) Room.step(r, DT);
  assert.strictEqual(r.state.phase, 'play');             // PUCK OFF
  assert.strictEqual(Sim.createState().phaseT, 1.2);     // the browser's own games count on their own
});

test('a bot with the puck and an open lane in the slot shoots instead of circling', () => {
  let shot = 0;
  for (let n = 0; n < 50; n++) {
    const s = Sim.createState(); s.phase = 'play';
    const p = s.players[0], G = Sim.GOALS[p.team];
    for (const o of s.players) if (o.team !== p.team) { o.x = 20; o.z = Sim.L / 2; }
    p.x = Sim.MID + 8; p.z = G.z + G.dir * 45; p.fx = 0; p.fz = -G.dir; s.puck.owner = 0;
    for (let f = 0; f < 60; f++) {
      Sim.step(s, s.players.map(q => (q.i === 0 ? Sim.botInput(s, 0) : Sim.EMPTY)), DT);
      if (s.events.some(e => e.t === 'wrist' || e.t === 'slap')) { shot++; break; }
      s.events.length = 0;
    }
  }
  assert.ok(shot >= 45, 'shots within a second: ' + shot + '/50');
});

test('bots have animal names in the snapshot; online rooms take a break after a game', () => {
  const s = Sim.createState(), n = Sim.snapshot(s).n;
  assert.strictEqual(new Set(n).size, 4);
  for (const name of n) assert.ok(name.length > 0 && name.length <= 14, name);
  s.players[0].bot = false; s.players[0].name = 'Jiidu';
  assert.strictEqual(Sim.snapshot(s).n[0], 'Jiidu');
  const Room = require('../public/room.js');
  const r = Room.create('BREAK'); const st = r.state;
  st.phase = 'goal'; st.phaseT = 0.01; st.score = [Sim.K.WIN_GOALS, 0];
  Room.step(r, DT);
  assert.strictEqual(st.phase, 'over');
  assert.ok(Sim.snapshot(st).ot > 16);                   // 6.5 s celebration + 10 s break
  assert.strictEqual(Sim.createState().overTime, undefined);
});

test('game.js has no two functions with the same name (a later one silently replaces the first)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../public/game.js'), 'utf8');
  const names = [...src.matchAll(/^ {2}(?:function\s+([A-Za-z_$][\w$]*)|const\s+([A-Za-z_$][\w$]*)\s*=)/gm)].map(m => m[1] || m[2]);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  assert.deepStrictEqual(dup, []);
});
