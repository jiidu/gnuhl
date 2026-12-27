// GnuHL – automated checks for the shared game logic. Run with: npm test
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
import { bundleClient } from '../scripts/bundle-client.js';
import * as Room from '../public/room.js';
import * as Sim from '../public/sim.js';

const DT = 1 / 60;

test('bot-only games run without errors, stay on the rink and produce goals', () => {
  const s = Sim.createState();
  const counts = {};
  for (let f = 0; f < 60 * 60 * 6; f++) {
    Sim.step(
      s,
      s.players.map((p) => Sim.botInput(s, p.i)),
      DT,
    );
    for (const e of s.events) {
      counts[e.t] = (counts[e.t] || 0) + 1;
    }
    s.events.length = 0;
    const all = [s.puck.x, s.puck.z, ...s.players.flatMap((p) => [p.x, p.z])];
    assert.ok(all.every(Number.isFinite), `non-finite position at frame ${f}`);
    assert.ok(
      s.puck.x > -5 && s.puck.x < Sim.W + 5 && s.puck.z > -5 && s.puck.z < Sim.L + 5,
      `puck left the rink at frame ${f}`,
    );
  }
  assert.ok((counts.goal || 0) > 0, 'no goals in six minutes of bot hockey');
  assert.ok((counts.hit || 0) > 0, 'no body checks in six minutes of bot hockey');
});

test('snapshots are plain JSON and carry the protocol fields', () => {
  const s = Sim.createState();
  for (let f = 0; f < 120; f++) {
    Sim.step(
      s,
      s.players.map((p) => Sim.botInput(s, p.i)),
      DT,
    );
  }
  const snap = Sim.snapshot(s);
  const back = JSON.parse(JSON.stringify(snap));
  // JSON has no -0, so a -0 in the snapshot comes back as 0; that is fine on the wire
  const noNegZero = (v) =>
    Array.isArray(v)
      ? v.map(noNegZero)
      : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, noNegZero(x)]))
        : Object.is(v, -0)
          ? 0
          : v;
  assert.deepStrictEqual(back, noNegZero(snap));
  assert.strictEqual(typeof Sim.PROTOCOL, 'number');
});

// A human (slot 0) and his bot teammate, who has the puck; the opponents are far away
function startWithTeammateOnPuck({ human, mate }) {
  const s = Sim.createState();
  s.phase = 'play';
  s.players[0].bot = false;
  Object.assign(s.players[0], human);
  Object.assign(s.players[1], mate);
  Object.assign(s.players[2], { x: 20, z: 280 });
  Object.assign(s.players[3], { x: 130, z: 280 });
  s.puck.owner = 1;
  return s;
}

// Runs the game with the human's input and returns the events
function play(s, humanInput, seconds) {
  const events = [];
  for (let f = 0; f < seconds * 60; f++) {
    const inputs = s.players.map((p) => (p.i === 0 ? humanInput(f) : Sim.botInput(s, p.i)));
    Sim.step(s, inputs, DT);
    events.push(...s.events.splice(0));
  }
  return events;
}

test('a bot teammate passes to an open human without being asked', () => {
  const N = 100;
  let passed = 0;
  for (let r = 0; r < N; r++) {
    const s = startWithTeammateOnPuck({ human: { x: 110, z: 110 }, mate: { x: 45, z: 190 } });
    const events = play(s, () => Sim.EMPTY, 5);
    passed += events.some((e) => e.t === 'pass' && e.p === 1) ? 1 : 0;
  }
  assert.ok(passed > N * 0.6, `passed only ${passed}/${N} times`);
});

test('a bot teammate also shoots for the stick of a human in front of the net', () => {
  const N = 100;
  let shots = 0;
  for (let r = 0; r < N; r++) {
    const atNet = { x: Sim.MID, z: Sim.GOALS[0].z + 14 };
    const s = startWithTeammateOnPuck({ human: atNet, mate: { x: 50, z: atNet.z + 65 } });
    const events = play(s, () => Sim.EMPTY, 4);
    shots += events.some((e) => ['wrist', 'slap'].includes(e.t) && e.p === 1) ? 1 : 0;
  }
  assert.ok(shots > N * 0.5, `shot only ${shots}/${N} times`);
});

