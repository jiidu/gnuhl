// The bot teammate of a human: how often it passes, and how many of the passes arrive. The human
// is played by a bot that never presses the button without the puck.
import * as Sim from '../../public/sim.js';

const HUMAN = 0;
const TEAMMATE = 1;
const MINUTES = 60;
const STEPS = MINUTES * 60 * 60;

function humanInput(s) {
  const input = Sim.botInput(s, HUMAN);
  const hasPuck = s.puck.owner === HUMAN;
  return { ...input, poke: false, dash: false, shoot: hasPuck && (input.shoot || input.pass) };
}

const s = Sim.createState();
s.players[HUMAN].bot = false;
const counts = { passes: 0, arrived: 0, tipGoals: 0 };
let isOnItsWay = false;

for (let step = 0; step < STEPS; step++) {
  const inputs = s.players.map(({ i }) => (i === HUMAN ? humanInput(s) : Sim.botInput(s, i)));
  Sim.step(s, inputs, Sim.STEP_SECONDS);
  for (const event of s.events) {
    if (event.t === 'pass' && event.p === TEAMMATE) {
      counts.passes++;
      isOnItsWay = true;
    }
    if (event.t === 'goal' && event.team === 0 && event.how.includes('tip')) {
      counts.tipGoals++;
    }
  }
  s.events.length = 0;
  if (isOnItsWay && s.puck.owner >= 0) {
    counts.arrived += s.puck.owner === HUMAN ? 1 : 0;
    isOnItsWay = false;
  }
}

console.log(
  'bot teammate: passes per minute',
  (counts.passes / MINUTES).toFixed(1),
  'arrive',
  Math.round((100 * counts.arrived) / counts.passes) + '%',
  'tip-in goals per minute',
  (counts.tipGoals / MINUTES).toFixed(2),
);
