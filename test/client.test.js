// GnuHL – automated checks for the parts of the client that need no browser. Run with: npm test
import test from 'node:test';
import assert from 'node:assert';
import { TEAM_DB } from '../public/client/team-data.js';

// A stand-in for the browser's storage. The modules read it when they load, so it is filled first.
const stored = new Map([
  ['gnuhl.player', JSON.stringify({ character: 'penguin', number: 500, stick: 'x', tape: 2 })],
]);
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
  },
});
const { changeOwnLook, ownLook } = await import('../public/client/own-player.js');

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

test('changes to the own player are checked and remembered', () => {
  changeOwnLook({ number: 87, tone: 99 });
  assert.strictEqual(ownLook.number, 87);
  assert.strictEqual(ownLook.tone, null);
  changeOwnLook({ number: 0 });
  changeOwnLook({ number: NaN });
  assert.strictEqual(JSON.parse(stored.get('gnuhl.player')).number, 87);
});
