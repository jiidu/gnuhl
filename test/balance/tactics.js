// What the tactics of a human's bot teammate do: how much he passes, shoots, hits and scores with
// each of them. The human is played by a bot that never presses the button without the puck.
import * as Sim from '../../public/sim.js';

const HUMAN = 0;
const TEAMMATE = 1;
const MINUTES = 40;
const STEPS = MINUTES * 60 * 60;

function humanInput(s) {
  const input = Sim.botInput(s, HUMAN);
  const hasPuck = s.puck.owner === HUMAN;
  return { ...input, poke: false, dash: false, shoot: hasPuck && (input.shoot || input.pass) };
}

function measure(tactics) {
  const s = Sim.createState();
  s.players[HUMAN].bot = false;
  s.players[TEAMMATE].tactics = Sim.cleanTactics(tactics);
  const counts = { passes: 0, shots: 0, hits: 0, goals: 0, against: 0 };
  for (let step = 0; step < STEPS; step++) {
    const inputs = s.players.map(({ i }) => (i === HUMAN ? humanInput(s) : Sim.botInput(s, i)));
    Sim.step(s, inputs, Sim.STEP_SECONDS);
    for (const event of s.events.splice(0)) {
      const isMates = event.p === TEAMMATE;
      counts.passes += event.t === 'pass' && isMates ? 1 : 0;
      counts.shots += ['wrist', 'slap'].includes(event.t) && isMates ? 1 : 0;
      counts.hits += event.t === 'hit' && event.a === TEAMMATE ? 1 : 0;
      counts.goals += event.t === 'goal' && event.team === 0 ? 1 : 0;
      counts.against += event.t === 'goal' && event.team === 1 ? 1 : 0;
    }
  }
  return Object.entries(counts)
    .map(([name, count]) => `${name} ${(count / MINUTES).toFixed(2)}`)
    .join('  ');
}

const CASES = {
  ...Sim.PLAYBOOK,
  'drives the net': { withPuck: 'drive' },
  'passes seldom': { passing: 'seldom' },
  'passes often': { passing: 'often' },
  'shoots seldom': { shooting: 'seldom' },
  'shoots often': { shooting: 'often' },
  'hits seldom': { hitting: 'seldom' },
  'hits often': { hitting: 'often' },
};

console.log('bot teammate, per minute:');
for (const [name, tactics] of Object.entries(CASES)) {
  console.log(name.padEnd(15), measure(tactics));
}
