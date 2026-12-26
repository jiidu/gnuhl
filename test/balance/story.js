// Story mode: how hard each chapter is. Two bots of the usual skill play in the place of the human
// and his teammate, so the numbers show how the chapters compare, not how a human does.
import { CHAPTER_COUNT, opponentSkill } from '../../public/client/story.js';
import * as Sim from '../../public/sim.js';

const GAMES = 60;
const LONGEST_GAME = 60 * 60 * 20; // steps

function playGame(skill) {
  const s = Sim.createState();
  s.skills[1] = skill;
  for (let step = 0; step < LONGEST_GAME && s.phase !== 'over'; step++) {
    if (s.phase === 'goal') {
      s.phaseT = 0; // no need to celebrate
    }
    const inputs = s.players.map(({ i }) => Sim.botInput(s, i));
    Sim.step(s, inputs, Sim.STEP_SECONDS);
    s.events.length = 0;
  }
  return s.score;
}

for (let chapter = 0; chapter < CHAPTER_COUNT; chapter++) {
  let wins = 0;
  const goals = [0, 0];
  for (let game = 0; game < GAMES; game++) {
    const [own, others] = playGame(opponentSkill(chapter));
    wins += own > others ? 1 : 0;
    goals[0] += own;
    goals[1] += others;
  }
  const average = goals.map((count) => (count / GAMES).toFixed(1)).join('-');
  console.log(`chapter ${chapter + 1}: won ${Math.round((100 * wins) / GAMES)}%, goals ${average}`);
}