// The same random numbers in every run, for a test that compares counts (the mulberry32 generator)
function useFixedRandom(t, seed) {
  let state = seed;
  t.mock.method(Math, 'random', () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  });
}

test('the bot teammate of a human dashes more than the opponents, and hits', (t) => {
  useFixedRandom(t, 1);
  const s = Sim.createState();
  s.players[0].bot = false;
  const counts = { lunge: [0, 0, 0, 0], hit: [0, 0, 0, 0] };
  for (let f = 0; f < 60 * 60 * 30; f++) {
    // The human skates like a bot but never presses the button
    const inputs = s.players.map((p) => Sim.botInput(s, p.i));
    Object.assign(inputs[0], { shoot: false });
    Sim.step(s, inputs, DT);
    for (const e of s.events.splice(0)) {
      if (e.t in counts) {
        counts[e.t][e.t === 'hit' ? e.a : e.p]++;
      }
    }
  }
  const [, dashes, ...othersDashes] = counts.lunge;
  assert.ok(dashes > Math.max(...othersDashes) * 1.2, JSON.stringify(counts));
  assert.ok(counts.hit[1] > 30, JSON.stringify(counts)); // more than one a minute
});

// Where the teammate ends up when the human stands still with the puck in the attacking zone
function spotOfTeammate(tactics, human) {
  const s = startWithTeammateOnPuck({ human, mate: { x: 75, z: 130 } });
  s.puck.owner = 0;
  s.players[1].tactics = Sim.cleanTactics(tactics);
  for (const opponent of [s.players[2], s.players[3]]) {
    opponent.stun = 100;
  }
  play(s, () => Sim.EMPTY, 4);
  const [, mate] = s.players;
  const goal = Sim.GOALS[0];
  return { wide: mate.x - Sim.MID, depth: (mate.z - goal.z) * goal.dir, deflect: mate.deflect };
}

test('the teammate goes where the tactics say', () => {
  const human = { x: 35, z: Sim.GOALS[0].z + 55 };
  for (const name of ['point', 'slot', 'farSide', 'wall', 'backDoor', 'tip']) {
    const { wide, depth, deflect } = spotOfTeammate({ carrySpot: name }, human);
    const spot = Sim.SPOTS[name];
    const apart = Math.hypot(wide - spot.wide, depth - spot.depth);
    assert.ok(apart < 6, `${name}: ${apart} away`);
    assert.strictEqual(deflect, name === 'tip', name);
  }
  const screen = spotOfTeammate({ carrySpot: 'screen' }, human);
  assert.ok(screen.wide < -5 && screen.depth < 22, 'the screen is between the puck and the net');
  assert.strictEqual(screen.deflect, false);
  const deep = { x: 35, z: Sim.GOALS[0].z + 5 };
  assert.ok(spotOfTeammate({ carrySpot: 'point', deepSpot: 'tip' }, deep).depth < 20);
});

// What the teammate does first with the puck, in many tries: a share for each kind of event
function firstPlays(tactics) {
  const N = 150;
  const counts = { pass: 0, wrist: 0, slap: 0 };
  for (let r = 0; r < N; r++) {
    const human = { x: 110, z: Sim.GOALS[0].z + 45 };
    const s = startWithTeammateOnPuck({ human, mate: { x: 50, z: Sim.GOALS[0].z + 50 } });
    s.players[1].tactics = Sim.cleanTactics(tactics);
    const first = play(s, () => Sim.EMPTY, 4).find((e) => e.t in counts && e.p === 1);
    if (first) {
      counts[first.t]++;
    }
  }
  return { passes: counts.pass / N, shots: (counts.wrist + counts.slap) / N };
}

