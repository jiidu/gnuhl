// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Remembers things in this browser between visits. The browser may refuse to store anything (a
// private window, for example); the game works without it, so that is not an error.

const PREFIX = 'gnuhl.';

// Returns what was saved, or null. It may be from another version or edited by hand: check it.
export function load(key) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key));
  } catch {
    return null;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Not remembered, then
  }
}
