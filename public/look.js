// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// What a customized player looks like. The client draws it and an online room passes it on to the
// others, so the browser and the server share this file.

export const TEAMS_OWN = 'team'; // the same character as the rest of the team
export const CHARACTER_CHOICES = [TEAMS_OWN, 'gnu', 'human', 'penguin'];
export const TONE_COUNT = 6; // every character has this many skin, fur or feather colours
export const STICK_COUNT = 8; // the colours are in own-player.js
export const TAPE_COUNT = 7;
export const MAX_NUMBER = 99;

const DEFAULTS = {
  character: TEAMS_OWN,
  tone: null, // an index in the character's tones, or null for the usual one
  stick: 0, // an index in STICKS
  tape: 0, // an index in TAPES
  number: 19,
};
export const LOOK_KEYS = Object.keys(DEFAULTS);

const isIndex = (value, length) => Number.isInteger(value) && value >= 0 && value < length;

const IS_VALID = {
  character: (value) => CHARACTER_CHOICES.includes(value),
  tone: (value) => value === null || isIndex(value, TONE_COUNT),
  stick: (value) => isIndex(value, STICK_COUNT),
  tape: (value) => isIndex(value, TAPE_COUNT),
  number: (value) => Number.isInteger(value) && value >= 1 && value <= MAX_NUMBER,
};

export const isValidSetting = (key, value) => IS_VALID[key](value);

// A look from storage or from the network: only the known settings, and the default for each that is
// missing or not possible. defaults: the ones that are not the usual.
export function cleanLook(raw, defaults = {}) {
  const look = { ...DEFAULTS, ...defaults };
  for (const key of LOOK_KEYS) {
    if (raw && isValidSetting(key, raw[key])) {
      look[key] = raw[key];
    }
  }
  return look;
}