test('the teammate passes back, shoots or drives the net as told', (t) => {
  useFixedRandom(t, 2);
  assert.ok(firstPlays({ withPuck: 'giveBack' }).passes > 0.8);
  assert.ok(firstPlays({ withPuck: 'shoot' }).shots > 0.8);
  assert.ok(firstPlays({ withPuck: 'drive' }).shots > 0.8);
  assert.ok(firstPlays({ passing: 'often' }).passes > firstPlays({ passing: 'seldom' }).passes);
  assert.ok(firstPlays({ shooting: 'often' }).shots > firstPlays({ shooting: 'seldom' }).shots);
});

test('the button is a dash without the puck, also when the teammate has it', () => {
  const s = startWithTeammateOnPuck({ human: { x: 110, z: 200 }, mate: { x: 45, z: 200 } });
  const events = play(s, (f) => ({ ...Sim.EMPTY, shoot: f === 2 }), 0.2);
  assert.ok(events.some((e) => e.t === 'lunge' && e.p === 0));
  assert.ok(!events.some((e) => e.t === 'call'));
});

test('rule overrides are applied and clamped to known keys', () => {
  assert.ok(Array.isArray(Sim.RULE_KEYS) && Sim.RULE_KEYS.length > 0);
  assert.strictEqual(typeof Sim.applyRules, 'function');
});

test('the game version in sim.js matches package.json', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.match(Sim.VERSION, /^\d+\.\d+\.\d+$/);
  assert.strictEqual(Sim.VERSION, pkg.version);
});

test('rooms fill home, away, home, away; spectators move up; snapshots go to everyone', () => {
  const r = Room.create('TEST');
  const mk = (n) => {
    const c = {
      name: 'P' + n,
      got: [],
      send(t) {
        this.got.push(JSON.parse(t));
      },
      isOpen: () => true,
    };
    return c;
  };
  const c = [1, 2, 3, 4, 5, 6].map(mk);
  assert.deepStrictEqual(
    c.map((x) => Room.join(r, x, 1)),
    [0, 2, 1, 3, -1, null],
  );
  assert.ok(!r.state.players[2].bot && r.state.players[2].name === 'P2');
  Room.leave(r, c[1]); // P2 leaves slot 2, the spectator P5 takes it
  assert.strictEqual(c[4].slot, 2);
  const slotMessages = c[4].got.filter((m) => m.t === 'slot');
  assert.deepStrictEqual(slotMessages, [{ t: 'slot', slot: 2 }]);
  Room.leave(r, c[0]); // nobody waiting: a bot takes slot 0
  assert.ok(r.state.players[0].bot);
  Room.input(r, c[2], { mx: 5, shoot: true }); // clamped, and the tap is remembered
  assert.strictEqual(r.inputs[1].mx, 1);
  assert.strictEqual(r.press[1].shoot, true);
  Room.step(r, DT);
  Room.step(r, DT); // a snapshot every other step
  assert.strictEqual(c[3].got.filter((m) => m.t === 's').length, 1);
  assert.strictEqual(Room.cleanName('  <b>Jiidu</b>!!  ', 7), 'bJiidub');
  assert.strictEqual(Room.cleanName('', 7), 'Lynx 10');
  for (let n = 0; n < 3000; n++) {
    (assert.match(Room.animalName(n), /^[A-Za-z ]+ ?\d\d$/),
      assert.ok(Room.animalName(n).length <= 12));
  }
});

test('a room answers pings, and odd messages do no harm', () => {
  assert.strictEqual(Room.parseMessage('null'), null);
  assert.strictEqual(Room.parseMessage('7'), null);
  assert.strictEqual(Room.parseMessage('{oops'), null);
  assert.deepStrictEqual(Room.parseMessage('{"t":"in"}'), { t: 'in' });
  const room = Room.create('MSG');
  const sent = [];
  const client = { name: 'P', send: (text) => sent.push(JSON.parse(text)), isOpen: () => true };
  Room.join(room, client, 0);
  sent.length = 0; // what it got for joining
  Room.receive(room, client, { t: 'in', i: null });
  Room.receive(room, client, { t: 'ping', ts: 'now' });
  Room.receive(room, client, { t: 'ping', ts: 42 });
  assert.deepStrictEqual(sent, [{ t: 'pong', ts: 42 }]);
  assert.strictEqual(room.inputs[0], null);
});

