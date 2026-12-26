// A human rushes up the ice with the puck against two bots: how often he reaches the slot.
import * as Sim from '../../public/sim.js';
let reached = 0;
const N = 200;
for (let r = 0; r < N; r++) {
  const t = Sim.createState();
  t.phase = 'play';
  const me = t.players[0];
  me.bot = false;
  t.puck.owner = 0;
  me.x = 75;
  me.z = 200;
  t.players[1].x = 20;
  t.players[1].z = 280;
  const G = Sim.GOALS[0];
  for (let f = 0; f < 60 * 10; f++) {
    const w = Math.sin(f / 25) * 0.6;
    Sim.step(
      t,
      t.players.map((p) =>
        p.i === 0
          ? { mx: w, mz: -1, ax: w * 6, az: -10 }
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
    if (me.z < G.z + 50) {
      reached++;
      break;
    }
  }
}
console.log('reached the slot with the puck', Math.round((100 * reached) / N) + '%');
