// Cross-ice pass and a quick shot, against carrying the same puck to the same spot and shooting.
const Sim = require('../../public/sim.js');
function trial(oneTimer) {
  const s = Sim.createState();
  s.phase = 'play';
  const me = s.players[0];
  const mate = s.players[1];
  const G = Sim.GOALS[0];
  me.bot = false;
  mate.bot = false;
  const side = Math.random() < 0.5 ? -1 : 1;
  me.x = Sim.MID + side * 18;
  me.z = G.z + 38;
  mate.x = Sim.MID - side * 28;
  mate.z = G.z + 45;
  s.players.forEach((q) => {
    if (q.team) {
      q.x = 20 + q.i * 30;
      q.z = 250;
    }
  });
  s.puck.owner = oneTimer ? 1 : 0;
  s.goalies[1].x = Sim.MID - side * 8; // the goalie is set on the passer's side
  let pressAt = -1;
  for (let f = 0; f < 60 * 3; f++) {
    if (pressAt < 0 && s.puck.owner === 0 && f > (oneTimer ? 0 : 30)) {
      pressAt = f;
    } // a 0.18 s press: a wrist shot
    const ins = s.players.map((p) =>
      p.i === 0
        ? {
            mx: 0,
            mz: 0,
            ax: Sim.MID + side * 6.5 - me.x,
            az: G.z - me.z,
            shoot: pressAt >= 0 && f - pressAt < 11,
          }
        : p.i === 1
          ? { mx: 0, mz: 0, ax: me.x - mate.x, az: me.z - mate.z, shoot: f >= 1 && f < 4 }
          : Sim.EMPTY,
    ); // a short tap at me: a pass
    Sim.step(s, ins, 1 / 60);
    for (const e of s.events) {
      if (e.t === 'goal') {
        return 'goal';
      }
      if (e.t === 'save') {
        return 'save';
      }
    }
    s.events.length = 0;
  }
  return 'miss';
}
for (const o of [false, true]) {
  const r = { goal: 0, save: 0, miss: 0 };
  const N = 500;
  for (let i = 0; i < N; i++) {
    r[trial(o)]++;
  }
  console.log(
    (o ? 'one-timer off a cross pass' : 'held, then shot').padEnd(28),
    Object.entries(r)
      .map(([k, v]) => k + ' ' + Math.round((100 * v) / N) + '%')
      .join('  '),
  );
}