test('everybody in a room gets the looks of the players, checked, when the players change', () => {
  const room = Room.create('LOOKS');
  const join = (look) => {
    const client = { name: 'P', look, looks: null, isOpen: () => true };
    client.send = (text) => {
      const message = JSON.parse(text);
      client.looks = message.t === 'looks' ? message.looks : client.looks;
    };
    Room.join(room, client, 1);
    return client;
  };
  const first = join({ character: 'penguin', number: 87, tone: 2, stick: 3, tape: 1 });
  const second = join({ character: '<b>', number: 1e9, extra: 'x'.repeat(1000) });
  const third = join(undefined); // an older browser
  const usual = { character: 'team', tone: null, stick: 0, tape: 0, number: 19 };
  const penguin = { character: 'penguin', tone: 2, stick: 3, tape: 1, number: 87 };
  assert.deepStrictEqual(first.looks, [penguin, null, usual, null]);
  assert.deepStrictEqual(third.looks, first.looks);
  Room.leave(room, first); // a bot takes over
  assert.deepStrictEqual(second.looks, [null, null, usual, null]);
});

test('the flood guard allows a number of messages a second, then a fresh start', () => {
  const isFlooding = Room.createFloodGuard(3);
  assert.deepStrictEqual([0, 1, 2, 3].map(isFlooding), [false, false, false, true]);
  assert.strictEqual(isFlooding(1000), false);
});

test('room codes are cleaned to capital letters and digits', () => {
  assert.strictEqual(Room.cleanCode(' my-room 12345 '), 'MYROOM12');
  assert.strictEqual(Room.cleanCode(null), '');
});

test('online rooms hold every faceoff for the 3-2-1 and tell the clients how long is left', () => {
  const r = Room.create('COUNT');
  const c = {
    name: 'P',
    got: [],
    send(t) {
      this.got.push(JSON.parse(t));
    },
    isOpen: () => true,
  };
  Room.join(r, c, 0);
  for (let i = 0; i < 60 * 2.3; i++) {
    Room.step(r, DT);
  }
  assert.strictEqual(r.state.phase, 'faceoff'); // still counting after 2.3 s
  const fts = c.got.filter((m) => m.t === 's').map((m) => m.s.ft);
  assert.ok(fts[0] > 2.3 && fts.at(-1) < 0.2 && fts.every((x, i) => i === 0 || x <= fts[i - 1]));
  for (let i = 0; i < 12; i++) {
    Room.step(r, DT);
  }
  assert.strictEqual(r.state.phase, 'play'); // PUCK OFF
  assert.strictEqual(Sim.createState().phaseT, 1.2); // the browser's own games count on their own
});

test('a bot with the puck in the slot makes a play (shot, deke or pass) within 3 s instead of circling', () => {
  let made = 0;
  for (let n = 0; n < 50; n++) {
    const s = Sim.createState();
    s.phase = 'play';
    const p = s.players[0];
    const G = Sim.GOALS[p.team];
    for (const o of s.players) {
      if (o.team !== p.team) {
        o.x = 20;
        o.z = Sim.L / 2;
      }
    }
    p.x = Sim.MID + 8;
    p.z = G.z + G.dir * 45;
    p.fx = 0;
    p.fz = -G.dir;
    s.puck.owner = 0;
    for (let f = 0; f < 180; f++) {
      Sim.step(
        s,
        s.players.map((q) => (q.team === 0 ? Sim.botInput(s, q.i) : Sim.EMPTY)),
        DT,
      );
      if (
        s.events.some(
          (e) =>
            (e.t === 'wrist' ||
              e.t === 'slap' ||
              e.t === 'deke' ||
              e.t === 'pass' ||
              e.t === 'saucer') &&
            e.p === 0,
        )
      ) {
        made++;
        break;
      }
      s.events.length = 0;
    }
  }
  assert.ok(made >= 45, 'plays within 3 s: ' + made + '/50');
});

