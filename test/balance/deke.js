// A quick forehand-backhand deke before shooting, against a plain wrist shot: how often the goalie bites and the shot goes in.
import * as Sim from '../../public/sim.js';
function trial(deke) {
  const s = Sim.createState();
  s.phase = 'play';
  const me = s.players[0];
  me.bot = false;
  s.puck.owner = 0;
  const g = Sim.GOALS[0];
  me.x = 65 + Math.random() * 20;
  me.z = g.z + 40 + Math.random() * 10;
  s.players.forEach((q) => {
    if (q.i) {
      q.x = 20 + q.i * 30;
      q.z = 270;
    }
  });
  const side = Math.random() < 0.5 ? -1 : 1;
  let f = 0;
  let fooled = false;
  // deke: blade forehand -> backhand across the body over ~0.25 s, then shoot to the far side
  const seq = deke ? 18 : 2;
  for (; f < seq + 140; f++) {
    let ax;
    const az = -10;
    if (deke && f < seq) {
      ax = (f < 8 ? -side : side) * 14;
    } else {
      ax = 0;
    }
    const shootNow = f >= seq && f < seq + 11; // a 0.18 s press: a shot
    const aimX = f >= seq ? Sim.MID + side * 6.5 - me.x : ax;
    const aimZ = f >= seq ? g.z - me.z : az;
    const ins = s.players.map((p) =>
      p.i === 0 ? { mx: 0, mz: 0, ax: aimX, az: aimZ, shoot: shootNow } : Sim.EMPTY,
    );
    Sim.step(s, ins, 1 / 60);
    for (const e of s.events) {
      if (e.t === 'deke' && e.goalie) {
        fooled = true;
      }
      if (e.t === 'goal') {
        return ['goal', fooled];
      }
      if (e.t === 'save') {
        return ['save', fooled];
      }
    }
    s.events.length = 0;
  }
  return ['miss', fooled];
}
for (const d of [false, true]) {
  const r = { goal: 0, save: 0, miss: 0 };
  let fooled = 0;
  const N = 500;
  for (let i = 0; i < N; i++) {
    const [o, f] = trial(d);
    r[o]++;
    if (f) {
      fooled++;
    }
  }
  console.log(
    (d ? 'deke then shoot far side' : 'plain wrist shot').padEnd(26),
    'goal',
    Math.round((100 * r.goal) / N) + '%',
    ' save',
    Math.round((100 * r.save) / N) + '%',
    d ? ' goalie faked ' + Math.round((100 * fooled) / N) + '%' : '',
  );
}
