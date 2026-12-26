// The human stands in front of the net with the stick down (right button held); his bot teammate has
// the puck at the blue line. How often the bot shoots for the tip, and how often it goes in.
// Then the human carries the puck in: how often the bot is at the point to take a pass.
const Sim = require('../../public/sim.js');
const N = 300;
const r = { shot: 0, tip: 0, goal: 0 };
for (let n = 0; n < N; n++) {
  const s = Sim.createState();
  s.phase = 'play';
  const me = s.players[0];
  const bot = s.players[1];
  const G = Sim.GOALS[0];
  me.bot = false;
  me.x = Sim.MID + (Math.random() - 0.5) * 10;
  me.z = G.z + 12;
  me.fx = 0;
  me.fz = 1;
  bot.x = Sim.MID + (Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 15);
  bot.z = G.z + 72;
  s.puck.owner = 1;
  s.players[2].x = 30 + Math.random() * 90;
  s.players[2].z = G.z + 30 + Math.random() * 30;
  s.players[3].x = 30 + Math.random() * 90;
  s.players[3].z = G.z + 90 + Math.random() * 40;
  let shot = false;
  let tipped = false;
  for (let f = 0; f < 60 * 3; f++) {
    Sim.step(
      s,
      s.players.map((p) =>
        p.i === 0
          ? { mx: 0, mz: 0, ax: 0, az: 8, pass: true, deflect: true }
          : Sim.botInput(s, p.i),
      ),
      1 / 60,
    );
    for (const e of s.events) {
      if ((e.t === 'wrist' || e.t === 'slap') && e.p === 1) {
        shot = true;
      }
      if (e.t === 'deflect' && e.p === 0) {
        tipped = true;
      }
      if (e.t === 'goal' && e.team === 0) {
        r.goal++;
      }
    }
    s.events.length = 0;
    if (s.phase !== 'play') {
      break;
    }
  }
  if (shot) {
    r.shot++;
  }
  if (tipped) {
    r.tip++;
  }
}
console.log(
  'bot at the point, me at the net: shot',
  Math.round((100 * r.shot) / N) + '%',
  ' tipped',
  Math.round((100 * r.tip) / N) + '%',
  ' goal',
  Math.round((100 * r.goal) / N) + '%',
);
let atPoint = 0;
for (let n = 0; n < N; n++) {
  const s = Sim.createState();
  s.phase = 'play';
  const me = s.players[0];
  const bot = s.players[1];
  const G = Sim.GOALS[0];
  me.bot = false;
  me.x = 40 + Math.random() * 70;
  me.z = G.z + 140;
  s.puck.owner = 0;
  bot.x = 40 + Math.random() * 70;
  bot.z = G.z + 150;
  for (let f = 0; f < 60 * 5; f++) {
    const inZ = me.z < G.z + 70; // stop on the half wall
    Sim.step(
      s,
      s.players.map((p) =>
        p.i === 0
          ? { mx: inZ ? 0 : 0.1, mz: inZ ? 0 : -1, ax: 0, az: -8 }
          : p.i === 1
            ? Sim.botInput(s, 1)
            : Sim.EMPTY,
      ),
      1 / 60,
    );
    s.events.length = 0;
  }
  if (bot.z > G.z + 60 && bot.z < G.z + 85 && Math.abs(bot.x - Sim.MID) > 12) {
    atPoint++;
  }
}
console.log(
  'I carry it into the zone: bot waiting at the point',
  Math.round((100 * atPoint) / N) + '%',
);
