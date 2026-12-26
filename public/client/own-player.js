// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// What the player's own character looks like. It is remembered in this browser.
import { cleanName } from '../room.js';
import { mix } from './colors.js';
import { load, save } from './storage.js';

export const TEAMS_OWN = 'team'; // the same character as the rest of the team
export const CHARACTER_CHOICES = [TEAMS_OWN, 'gnu', 'human', 'penguin'];
export const TONE_COUNT = 6; // every character has this many skin, fur or feather colours
export const MAX_NUMBER = 99;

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

const DEFAULTS = {
  name: '', // '' = a random animal
  character: TEAMS_OWN,
  tone: null, // an index in the character's tones, or null for the usual one
  stick: 0, // an index in STICKS
  tape: 0, // an index in TAPES
  number: 19,
};

const isIndex = (value, length) => Number.isInteger(value) && value >= 0 && value < length;

const IS_VALID = {
  name: (value) => typeof value === 'string' && (value === '' || cleanName(value) === value),
  character: (value) => CHARACTER_CHOICES.includes(value),
  tone: (value) => value === null || isIndex(value, TONE_COUNT),
  stick: (value) => isIndex(value, STICKS.length),
  tape: (value) => isIndex(value, TAPES.length),
  number: (value) => Number.isInteger(value) && value >= 1 && value <= MAX_NUMBER,
};

// Every setting that is missing or not possible gets its default
function repair(saved) {
  const repaired = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS)) {
    if (saved && IS_VALID[key](saved[key])) {
      repaired[key] = saved[key];
    }
  }
  return repaired;
}

const STORAGE_KEY = 'player';

export const ownLook = repair(load(STORAGE_KEY));

// Settings that are not possible are left as they were
export function changeOwnLook(changes) {
  for (const [key, value] of Object.entries(changes)) {
    if (IS_VALID[key](value)) {
      ownLook[key] = value;
    }
  }
  save(STORAGE_KEY, ownLook);
}