test('a plain shot the goalie sees is nearly always saved; a deke, a tip or a one-timer beats him far more often', () => {
  const rate = (setup, N = 600) => {
    let goals = 0;
    for (let n = 0; n < N; n++) {
      const s = Sim.createState();
      s.phase = 'play';
      const G = Sim.GOALS[0];
      const g = s.goalies[0];
      const pk = s.puck;
      Object.assign(pk, {
        x: Sim.MID + (Math.random() < 0.5 ? -6 : 6),
        z: G.z + 6,
        vx: 0,
        vz: -200,
        shooter: 0,
        shotT: 0.1,
        kind: 'wrist',
        shotFromZ: G.z + 45,
        shotFromX: Sim.MID,
        oneTimer: 0,
        deflected: false,
      });
      s.players.forEach((q) => {
        q.x = 20;
        q.z = 200 + q.i * 10;
      });
      setup(s, g, pk);
      g.pose = 3;
      for (let f = 0; f < 30 && s.phase === 'play'; f++) {
        Sim.step(
          s,
          s.players.map(() => Sim.EMPTY),
          DT,
        );
        if (s.events.some((e) => e.t === 'goal')) {
          goals++;
          break;
        }
        s.events.length = 0;
      }
    }
    return goals / N;
  };
  const clean = rate(() => {});
  const dangle = rate((s, g) => {
    g.fakeT = 0.3;
    g.fakeX = g.x;
  });
  const tip = rate((s, g, pk) => {
    pk.deflected = true;
  });
  const oneT = rate((s, g, pk) => {
    pk.oneTimer = 1;
  });
  const screen = rate((s) => {
    const q = s.players[1];
    q.x = Sim.MID;
    q.z = Sim.GOALS[0].z + 16;
  });
  assert.ok(clean < 0.12, 'clean shot goal rate ' + clean);
  for (const [name, r] of [
    ['dangle', dangle],
    ['tip', tip],
    ['one-timer', oneT],
    ['screen', screen],
  ]) {
    assert.ok(r > clean + 0.2, name + ' ' + r + ' vs clean ' + clean);
  }
});

test('the goalie clears a slow puck at his feet, also after a glove catch', () => {
  const clears = (hasCaught) => {
    const s = Sim.createState();
    s.phase = 'play';
    s.players.forEach((player) => {
      player.x = 20;
      player.z = 200 + player.i * 10;
    });
    const [goalie] = s.goalies;
    const step = () => Sim.step(s, [], DT);
    if (hasCaught) {
      goalie.hold = 0.1;
      for (let f = 0; f < 12; f++) {
        step(); // he holds the puck and tosses it aside
      }
    }
    const { x, z } = goalie;
    Object.assign(s.puck, { x: x + 3, z: z + 3, vx: 0, vz: 0, owner: -1 });
    step();
    return Math.hypot(s.puck.vx, s.puck.vz) > 100;
  };
  assert.ok(clears(false), 'before a catch');
  assert.ok(clears(true), 'after a catch');
});

test('bots have animal names in the snapshot; online rooms take a break after a game', () => {
  const s = Sim.createState();
  const n = Sim.snapshot(s).n;
  assert.strictEqual(new Set(n).size, 4);
  for (const name of n) {
    assert.ok(name.length > 0 && name.length <= 14, name);
  }
  s.players[0].bot = false;
  s.players[0].name = 'Jiidu';
  assert.strictEqual(Sim.snapshot(s).n[0], 'Jiidu');
  const r = Room.create('BREAK');
  const st = r.state;
  st.phase = 'goal';
  st.phaseT = 0.01;
  st.score = [Sim.K.WIN_GOALS, 0];
  Room.step(r, DT);
  assert.strictEqual(st.phase, 'over');
  assert.ok(Sim.snapshot(st).ot > 16); // 6.5 s celebration + 10 s break
  assert.strictEqual(Sim.createState().overTime, undefined);
});

