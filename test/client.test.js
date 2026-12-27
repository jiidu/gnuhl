// GnuHL – automated checks for the parts of the client that need no browser. Run with: npm test
import test from 'node:test';
import assert from 'node:assert';
import { STICK_COUNT, TAPE_COUNT } from '../public/look.js';
import { PLAYBOOK } from '../public/sim.js';
import { TEAM_DB } from '../public/client/team-data.js';

// A stand-in for the browser's storage. The modules read it when they load, so it is filled first.
const stored = new Map([
  ['gnuhl.player', JSON.stringify({ character: 'penguin', number: 500, stick: 'x', tape: 2 })],
  ['gnuhl.teammate', JSON.stringify({ name: 'Gordie', character: 'gnu', stick: 99 })],
  ['gnuhl.tactics', JSON.stringify({ passing: 'often', shooting: 'always', carrySpot: 'tip' })],
  ['gnuhl.story', JSON.stringify({ team: 999, wins: -4 })],
]);
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  },
});
const { STICKS, TAPES, changeOwnLook, changeTeammateLook, lookOfTeammate, ownLook, teammateName } =
  await import('../public/client/own-player.js');
const { changeTactics, choosePlay, tactics } = await import('../public/client/tactics.js');
const Story = await import('../public/client/story.js');

const indexOf = (abbr) => TEAM_DB.findIndex((team) => team.abbr === abbr);

test('Pittsburgh is the Tux, and its players are penguins', () => {
  const pittsburgh = TEAM_DB[indexOf('PIT')];
  assert.strictEqual(pittsburgh.name, 'Tux');
  assert.strictEqual(pittsburgh.character, 'penguin');
  assert.strictEqual(TEAM_DB[indexOf('MTL')].character, null);
});

test('a saved player with impossible settings gets the defaults for them only', () => {
  assert.strictEqual(ownLook.character, 'penguin');
  assert.strictEqual(ownLook.tape, 2);
  assert.strictEqual(ownLook.number, 19);
  assert.strictEqual(ownLook.stick, 0);
});

test('there is a colour for every stick and tape that a look may have', () => {
  assert.strictEqual(STICKS.length, STICK_COUNT);
  assert.strictEqual(TAPES.length, TAPE_COUNT);
});

test('changes to the own player are checked and remembered', () => {
  changeOwnLook({ number: 87, tone: 99 });
  assert.strictEqual(ownLook.number, 87);
  assert.strictEqual(ownLook.tone, null);
  changeOwnLook({ number: 0 });
  changeOwnLook({ number: NaN });
  assert.strictEqual(JSON.parse(stored.get('gnuhl.player')).number, 87);
});

test('the teammate has a look of its own, and never the same number as the player', () => {
  assert.strictEqual(teammateName(), 'Gordie');
  assert.strictEqual(lookOfTeammate().character, 'gnu');
  assert.strictEqual(lookOfTeammate().stick, 0);
  assert.strictEqual(lookOfTeammate().number, 7);
  changeOwnLook({ number: 7 });
  assert.strictEqual(lookOfTeammate().number, 19);
  changeOwnLook({ number: 19 });
  changeTeammateLook({ number: 19 });
  assert.strictEqual(lookOfTeammate().number, 7);
});

test('saved tactics are checked, and a set play changes only its own steps', () => {
  assert.strictEqual(tactics.passing, 'often');
  assert.strictEqual(tactics.shooting, 'normal');
  assert.strictEqual(tactics.carrySpot, 'tip');
  changeTactics({ hitting: 'never', madeUp: 1 });
  assert.strictEqual(tactics.hitting, 'normal');
  assert.ok(!('madeUp' in tactics));
  choosePlay('giveAndGo');
  assert.deepStrictEqual(tactics, {
    passing: 'often',
    shooting: 'normal',
    hitting: 'normal',
    ...PLAYBOOK.giveAndGo,
  });
  assert.deepStrictEqual(JSON.parse(stored.get('gnuhl.tactics')), tactics);
});

test('a broken saved story starts from the beginning', () => {
  assert.strictEqual(Story.story.wins, 0);
  assert.ok(TEAM_DB[Story.story.team]);
});

test('every opponent of the story exists and is better than the one before', () => {
  for (let chapter = 0; chapter < Story.CHAPTER_COUNT; chapter++) {
    assert.ok(TEAM_DB[Story.chapterAt(chapter).team], `chapter ${chapter}`);
    assert.ok(!Story.chapterAt(chapter).text.includes('{'));
    if (chapter > 0) {
      const before = Story.opponentSkill(chapter - 1);
      const now = Story.opponentSkill(chapter);
      assert.ok(now.speed > before.speed && now.goalie > before.goalie);
      assert.ok(now.stealing > before.stealing && now.thinking < before.thinking);
    }
  }
});

test('the own team is never the opponent, and only a win takes the story on', () => {
  const { story } = Story;
  story.team = indexOf('PIT');
  assert.notStrictEqual(Story.chapterAt(Story.CHAPTER_COUNT - 1).team, story.team);
  Story.finishStoryGame(false);
  assert.strictEqual(story.wins, 0);
  assert.strictEqual(story.lastResult, 'lost');
  Story.finishStoryGame(true);
  assert.strictEqual(story.wins, 1);
  Story.changeStoryTeam(1);
  assert.strictEqual(story.team, indexOf('PIT'), 'the team stays after the first win');
  story.wins = Story.CHAPTER_COUNT;
  assert.ok(Story.isStoryOver());
  Story.restartStory();
  assert.strictEqual(JSON.parse(stored.get('gnuhl.story')).wins, 0);
});
