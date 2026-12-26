// Shooting from the slot and the blue line with a bot defender in the lane: goal, save, block and turnover rates.
const Sim = require('../../public/sim.js');
function trial(hold, zFromGoal) {
  const s = Sim.createState();
  s.phase = 'play';
  const me = s.players[0];
  me.bot = false;
  s.puck.owner = 0;
  const g = Sim.GOALS[0];
  me.x = 55 + Math.random() * 40;
  me.z = g.z + zFromGoal;
  me.fx = 0;
  me.fz = -1;
  s.players[1].x = 20;
  s.players[1].z = 280;
  const d = s.players[2];
  d.x = me.x + (Math.random() - 0.5) * 20;
  d.z = me.z - 25 - Math.random() * 15;
  d.fz = 1;
  s.players[3].x = 140;
  s.players[3].z = 280;
  const tx = Sim.MID + (Math.random() < 0.5 ? -1 : 1) * 6.5;
  const frames = Math.round(hold * 60);
  for (let f = 0; f < frames + 180; f++) {
    const ins = s.players.map((p) =>
      p.i === 0
        ? { mx: 0, mz: 0, ax: tx - me.x, az: g.z - me.z, shoot: f < frames }
        : p.i === 2
          ? Sim.botInput(s, 2)
          : Sim.EMPTY,
    );
    Sim.step(s, ins, 1 / 60);
    for (const e of s.events) {
      if (e.t === 'goal') {
        return 'goal';
      }
      if (e.t === 'save') {
        return 'save';
      }
      if (e.t === 'hit' && e.b === 0) {
        return 'hit';
      }
    }
    s.events.length = 0;
    if (s.puck.owner > 0) {
      return 'lost';
    }
  }
  return 'miss';
}
const N = 400;
for (const [name, hold, d] of [
  ['slot wrist (defender)', 0.25, 55],
  ['slot slap 0.8s (def)', 0.8, 55],
  ['blue line slap (def)', 1.1, 92],
]) {
  const r = { goal: 0, save: 0, miss: 0, hit: 0, lost: 0 };
  for (let i = 0; i < N; i++) {
    r[trial(hold, d)]++;
  }
  console.log(
    name.padEnd(22),
    Object.entries(r)
      .map(([k, v]) => k + ' ' + Math.round((100 * v) / N) + '%')
      .join('  '),
  );
}
