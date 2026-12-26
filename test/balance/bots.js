// Bot strength: 2 human-like idle players vs 2 bots is not meaningful, so measure
// (a) goals per minute in bot-vs-bot, (b) how fast a bot steals from a slow human carrier.
import * as Sim from '../../public/sim.js';
const s = Sim.createState();
const c = {};
const mins = 10;
for (let f = 0; f < 60 * 60 * mins; f++) {
  Sim.step(
    s,
    s.players.map((p) => Sim.botInput(s, p.i)),
    1 / 60,
  );
  for (const e of s.events) {
    c[e.t] = (c[e.t] || 0) + 1;
  }
  s.events.length = 0;
}
console.log(
  'bot-vs-bot per minute: goals',
  (c.goal / mins).toFixed(1),
  'hits',
  ((c.hit || 0) / mins).toFixed(1),
  'steals',
  ((c.steal || 0) / mins).toFixed(1),
);
let tot = 0;
const n = 40;
for (let r = 0; r < n; r++) {
  const t = Sim.createState();
  t.phase = 'play';
  const me = t.players[0];
  me.bot = false;
  t.puck.owner = 0;
  me.x = 75;
  me.z = 200;
  let f = 0;
  for (; f < 60 * 15; f++) {
    // human skates in a slow circle with the puck
    const a = f / 60;
    Sim.step(
      t,
      t.players.map((p) =>
        p.i === 0
          ? { mx: Math.cos(a), mz: Math.sin(a), ax: Math.cos(a) * 8, az: Math.sin(a) * 8 }
          : p.i === 1
            ? Sim.EMPTY
            : Sim.botInput(t, p.i),
      ),
      1 / 60,
    );
    t.events.length = 0;
    if (t.puck.owner !== 0) {
      break;
    }
  }
  tot += f / 60;
}
console.log('human keeps the puck vs 2 bots for avg', (tot / n).toFixed(1), 's');
