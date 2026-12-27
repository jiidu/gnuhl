// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// How the bot teammate plays: what the player has told him. It is remembered in this browser.
import { PLAYBOOK, TACTIC_CHOICES, cleanTactics } from '../sim.js';
import { load, save } from './storage.js';

const STORAGE_KEY = 'tactics';

export const tactics = cleanTactics(load(STORAGE_KEY));

// Settings that are not possible are left as they were
export function changeTactics(changes) {
  for (const [key, value] of Object.entries(changes)) {
    if (TACTIC_CHOICES[key]?.includes(value)) {
      tactics[key] = value;
    }
  }
  save(STORAGE_KEY, tactics);
}

// Takes the steps of a ready-made play
export const choosePlay = (name) => changeTactics(PLAYBOOK[name]);
