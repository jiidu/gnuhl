// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The colour palette of the rink and colour arithmetic.

export const COLORS = {
  black: '#000000',
  white: '#fcfcfc',
  red: '#d82800',
  blue: '#2038ec',
  yellow: '#f8d800',
  steel: '#9c9ca8',
  ice: '#fcfcfc',
  scratch: '#e2eaf2',
  crease: '#64a8fc',
  board: '#ececec',
  kickPlate: '#fcbc3c', // the yellow strip at the foot of the boards
  glass: '#a4e4fc',
  shadow: '#c4ccd8',
  stick: '#784810',
  stickShade: '#4c2c08',
  ownPlayer: '#3cfc3c',
  darkBlood: '#a80020',
};

const toChannels = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

const channelToHex = (value) =>
  Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0');

// share: 0 = all of `from`, 1 = all of `to`
export function mix(from, to, share) {
  const target = toChannels(to);
  const mixed = toChannels(from).map((value, i) => value + (target[i] - value) * share);
  return '#' + mixed.map(channelToHex).join('');
}

// How bright the eye sees a colour: 0 = black, 1 = white
export function luminance(hex) {
  const [red, green, blue] = toChannels(hex);
  return (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
}

export function colorDistance(a, b) {
  const other = toChannels(b);
  return Math.hypot(...toChannels(a).map((value, i) => value - other[i]));
}
