// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Going round a list of choices in either direction: 1 = forwards, -1 = backwards.

export const nextIndex = (index, direction, count) => (index + direction + count) % count;

// From something that is not on the list, the way forwards starts at the first and backwards at the
// last
export function nextOf(choices, current, direction) {
  const index = choices.indexOf(current);
  const isMissing = index < 0;
  return choices[nextIndex(isMissing && direction < 0 ? 0 : index, direction, choices.length)];
}
