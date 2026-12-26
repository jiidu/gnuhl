// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The characters that play: humans, gnus and penguins. They all have the same body in hockey gear;
// the head, the colours and the way the helmet sits are the character's own. The eyes are in the
// same place in every head, so a black eye works the same.
import {
  BACK,
  FRONT,
  GNU_HEAD_B,
  GNU_HEAD_F,
  G_BACK,
  G_BUTTER_B,
  G_BUTTER_F,
  G_FRONT,
  PENGUIN_HEAD_B,
  PENGUIN_HEAD_F,
} from './sprite-data.js';

const HEAD_ROWS = 13; // the first rows of every player sprite are the head
const HEAD_MIDDLE = 12;
export const GOALIE_PADDING = 3; // the goalie sprites are this much wider on both sides

const overlay = (row, text, at) => row.slice(0, at) + text + row.slice(at + text.length);

// ---- Heads on the common body ----

const BEARD = ['KMMMMMMK', 'KMMMMK', 'KMMK']; // over the chest, row by row

// neck: the letter that the hair on the neck turns into
function giveHead(rows, head, { neck, hasBeard = false, padding = 0 }) {
  const pad = '.'.repeat(padding);
  const body = rows.slice(HEAD_ROWS).map((row, i) => {
    const withNeck = row.replace(/R/g, neck);
    const beard = hasBeard && BEARD[i];
    return beard ? overlay(withNeck, beard, padding + HEAD_MIDDLE - beard.length / 2) : withNeck;
  });
  return [...head.map((row) => pad + row + pad), ...body];
}

function spritesWithHead(frontHead, backHead, { neck, hasBeard }) {
  const front = { neck, hasBeard };
  const back = { neck };
  const padding = GOALIE_PADDING;
  return {
    front: giveHead(FRONT, frontHead, front),
    back: giveHead(BACK, backHead, back),
    goalieFront: giveHead(G_FRONT, frontHead, { ...front, padding }),
    goalieBack: giveHead(G_BACK, backHead, { ...back, padding }),
    butterflyFront: giveHead(G_BUTTER_F, frontHead, { ...front, padding }),
    butterflyBack: giveHead(G_BUTTER_B, backHead, { ...back, padding }),
  };
}

// ---- Helmets ----

// On a round head: the top of it becomes the shell. A stripe keeps it from looking like hair.
// rowCounts: how far down it comes at the front and at the back; letters: what it covers
const roundHelmet = (rowCounts, letters) => (rows, facing, padding) => {
  const middle = HEAD_MIDDLE - 1 + padding;
  return rows.map((row, i) => {
    if (i >= rowCounts[facing]) {
      return row;
    }
    let helmet = row;
    [...letters].forEach((letter, shade) => {
      helmet = helmet.replaceAll(letter, 'Qq'[shade]);
    });
    if (i >= 1 && i <= 3) {
      for (const column of [middle, middle + 1]) {
        if ('Qq'.includes(helmet[column])) {
          helmet = overlay(helmet, 'Y', column);
        }
      }
    }
    return helmet;
  });
};

// The helmet covers the top of the head; the horns come out through it
function gnuHelmet(rows, facing, padding) {
  const left = 7 + padding;
  const right = 17 + padding;
  return rows.map((row, i) => {
    if (i < 2 || i > 5) {
      return row;
    }
    const shell = row.slice(left, right).replace(/[UuM]/g, 'Q');
    const helmet = overlay(row, shell, left);
    return i <= 4 ? overlay(helmet, 'YY', HEAD_MIDDLE - 1 + padding) : helmet;
  });
}

// ---- Colours ----
// A person is a slot (0..3) or a goalie (4 in the top net, 5 in the bottom net)

// [hair, shade], or null for the bald one
const HAIR = [
  ['#8c4c14', '#5c2c04'],
  ['#f8d878', '#c8a038'],
  null,
  ['#d84c1c', '#982c04'],
  ['#202020', '#000000'],
  ['#c88c3c', '#8c5c14'],
];
const MOUSTACHES = ['#5c2c04', '#fcc898', '#303030', '#982c04', '#202020', '#8c5c14'];

