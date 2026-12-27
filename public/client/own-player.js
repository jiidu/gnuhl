// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// What the player's own character and the bot teammate look like. Both are remembered in this
// browser.
import { cleanLook, isValidSetting } from '../look.js';
import { cleanName } from '../room.js';
import { mix } from './colors.js';
import { load, save } from './storage.js';

const withShade = ([name, color]) => ({ name, color, shade: mix(color, '#000000', 0.38) });

// The first stick and tape are the ones that everybody else has
export const STICKS = [
  ['WOOD', '#784810'],
  ['BLACK', '#282830'],
  ['WHITE', '#e8ecf4'],
  ['RED', '#d02020'],
  ['BLUE', '#2060d8'],
  ['GREEN', '#18883c'],
  ['ORANGE', '#f07818'],
  ['PINK', '#f060a8'],
].map(withShade);

export const TAPES = [
  ['BLACK', '#000000'],
  ['WHITE', '#f4f4f8'],
  ['RED', '#d02020'],
  ['BLUE', '#2060d8'],
  ['GREEN', '#18a048'],
  ['ORANGE', '#f07818'],
  ['PINK', '#f060a8'],
].map(withShade);

const OWN_KEY = 'player';
const TEAMMATE_KEY = 'teammate';

const OWN_NUMBER = 19; // the usual numbers
const TEAMMATE_NUMBER = 7;

const isCleanName = (value) =>
  typeof value === 'string' && (value === '' || cleanName(value) === value);

function readSaved(storageKey, defaults) {
  const saved = load(storageKey);
  const name = isCleanName(saved?.name) ? saved.name : ''; // '' = a random animal
  return { name, ...cleanLook(saved, defaults) };
}

export const ownLook = readSaved(OWN_KEY, { number: OWN_NUMBER });
const teammateLook = readSaved(TEAMMATE_KEY, { number: TEAMMATE_NUMBER });

// Settings that are not possible are left as they were
function changeLook(look, storageKey, changes) {
  for (const [key, value] of Object.entries(changes)) {
    const isValid = key === 'name' ? isCleanName(value) : isValidSetting(key, value);
    if (isValid) {
      look[key] = value;
    }
  }
  save(storageKey, look);
}

export const changeOwnLook = (changes) => changeLook(ownLook, OWN_KEY, changes);
export const changeTeammateLook = (changes) => changeLook(teammateLook, TEAMMATE_KEY, changes);

export const teammateName = () => teammateLook.name;

// Two players of a team cannot have the same number: the teammate gives way
export function lookOfTeammate() {
  if (teammateLook.number !== ownLook.number) {
    return teammateLook;
  }
  const number = ownLook.number === TEAMMATE_NUMBER ? OWN_NUMBER : TEAMMATE_NUMBER;
  return { ...teammateLook, number };
}

// The part of it that the others in an online game get; the name goes there on its own
export const lookToSend = () => cleanLook(ownLook);
