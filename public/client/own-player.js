// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// What the player's own character looks like. It is remembered in this browser.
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

const STORAGE_KEY = 'player';

const isCleanName = (value) =>
  typeof value === 'string' && (value === '' || cleanName(value) === value);

function readSaved() {
  const saved = load(STORAGE_KEY);
  const name = isCleanName(saved?.name) ? saved.name : ''; // '' = a random animal
  return { name, ...cleanLook(saved) };
}

export const ownLook = readSaved();

// Settings that are not possible are left as they were
export function changeOwnLook(changes) {
  for (const [key, value] of Object.entries(changes)) {
    const isValid = key === 'name' ? isCleanName(value) : isValidSetting(key, value);
    if (isValid) {
      ownLook[key] = value;
    }
  }
  save(STORAGE_KEY, ownLook);
}

// The part of it that the others in an online game get; the name goes there on its own
export const lookToSend = () => cleanLook(ownLook);