const HUMAN_TONES = [
  { name: 'FAIR', skin: '#fcc898', shade: '#d89860' },
  { name: 'PALE', skin: '#fce0c8', shade: '#dcb090' },
  { name: 'TAN', skin: '#e0a470', shade: '#b47c48' },
  { name: 'OLIVE', skin: '#c08850', shade: '#946434' },
  { name: 'BROWN', skin: '#98602f', shade: '#70431c' },
  { name: 'DARK', skin: '#643c24', shade: '#442614' },
];

const GNU_TONES = [
  { name: 'GREY', fur: '#8c8078', shade: '#6c6058', muzzle: '#3c3434', beard: '#202020' },
  { name: 'BROWN', fur: '#a87448', shade: '#80522c', muzzle: '#3c2818', beard: '#2c1c10' },
  { name: 'BLACK', fur: '#4c4448', shade: '#343034', muzzle: '#1c1818', beard: '#e8e8e8' },
  { name: 'GOLD', fur: '#d8a850', shade: '#b08030', muzzle: '#5c3c18', beard: '#f8e0a0' },
  { name: 'CREAM', fur: '#e0d4bc', shade: '#c0b090', muzzle: '#6c5c48', beard: '#8c7c6c' },
  { name: 'RUST', fur: '#b85c34', shade: '#8c3c1c', muzzle: '#3c1c10', beard: '#202020' },
];

const PENGUIN_TONES = [
  { name: 'BLACK', feathers: '#2c3044', shade: '#484e68' },
  { name: 'BLUE', feathers: '#3c68b0', shade: '#5c88d0' },
  { name: 'GREY', feathers: '#707888', shade: '#8c94a4' },
  { name: 'BROWN', feathers: '#6c4830', shade: '#8c6444' },
  { name: 'PURPLE', feathers: '#5c3c84', shade: '#7c5ca4' },
  { name: 'PINK', feathers: '#e080b0', shade: '#f0a0c8' },
];

const PENGUIN_ORANGE = '#f89820'; // the beak, and the feet, as skates

function humanColors(tone, person) {
  const [hair, hairShade] = HAIR[person] ?? [tone.skin, tone.shade];
  return { R: hair, r: hairShade, M: MOUSTACHES[person], F: tone.skin, f: tone.shade };
}

const gnuColors = (tone) => ({
  U: tone.fur,
  u: tone.shade,
  Z: tone.muzzle,
  M: tone.beard,
  X: '#e8dcc0', // horns
  x: '#a89870', // horns in shade
});

const penguinColors = (tone) => ({
  U: tone.feathers,
  u: tone.shade,
  C: '#f4f8fc',
  c: '#c4ccdc',
  E: PENGUIN_ORANGE,
  e: '#c86808',
  B: PENGUIN_ORANGE,
});

// ---- The characters ----
// tones: the choices for the skin, fur or feathers. usualTone(person): the one that a player who
// has not chosen has. toothRow: where the face shows lost teeth (a penguin gets chips in its beak).

export const CHARACTERS = {
  human: {
    name: 'HUMAN',
    toneLabel: 'SKIN',
    sprites: {
      front: FRONT,
      back: BACK,
      goalieFront: G_FRONT,
      goalieBack: G_BACK,
      butterflyFront: G_BUTTER_F,
      butterflyBack: G_BUTTER_B,
    },
    putHelmet: roundHelmet({ front: 6, back: 8 }, 'Rr'),
    toothRow: 9,
    tones: HUMAN_TONES,
    usualTone: () => 0,
    colors: humanColors,
  },
  gnu: {
    name: 'GNU',
    toneLabel: 'FUR',
    sprites: spritesWithHead(GNU_HEAD_F, GNU_HEAD_B, { neck: 'M', hasBeard: true }),
    putHelmet: gnuHelmet,
    toothRow: 12,
    tones: GNU_TONES,
    usualTone: (person) => person,
    colors: gnuColors,
  },
  penguin: {
    name: 'PENGUIN',
    toneLabel: 'FEATHERS',
    sprites: spritesWithHead(PENGUIN_HEAD_F, PENGUIN_HEAD_B, { neck: 'U', hasBeard: false }),
    putHelmet: roundHelmet({ front: 5, back: 6 }, 'Uu'),
    toothRow: 9,
    tones: PENGUIN_TONES,
    usualTone: () => 0,
    colors: penguinColors,
  },
};
