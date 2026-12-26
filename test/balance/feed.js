// A human passes (a short tap, aimed a little ahead of him) to his bot teammate from random spots, opponents playing: how often the bot catches it.
import * as Sim from '../../public/sim.js';
let ok = 0;
let opp = 0;
const N = 400;
for (let r = 0; r < N; r++) {
  const s = Sim.createState();
  s.phase = 'play';
  const me = s.players[0];
  const m = s.players[1];
  me.bot = false;
  s.puck.owner = 0;
  me.x = 30 + Math.random() * 90;
  me.z = 60 + Math.random() * 180;
  m.x = 30 + Math.random() * 90;
  m.z = 60 + Math.random() * 180;
  m.vx = (Math.random() - 0.5) * 90;
  m.vz = (Math.random() - 0.5) * 90;
  for (const o of [s.players[2], s.players[3]]) {
    o.x = 20 + Math.random() * 110;
    o.z = 40 + Math.random() * 220;
  }
  let out = '';
  for (let f = 0; f < 150 && !out; f++) {
    Sim.step(
      s,
      s.players.map((p) =>
        p.i === 0
          ? {
              mx: 0,
              mz: 0,
              ax: m.x + m.vx * 0.3 - me.x,
              az: m.z + m.vz * 0.3 - me.z,
              shoot: f >= 2 && f < 5,
            }
          : Sim.botInput(s, p.i),
      ),
      1 / 60,
    );
    s.events.length = 0;
    if (f > 4 && s.puck.owner === 1) {
      out = 'ok';
    } else if (f > 4 && s.puck.owner >= 2) {
      out = 'opp';
    }
  }
  if (out === 'ok') {
    ok++;
  }
  if (out === 'opp') {
    opp++;
  }
}
console.log(
  'pass to bot teammate caught',
  Math.round((100 * ok) / N) + '%',
  ' picked off',
  Math.round((100 * opp) / N) + '%',
);
