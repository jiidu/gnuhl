// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The colour palette and colour arithmetic.

export const C = {
  ice: '#fcfcfc',
  scr: '#e2eaf2',
  red: '#d82800',
  blue: '#2038ec',
  crease: '#64a8fc',
  k: '#000000',
  board: '#ececec',
  kick: '#fcbc3c',
  glass: '#a4e4fc',
  shadow: '#c4ccd8',
  yel: '#f8d800',
  stick: '#784810',
  me: '#3cfc3c',
};

const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const rgb2 = (a) =>
  '#' +
  a
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

export const mix = (h, to, k) => {
  const A = hex2(h);
  const B = hex2(to);
  return rgb2(A.map((v, i) => v + (B[i] - v) * k));
};

export const lum = (h) => {
  const [r, g2, b] = hex2(h);
  return (0.299 * r + 0.587 * g2 + 0.114 * b) / 255;
};

export const dist = (a, b) => {
  const A = hex2(a);
  const B = hex2(b);
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
};
