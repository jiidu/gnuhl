// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Random numbers that are the same every time, for scenery that should not change between games.

const MULTIPLIER = 16807; // the "minimal standard" generator of Park and Miller
const MODULUS = 2147483647;

export function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * MULTIPLIER) % MODULUS;
    return value / MODULUS;
  };
}
