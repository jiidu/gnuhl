// A human calls for the puck from a bot teammate: how often the pass arrives (opponents placed at random).
const Sim = require('../../public/sim.js');
let ok = 0;
let N = 300;
let tsum = 0;
for (let r = 0; r < N; r++) {
  const t = Sim.createState();
  t.phase = 'play';
  const me = t.players[0];
  me.bot = false;
  const mate = t.players[1];
  // a few seconds of normal play first so the bots are mid-action
  me.x = 40 + Math.random() * 70;
  me.z = 120 + Math.random() * 80;
  mate.x = 40 + Math.random() * 70;
  mate.z = 120 + Math.random() * 80;
  t.puck.owner = 1;
  let f = 0;
  let called = false;
  let got = false;
  for (; f < 60 * 4; f++) {
    const press = f === 20;
    Sim.step(
      t,
      t.players.map((p) => (p.i === 0 ? { mx: 0, mz: 0, shoot: press } : Sim.botInput(t, p.i))),
      1 / 60,
    );
    t.events.length = 0;
    if (f > 20 && t.puck.owner === 0) {
      got = true;
      break;
    }
    if (f > 20 && t.puck.owner >= 2) {
      break;
    }
  }
  if (got) {
    ok++;
    tsum += (f - 20) / 60;
  }
}
console.log(
  'teammate passed to me after the call',
  Math.round((100 * ok) / N) + '%',
  'avg arrival',
  (tsum / Math.max(1, ok)).toFixed(2) + 's',
);
