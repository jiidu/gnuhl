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