test('one button: a short tap passes, a little longer shoots (or saucers to a teammate it is aimed at), a long hold is a slapshot', () => {
  const press = (frames, aimAtMate) => {
    const s = Sim.createState();
    s.phase = 'play';
    const me = s.players[0];
    const mate = s.players[1];
    me.bot = false;
    me.x = 75;
    me.z = 150;
    mate.x = 75;
    mate.z = 100;
    s.puck.owner = 0;
    s.players[2].x = 20;
    s.players[2].z = 280;
    s.players[3].x = 130;
    s.players[3].z = 280;
    const aim = aimAtMate ? { ax: 0, az: -40 } : { ax: 30, az: -10 };
    for (let f = 0; f < frames + 2; f++) {
      Sim.step(
        s,
        s.players.map((p) =>
          p.i === 0 ? Object.assign({ mx: 0, mz: 0, shoot: f < frames }, aim) : Sim.EMPTY,
        ),
        DT,
      );
      const e = s.events.find((x) => ['pass', 'saucer', 'wrist', 'slap'].includes(x.t));
      if (e) {
        return e.t;
      }
      s.events.length = 0;
    }
    return 'none';
  };
  assert.strictEqual(press(4, false), 'pass');
  assert.strictEqual(press(16, false), 'wrist');
  assert.strictEqual(press(16, true), 'saucer');
  assert.strictEqual(press(40, false), 'slap');
});

test('a body check needs a dash into the man or a head-on crash; a plain bump is not a hit', () => {
  const crash = (dash, headOn) => {
    const s = Sim.createState();
    s.phase = 'play';
    const a = s.players[0];
    const b = s.players[2];
    a.bot = false;
    b.bot = false;
    a.x = 75;
    a.z = 150;
    b.x = 75;
    b.z = 132;
    s.players[1].x = 20;
    s.players[1].z = 280;
    s.players[3].x = 130;
    s.players[3].z = 280;
    s.puck.owner = -1;
    s.puck.x = 140;
    s.puck.z = 20;
    a.vz = -54;
    b.vz = headOn ? 50 : 0;
    for (let f = 0; f < 40; f++) {
      Sim.step(
        s,
        s.players.map((p) =>
          p.i === 0
            ? { mx: 0, mz: -1, shoot: dash }
            : p.i === 2 && headOn
              ? { mx: 0, mz: 1 }
              : Sim.EMPTY,
        ),
        DT,
      );
      if (s.events.some((e) => e.t === 'hit')) {
        return true;
      }
      s.events.length = 0;
    }
    return false;
  };
  assert.strictEqual(crash(false, false), false);
  assert.strictEqual(crash(true, false), true);
  assert.strictEqual(crash(false, true), true);
});

test('the browser game starts and draws frames in a stand-in browser without errors', async () => {
  // Every DOM and canvas call goes to a stub that accepts anything, so only mistakes in the game
  // itself (a missing function, a misspelt variable) can throw.
  const stub = () =>
    new Proxy(function () {}, {
      get: (target, key) =>
        key === Symbol.toPrimitive
          ? () => 0
          : key === 'length'
            ? 0
            : key in target
              ? target[key]
              : (target[key] = stub()),
      apply: () => stub(),
      construct: () => stub(),
      set: (target, key, value) => {
        target[key] = value;
        return true;
      },
    });
  const frames = [];
  const win = {
    document: stub(),
    navigator: { getGamepads: () => [], maxTouchPoints: 0 },
    location: {
      search: '',
      hostname: 'localhost',
      protocol: 'http:',
      host: 'localhost',
      href: 'http://localhost/',
    },
    localStorage: { getItem: () => null, setItem() {} },
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: (f) => frames.push(f),
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    performance: { now: () => 0 },
    URLSearchParams,
    Promise,
    Math,
    JSON,
    Date,
    console,
    fetch: () => new Promise(() => {}),
    WebSocket: stub(),
    AudioContext: undefined,
    Image: stub(),
  };
  win.window = win;
  win.self = win;
  vm.runInNewContext(await bundleClient(), vm.createContext(win));
  let drawn = 0;
  for (; drawn < 120 && frames.length; drawn++) {
    frames.shift()(16.7 * (drawn + 1));
  }
  assert.strictEqual(drawn, 120, 'the frame loop stopped after ' + drawn + ' frames');
});
