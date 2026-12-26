// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// Browser client: rendering (320x224 pixel art), controls, HUD, sound, replays and networking.
(function () {
  'use strict';
  const Sim = window.Sim;
  const DEFAULT_RULES = Object.assign({}, Sim.K);
  const VW = 320;
  const VH = 224;
  const MID = Sim.MID;
  const RR = Sim.R;
  const LL = Sim.L;
  const WW = Sim.W;
  const LY = Sim.LAYOUT;

  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  cv.width = VW;
  cv.height = VH;
  ctx.imageSmoothingEnabled = false;
  const stage = document.getElementById('stage');
  function fit() {
    // Integer pixel scaling where there is room; phones get a fractional scale to fill the screen
    const raw = Math.min(innerWidth / VW, innerHeight / VH);
    const s =
      raw >= 2 || !document.body.classList.contains('touch')
        ? Math.max(1, Math.floor(raw))
        : Math.max(0.5, raw);
    stage.style.width = VW * s + 'px';
    stage.style.height = VH * s + 'px';
    stage.style.setProperty('--s', s);
  }
  addEventListener('resize', fit);
  fit();

  // ---------------- Colours and sprites ----------------
  const C = {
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
  // ---------------- Teams ----------------
  // Real cities, altered nicknames, no logos. Colours: c1 main, c2 secondary, c3 stripes.
  const TEAM_DB = [
    ['ANA', 'Anaheim', 'Quacks', '#f47a38', '#111111', '#b9975b'],
    ['BOS', 'Boston', 'Bears', '#111111', '#ffb81c', '#ffb81c'],
    ['BUF', 'Buffalo', 'Blades', '#003087', '#ffb81c', '#ffb81c'],
    ['CGY', 'Calgary', 'Flamers', '#c8102e', '#f1be48', '#f1be48'],
    ['CAR', 'Carolina', 'Cyclones', '#ce1126', '#111111', '#ffffff'],
    ['CHI', 'Chicago', 'Warhawks', '#cf0a2c', '#111111', '#ffffff'],
    ['COL', 'Colorado', 'Avs', '#6f263d', '#236192', '#a2aaad'],
    ['CBJ', 'Columbus', 'Jackets', '#002654', '#ce1126', '#ffffff'],
    ['DAL', 'Dallas', 'Starz', '#006847', '#111111', '#a2aaad'],
    ['DET', 'Detroit', 'Wings', '#ce1126', '#7a0010', '#ffffff'],
    ['EDM', 'Edmonton', 'Oil', '#ff4c00', '#041e42', '#041e42'],
    ['FLA', 'Florida', 'Cats', '#c8102e', '#041e42', '#b9975b'],
    ['LAK', 'Los Angeles', 'Crowns', '#111111', '#a2aaad', '#ffffff'],
    ['MIN', 'Minnesota', 'Wilds', '#154734', '#a6192e', '#eaaa00'],
    ['MTL', 'Montreal', 'Habs', '#af1e2d', '#192168', '#192168'],
    ['NSH', 'Nashville', 'Preds', '#ffb81c', '#041e42', '#041e42'],
    ['NJD', 'New Jersey', 'Demons', '#ce1126', '#111111', '#111111'],
    ['NYI', 'New York', 'Isles', '#00539b', '#f47d30', '#f47d30'],
    ['NYR', 'New York', 'Blueshirts', '#0038a8', '#ce1126', '#ce1126'],
    ['OTT', 'Ottawa', 'Sens', '#111111', '#c52032', '#c2912c'],
    ['PHI', 'Philadelphia', 'Bullies', '#f74902', '#111111', '#ffffff'],
    ['PIT', 'Pittsburgh', 'Pens', '#111111', '#fcb514', '#fcb514'],
    ['SJS', 'San Jose', 'Fins', '#006d75', '#111111', '#ea7200'],
    ['SEA', 'Seattle', 'Sea Beasts', '#001628', '#99d9d9', '#99d9d9'],
    ['STL', 'St. Louis', 'Bluesmen', '#002f87', '#fcb514', '#fcb514'],
    ['TBL', 'Tampa Bay', 'Bolts', '#002868', '#ffffff', '#ffffff'],
    ['TOR', 'Toronto', 'Maples', '#00205b', '#ffffff', '#ffffff'],
    ['UTA', 'Utah', 'Tuskers', '#111111', '#71afe5', '#71afe5'],
    ['VAN', 'Vancouver', 'Nucks', '#00205b', '#00843d', '#ffffff'],
    ['VGK', 'Vegas', 'Knights', '#333f42', '#b4975a', '#b4975a'],
    ['WSH', 'Washington', 'Caps', '#c8102e', '#041e42', '#ffffff'],
    ['WPG', 'Winnipeg', 'Jetz', '#041e42', '#ac162c', '#a2aaad'],
  ].map(([abbr, city, name, c1, c2, c3]) => ({ abbr, city, name, c1, c2, c3 }));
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
  const mix = (h, to, k) => {
    const A = hex2(h);
    const B = hex2(to);
    return rgb2(A.map((v, i) => v + (B[i] - v) * k));
  };
  const lum = (h) => {
    const [r, g2, b] = hex2(h);
    return (0.299 * r + 0.587 * g2 + 0.114 * b) / 255;
  };
  const dist = (a, b) => {
    const A = hex2(a);
    const B = hex2(b);
    return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
  };
  // Home team wears its dark jersey, the away team white with team-coloured stripes (as in the NHL)
  function teamColors(t, away) {
    const dark = lum(t.c1) < 0.18;
    const stripe = dist(t.c3, t.c1) > 90 ? t.c3 : lum(t.c1) < 0.5 ? '#ffffff' : '#111111';
    const helmet = lum(t.c1) > 0.85 ? t.c2 : t.c1;
    const tag = lum(t.c1) < 0.3 ? mix(t.c1, '#ffffff', 0.55) : t.c1;
    if (!away) {
      return {
        J: t.c1,
        j: dark ? mix(t.c1, '#ffffff', 0.18) : mix(t.c1, '#000000', 0.28),
        h: mix(t.c1, '#ffffff', 0.35),
        W: stripe,
        N: stripe,
        O: stripe,
        S: t.c1,
        G: lum(t.c2) > 0.85 ? t.c1 : t.c2,
        D: lum(t.c2) < 0.25 ? t.c2 : '#181828',
        d: stripe,
        P: '#f0f0f0',
        Q: helmet,
        q: mix(helmet, '#ffffff', 0.35),
        Y: stripe,
        tag,
        team: t,
      };
    }
    return {
      J: '#f0f0f0',
      j: '#bcc2d0',
      h: '#ffffff',
      W: t.c1,
      N: t.c1,
      O: t.c1,
      S: '#f0f0f0',
      G: t.c1,
      D: lum(t.c2) < 0.25 ? t.c2 : '#181828',
      d: t.c1,
      P: '#f0f0f0',
      Q: helmet,
      q: mix(helmet, '#ffffff', 0.35),
      Y: '#f0f0f0',
      tag,
      team: t,
    };
  }
  const TEAMS = [null, null];
  let teamSel = [14, 26]; // Montreal vs Toronto by default
  function applyTeams(a, b) {
    teamSel = [a, b];
    TEAMS[0] = teamColors(TEAM_DB[a], false);
    TEAMS[1] = teamColors(TEAM_DB[b], true);
    if (crowdReady) {
      buildCrowd(TEAM_DB[a], TEAM_DB[b]);
    }
    spriteCache.clear();
    for (const k in palCache) {
      delete palCache[k];
    }
    for (const i of [0, 1]) {
      const T = TEAMS[i];
      const lab = document.getElementById(i ? 'ab-away' : 'ab-home');
      const st = document.getElementById(i ? 'st-away' : 'st-home');
      if (lab) {
        lab.textContent = T.team.abbr;
      }
      if (st) {
        st.style.background = `linear-gradient(${T.J} 0 50%, ${T.W} 50%)`;
      }
    }
  }

  // Hair and moustache per player slot (0..3) and goalie (4, 5). Slot 2 is bald.
  const HAIR = [
    ['#8c4c14', '#5c2c04'],
    ['#f8d878', '#c8a038'],
    ['#fcc898', '#d89860'],
    ['#d84c1c', '#982c04'],
    ['#202020', '#000000'],
    ['#c88c3c', '#8c5c14'],
  ];
  const MOUSTACHE = ['#5c2c04', '#fcc898', '#303030', '#982c04', '#202020', '#8c5c14'];
  const palCache = {};
  function pal(t, who) {
    const pk = t + '_' + (who || 0);
    if (palCache[pk]) {
      return palCache[pk];
    }
    const T = TEAMS[t];
    const Hh = HAIR[who || 0];
    const Fu = FUR[who || 0];
    return (palCache[pk] = {
      R: Hh[0],
      r: Hh[1],
      M: MOUSTACHE[who || 0],
      T: '#fcfcfc',
      K: '#000',
      H: T.G,
      h: T.h,
      J: T.J,
      j: T.j,
      W: T.W,
      N: T.N,
      G: T.G,
      g: '#fcfcfc',
      D: T.D,
      d: T.d,
      S: T.S,
      B: '#404048',
      b: '#d8dce4',
      F: '#fcc898',
      f: '#d89860',
      V: '#a4e4fc',
      O: T.O,
      P: T.P,
      L: '#fce0a8',
      Q: T.Q,
      q: T.q,
      Y: T.Y,
      U: Fu[0],
      u: Fu[1],
      Z: Fu[2],
      X: '#e8dcc0',
      x: '#a89870',
      ...(gnus ? { M: Fu[3] } : {}),
    });
  }
  const NUMS = [19, 7, 2, 11];
  const FRONT = [
    '.........KKKKKK.........',
    '.......KKRRRRRRKK.......',
    '......KRRRRRRRRRRK......',
    '.....KRRRRRRRRRRRRK.....',
    '.....KRRFFFFFFFFRRK.....',
    '.....KRFKKKFFKKKFRK.....',
    '.....KFFWKFFFFWKFFK.....',
    '.....KFFFFFffFFFFFK.....',
    '.....KFFMMMMMMMMFFK.....',
    '.....KFFKTTTTTTKFFK.....',
    '......KFFKKKKKKFFK......',
    '.......KFFFFFFFFK.......',
    '........KKFFFFKK........',
    '.....KKKjJJJJJJjKKK.....',
    '...KKjjJJJJOOJJJJjjKK...',
    '..KjJJJJJJOOOOJJJJJJjK..',
    '.KjJJJJJJJJOOJJJJJJJJjK.',
    '.KjJWWWWWWWWWWWWWWWWJjK.',
    '.KGJJJJJJJJJJJJJJJJJJGK.',
    'KGGjJJJJJJJJJJJJJJJJjGGK',
    'KGgGKJJJJJJJJJJJJJJKGgGK',
    '.KKK.KjJWWWWWWWWJjK.KKK.',
    '.....KDDDDDDDDDDDDK.....',
    '.....KDdDDDDDDDDdDK.....',
    '.....KDDDDDKKDDDDDK.....',
  ];
  const BACK = [
    '.........KKKKKK.........',
    '.......KKRRRRRRKK.......',
    '......KRRRRRRRRRRK......',
    '.....KRRRRRRRRRRRRK.....',
    '.....KRRRRRrRRRRRRK.....',
    '.....KRRRRRRRRRRRRK.....',
    '.....KFRRRRRRRRRRFK.....',
    '.....KFRRRRRRRRRRFK.....',
    '......KRRRRRRRRRRK......',
    '......KRRRRRRRRRRK......',
    '.......KRRRRRRRRK.......',
    '.......KRRRRRRRRK.......',
    '........KRRRRRRK........',
    '.....KKKjJRRRRJjKKK.....',
    '...KKjjJJJJJJJJJJjjKK...',
    '..KjJJJJJJJJJJJJJJJJjK..',
    '.KjJJJJJJJJJJJJJJJJJJjK.',
    '.KjJJJJJJJJJJJJJJJJJJjK.',
    '.KGJJJJJJJJJJJJJJJJJJGK.',
    'KGGjJJJJJJJJJJJJJJJJjGGK',
    'KGgGKJJJJJJJJJJJJJJKGgGK',
    '.KKK.KjJWWWWWWWWJjK.KKK.',
    '.....KDDDDDDDDDDDDK.....',
    '.....KDdDDDDDDDDdDK.....',
    '.....KDDDDDKKDDDDDK.....',
  ];
  const GLIDE = [
    '.....KSSSSK..KSSSSK.....',
    '.....KWWWWK..KWWWWK.....',
    '.....KSSSSK..KSSSSK.....',
    '.....KSSSSK..KSSSSK.....',
    '.....KWWWWK..KWWWWK.....',
    '.....KBBBBK..KBBBBK.....',
    '....KBBBBBK..KBBBBBK....',
    '....KBBBBBK..KBBBBBK....',
    '...bbbbbbbb..bbbbbbbb...',
  ];
  const PUSHL = [
    '.....KSSSSK..KSSSSK.....',
    '....KWWWWK...KWWWWK.....',
    '...KSSSSK....KSSSSK.....',
    '..KSSSSK.....KSSSSK.....',
    '.KWWWWK......KWWWWK.....',
    '.KBBBK.......KBBBBK.....',
    'KBBBBK......KBBBBBK.....',
    'KBBBK.......KBBBBBK.....',
    'bbbbbb.....bbbbbbbb.....',
  ];
  const PUSHR = [
    '.....KSSSSK..KSSSSK.....',
    '.....KWWWWK...KWWWWK....',
    '.....KSSSSK....KSSSSK...',
    '.....KSSSSK.....KSSSSK..',
    '.....KWWWWK......KWWWWK.',
    '.....KBBBBK.......KBBBK.',
    '.....KBBBBBK......KBBBBK',
    '.....KBBBBBK.......KBBBK',
    '.....bbbbbbbb.....bbbbbb',
  ];
  const CROSS = [
    '.....KSSSSK..KSSSSK.....',
    '......KWWWWK.KWWWWK.....',
    '.......KSSSSKSSSSK......',
    '........KSSSSSSSK.......',
    '.......KWWWKKWWWWK......',
    '......KBBBBKBBBBK.......',
    '.....KBBBBBKBBBBBK......',
    '....KBBBBBK..KBBBBK.....',
    '...bbbbbbb....bbbbbbb...',
  ];
  const STOP = [
    '.....KSSSSK..KSSSSK.....',
    '.....KWWWWK..KWWWWK.....',
    '.....KSSSSK..KSSSSK.....',
    '.....KSSSSK..KSSSSK.....',
    '.....KWWWWK..KWWWWK.....',
    '....KBBBBBK..KBBBBBK....',
    '...KBBBBBBBKKBBBBBBBK...',
    '..bbbbbbbbbbbbbbbbbbbb..',
    '........................',
  ];
  const G_FRONT = [
    '............KKKKKK............',
    '..........KKRRRRRRKK..........',
    '.........KRRRRRRRRRRK.........',
    '........KRRRRRRRRRRRRK........',
    '........KRRFFFFFFFFRRK........',
    '........KRFKKKFFKKKFRK........',
    '........KFFWKFFFFWKFFK........',
    '........KFFFFFffFFFFFK........',
    '........KFFMMMMMMMMFFK........',
    '........KFFKTTTTTTKFFK........',
    '.........KFFKKKKKKFFK.........',
    '..........KFFFFFFFFK..........',
    '...........KKFFFFKK...........',
    '......KKKKjJJJJJJJjKKKK.......',
    '.....KjJJJJJJJJJJJJJJJjK......',
    '..KKKjJJWWWWWWWWWWWWJJjKLLLK..',
    '.KGGGKJJJJJJJJJJJJJJJJJKLLLLK.',
    'KGGGGGKJJJJJJJJJJJJJJJKLLLLLLK',
    'KGgggGKJJJJJJOOJJJJJJJKLLLLLLK',
    'KGGGGGKJJJJJJJJJJJJJJJKLLLLLLK',
    '.KGGGK.KjJJJJJJJJJJJjK.KLLLLK.',
    '..KKK..KDDDDDDDDDDDDDK..KKKK..',
    '......KPPPPPPPKPPPPPPPK.......',
    '......KPWWWWWPKPWWWWWPK.......',
    '......KPPPPPPPKPPPPPPPK.......',
    '......KPPPPPPPKPPPPPPPK.......',
    '......KPWWWWWPKPWWWWWPK.......',
    '......KPPPPPPPKPPPPPPPK.......',
    '......KPPPPPPPKPPPPPPPK.......',
    '......KPWWWWWPKPWWWWWPK.......',
    '......KPPPPPPPKPPPPPPPK.......',
    '.....KBBBBBBBBKBBBBBBBBK......',
    '.....bbbbbbbbb.bbbbbbbbb......',
  ];
  const G_BACK = [
    '............KKKKKK............',
    '..........KKRRRRRRKK..........',
    '.........KRRRRRRRRRRK.........',
    '........KRRRRRRRRRRRRK........',
    '........KRRRRRrRRRRRRK........',
    '........KRRRRRRRRRRRRK........',
    '........KFRRRRRRRRRRFK........',
    '........KFRRRRRRRRRRFK........',
    '.........KRRRRRRRRRRK.........',
    '.........KRRRRRRRRRRK.........',
    '..........KRRRRRRRRK..........',
    '..........KRRRRRRRRK..........',
    '...........KRRRRRRK...........',
    '......KKKKjJJJJJJJjKKKK.......',
    '.....KjJJJJJJJJJJJJJJJjK......',
    '..KKKjJJWWWWWWWWWWWWJJjKLLLK..',
    '.KGGGKJJJJJJJJJJJJJJJJJKLLLLK.',
    'KGGGGGKJJJJJJJJJJJJJJJKLLLLLLK',
    'KGgggGKJJJJJJOOJJJJJJJKLLLLLLK',
    'KGGGGGKJJJJJJJJJJJJJJJKLLLLLLK',
    '.KGGGK.KjJJJJJJJJJJJjK.KLLLLK.',
    '..KKK..KDDDDDDDDDDDDDK..KKKK..',
    '......KPPPPPPPKPPPPPPPK.......',
    '......KPWWWWWPKPWWWWWPK.......',
    '......KPPPPPPPKPPPPPPPK.......',
    '......KPPPPPPPKPPPPPPPK.......',
    '......KPWWWWWPKPWWWWWPK.......',
    '......KPPPPPPPKPPPPPPPK.......',
    '......KPPPPPPPKPPPPPPPK.......',
    '......KPWWWWWPKPWWWWWPK.......',
    '......KPPPPPPPKPPPPPPPK.......',
    '.....KBBBBBBBBKBBBBBBBBK......',
    '.....bbbbbbbbb.bbbbbbbbb......',
  ];
  const G_BUTTER_F = [
    '............KKKKKK............',
    '..........KKRRRRRRKK..........',
    '.........KRRRRRRRRRRK.........',
    '........KRRRRRRRRRRRRK........',
    '........KRRFFFFFFFFRRK........',
    '........KRFKKKFFKKKFRK........',
    '........KFFWKFFFFWKFFK........',
    '........KFFFFFffFFFFFK........',
    '........KFFMMMMMMMMFFK........',
    '........KFFKTTTTTTKFFK........',
    '.........KFFKKKKKKFFK.........',
    '..........KFFFFFFFFK..........',
    '...........KKFFFFKK...........',
    '......KKKKjJJJJJJJjKKKK.......',
    '.....KjJJJJJJJJJJJJJJJjK......',
    '..KKKjJJWWWWWWWWWWWWJJjKLLLK..',
    '.KGGGKJJJJJJJJJJJJJJJJJKLLLLK.',
    'KGGGGGKJJJJJJJJJJJJJJJKLLLLLLK',
    'KGgggGKJJJJJJOOJJJJJJJKLLLLLLK',
    'KGGGGGKJJJJJJJJJJJJJJJKLLLLLLK',
    '.KGGGK.KjJJJJJJJJJJJjK.KLLLLK.',
    '..KKK..KDDDDDDDDDDDDDK..KKKK..',
    '..KPPPPPPPPPPKKPPPPPPPPPPK....',
    '.KPWPWPWPWPPPKKPPPWPWPWPWPK...',
    '.KPPPPPPPPPPPKKPPPPPPPPPPPK...',
    'KBBBBBBBBBBBKKKKBBBBBBBBBBBK..',
    'bbbbbbbbbbbb....bbbbbbbbbbbb..',
  ];
  const G_BUTTER_B = [
    '............KKKKKK............',
    '..........KKRRRRRRKK..........',
    '.........KRRRRRRRRRRK.........',
    '........KRRRRRRRRRRRRK........',
    '........KRRRRRrRRRRRRK........',
    '........KRRRRRRRRRRRRK........',
    '........KFRRRRRRRRRRFK........',
    '........KFRRRRRRRRRRFK........',
    '.........KRRRRRRRRRRK.........',
    '.........KRRRRRRRRRRK.........',
    '..........KRRRRRRRRK..........',
    '..........KRRRRRRRRK..........',
    '...........KRRRRRRK...........',
    '......KKKKjJJJJJJJjKKKK.......',
    '.....KjJJJJJJJJJJJJJJJjK......',
    '..KKKjJJWWWWWWWWWWWWJJjKLLLK..',
    '.KGGGKJJJJJJJJJJJJJJJJJKLLLLK.',
    'KGGGGGKJJJJJJJJJJJJJJJKLLLLLLK',
    'KGgggGKJJJJJJOOJJJJJJJKLLLLLLK',
    'KGGGGGKJJJJJJJJJJJJJJJKLLLLLLK',
    '.KGGGK.KjJJJJJJJJJJJjK.KLLLLK.',
    '..KKK..KDDDDDDDDDDDDDK..KKKK..',
    '..KPPPPPPPPPPKKPPPPPPPPPPK....',
    '.KPWPWPWPWPPPKKPPPWPWPWPWPK...',
    '.KPPPPPPPPPPPKKPPPPPPPPPPPK...',
    'KBBBBBBBBBBBKKKKBBBBBBBBBBBK..',
    'bbbbbbbbbbbb....bbbbbbbbbbbb..',
  ];
  const LEGS = { GLIDE, PUSHL, PUSHR, CROSS, STOP };
  // Helmet: the top of the hair becomes a team-coloured helmet (the mullet still shows below it at the back)
  const HELMET = (rows, n, off) =>
    gnus
      ? GNU_HELMET(rows, off || 0)
      : rows.map((r, i) => {
          if (i >= n) {
            return r;
          }
          let s2 = r.replace(/R/g, 'Q').replace(/r/g, 'q');
          // white centre stripe on the shell, so the helmet never reads as hair
          if (i >= 1 && i <= 3) {
            for (const c of [11 + (off || 0), 12 + (off || 0)]) {
              if (s2[c] === 'Q' || s2[c] === 'q') {
                s2 = s2.slice(0, c) + 'Y' + s2.slice(c + 1);
              }
            }
          }
          return s2;
        });
  // Gnus: the same body with a gnu's head: horns, a long dark face and a beard instead of the moustache.
  // The eyes and the teeth sit where a human's are, so the black eye and missing teeth work the same.
  // Each player slot has its own fur colour. Head rows are written as left halves and mirrored.
  let gnus = true;
  const mirror = (L) => L.map((l) => l + [...l].reverse().join(''));
  const GNU_HEAD_F = mirror([
    '.KK.........',
    'KXXK......KK',
    'KXxK....KKMM',
    'KXXXXXXKUUMM',
    '.KxxxxxKUUUU',
    '..KKKKKUUUUU',
    '......KUTKUu',
    '......KUUUUu',
    '.......KUUuu',
    '.......KUuuu',
    '......KZZZZZ',
    '......KZKKZZ',
    '.......KZTTT',
  ]);
  const GNU_HEAD_B = mirror([
    '.KK.........',
    'KXXK......KK',
    'KXxK....KKMM',
    'KXXXXXXKUUMM',
    '.KxxxxxKUUUM',
    '..KKKKKUUUUM',
    '......KUUUUM',
    '......KUUUUM',
    '.......KUUUM',
    '.......KUUUM',
    '.......KUUUM',
    '.......KuuuM',
    '........KuuM',
  ]);
  // Rows 0-12 of every player sprite are the head. off pads the head for the wider goalie sprites.
  function gnuize(rows, front, off) {
    const pad = '.'.repeat(off);
    return (front ? GNU_HEAD_F : GNU_HEAD_B)
      .map((r) => pad + r + pad)
      .concat(
        rows.slice(13).map((r, i) => {
          r = r.replace(/R/g, 'M'); // the mullet at the back becomes the mane
          const beard = front && ['KMMMMMMK', 'KMMMMK', 'KMMK'][i];
          if (beard) {
            const c = off + 12 - beard.length / 2;
            r = r.slice(0, c) + beard + r.slice(c + beard.length);
          }
          return r;
        }),
      );
  }
  // The helmet covers the top of the head; the horns come out through it
  const GNU_HELMET = (rows, off) =>
    rows.map((r, i) => {
      if (i < 2 || i > 5) {
        return r;
      }
      const a = 7 + off;
      const b = 17 + off;
      let s2 = r.slice(0, a) + r.slice(a, b).replace(/[UuM]/g, 'Q') + r.slice(b);
      if (i <= 4) {
        s2 = s2.slice(0, 11 + off) + 'YY' + s2.slice(13 + off);
      }
      return s2;
    });
  const HUMAN = { FRONT, BACK, G_FRONT, G_BACK, G_BUTTER_F, G_BUTTER_B };
  const GNU = {
    FRONT: gnuize(FRONT, true, 0),
    BACK: gnuize(BACK, false, 0),
    G_FRONT: gnuize(G_FRONT, true, 3),
    G_BACK: gnuize(G_BACK, false, 3),
    G_BUTTER_F: gnuize(G_BUTTER_F, true, 3),
    G_BUTTER_B: gnuize(G_BUTTER_B, false, 3),
  };
  const look = () => (gnus ? GNU : HUMAN);
  // Fur, shade, muzzle and beard per player slot (0..3) and goalie (4, 5)
  const FUR = [
    ['#8c8078', '#6c6058', '#3c3434', '#202020'],
    ['#a87448', '#80522c', '#3c2818', '#2c1c10'],
    ['#4c4448', '#343034', '#1c1818', '#e8e8e8'],
    ['#d8a850', '#b08030', '#5c3c18', '#f8e0a0'],
    ['#e0d4bc', '#c0b090', '#6c5c48', '#8c7c6c'],
    ['#b85c34', '#8c3c1c', '#3c1c10', '#202020'],
  ];
  function setGnus(on) {
    gnus = on;
    spriteCache.clear();
    for (const k in palCache) {
      delete palCache[k];
    }
  }
  const LEAN = (rows, d) =>
    rows.map((r) => (d > 0 ? '.' + r.slice(0, -1) : d < 0 ? r.slice(1) + '.' : r));

  const spriteCache = new Map();
  function sprite(key, rows, p, flip, num) {
    const id = key + (flip ? 'f' : '') + (num != null ? '#' + num : '');
    if (spriteCache.has(id)) {
      return spriteCache.get(id);
    }
    if (typeof rows === 'function') {
      rows = rows();
    }
    const w = Math.max(...rows.map((r) => r.length));
    const h = rows.length;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    rows.forEach((r, y) => {
      for (let x = 0; x < r.length; x++) {
        const ch = r[x];
        if (ch === '.') {
          continue;
        }
        g.fillStyle = p[ch] || '#f0f';
        g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
      }
    });
    if (num != null) {
      // Jersey number in the 3x5 font, never mirrored
      const str = String(num);
      const wd = str.length * 8 - 2;
      const x0 = (w >> 1) - (wd >> 1);
      g.fillStyle = p.N;
      for (let i = 0; i < str.length; i++) {
        const gl = FONT[str[i]];
        for (let b = 0; b < 15; b++) {
          if (gl[b] === '1') {
            g.fillRect(x0 + i * 8 + (b % 3) * 2, 15 + ((b / 3) | 0), 2, 1);
          }
        }
      }
    }
    spriteCache.set(id, c);
    return c;
  }

  // 3x5 bitmap font for name tags
  const FONT = {
    A: '010101111101101',
    B: '110101110101110',
    C: '011100100100011',
    D: '110101101101110',
    E: '111100110100111',
    F: '111100110100100',
    G: '011100101101011',
    H: '101101111101101',
    I: '111010010010111',
    J: '001001001101010',
    K: '101101110101101',
    L: '100100100100111',
    M: '101111111101101',
    N: '110101101101101',
    O: '010101101101010',
    P: '110101110100100',
    Q: '010101101110011',
    R: '110101110101101',
    S: '011100010001110',
    T: '111010010010010',
    U: '101101101101111',
    V: '101101101101010',
    W: '101101111111101',
    X: '101101010101101',
    Y: '101101010010010',
    Z: '111001010100111',
    Ä: '101010101111101',
    Ö: '101010101101010',
    0: '111101101101111',
    1: '010110010010111',
    2: '110001010100111',
    3: '110001010001110',
    4: '101101111001001',
    5: '111100110001110',
    6: '011100111101111',
    7: '111001010010010',
    8: '111101111101111',
    9: '111101111001110',
    '-': '000000111000000',
    '!': '010010010000010',
  };
  function text(str, x, y, color) {
    str = str.toUpperCase();
    const draw = (ox, oy, col) => {
      ctx.fillStyle = col;
      for (let i = 0; i < str.length; i++) {
        const gl = FONT[str[i]];
        if (!gl) {
          continue;
        }
        for (let b = 0; b < 15; b++) {
          if (gl[b] === '1') {
            ctx.fillRect(x + ox + i * 4 + (b % 3), y + oy + ((b / 3) | 0), 1, 1);
          }
        }
      }
    };
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      draw(dx, dy, '#000');
    }
    draw(0, 0, color);
  }
  const textW = (s) => s.length * 4 - 1;

  function pline(x0, y0, x1, y1, col) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    ctx.fillStyle = col;
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let n = 0; n < 400; n++) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) {
        break;
      }
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  // Crowd: pre-drawn tiles that scroll with the camera. Fans are drawn at about half a player's size,
  // seated in rows with aisles; four frames (two idle, two cheering) are swapped to animate them cheaply.
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const CROWD_H = 280;
  const ROW_H = 14;
  var crowdReady; // set once the crowd canvases exist (applyTeams may run before that)
  const crowdFrames = [0, 1, 2, 3].map(() => {
    const c = document.createElement('canvas');
    c.width = VW;
    c.height = CROWD_H;
    return c;
  });
  let crowd = crowdFrames[0];
  function buildCrowd(home, away) {
    seed = 11;
    const skin = ['#fcd8b0', '#f0bc8c', '#d8a070', '#b07848', '#7c5030'];
    const hair = ['#2c1c10', '#5c3418', '#8c5c24', '#d8b060', '#a0a0a8', '#181818', '#c84818'];
    const casual = ['#5c6470', '#28303c', '#3c5c8c', '#8c2c2c', '#2c6c3c', '#c8c8c8', '#6c4c8c'];
    const seat = mix(home.c1, '#202030', 0.55);
    const seatD = mix(seat, '#000000', 0.45);
    const isAisle = (x) => x < 4 || x > VW - 5 || (x > 155 && x < 166);
    const fans = [];
    for (let row = 0; row < CROWD_H / ROW_H; row++) {
      for (let cx = 9 + (row % 2) * 5; cx < VW - 6; cx += 10) {
        if (isAisle(cx - 5) || isAisle(cx + 5)) {
          continue;
        }
        const r = rnd();
        const shirt =
          r < 0.5
            ? { c: home.c1, s: home.c3 }
            : r < 0.62
              ? { c: '#f0f0f0', s: home.c1 }
              : r < 0.72
                ? { c: away.c1, s: away.c3 }
                : { c: casual[(rnd() * casual.length) | 0], s: null };
        fans.push({
          row,
          cx: cx + Math.round(rnd() * 2 - 1),
          empty: rnd() < 0.1,
          skin: skin[(rnd() * skin.length) | 0],
          hair: hair[(rnd() * hair.length) | 0],
          cap: rnd() < 0.22 ? (rnd() < 0.6 ? home.c1 : '#202020') : null,
          bald: rnd() < 0.1,
          shirt,
          fan: rnd(),
          scarf: rnd() < 0.18,
          ph: rnd(),
        });
      }
    }
    crowdFrames.forEach((cv, f) => {
      const g = cv.getContext('2d');
      for (let row = 0; row < CROWD_H / ROW_H; row++) {
        const y0 = row * ROW_H;
        g.fillStyle = row % 2 ? '#1a1a24' : '#20202c';
        g.fillRect(0, y0, VW, ROW_H);
        g.fillStyle = seatD;
        g.fillRect(0, y0 + 11, VW, 3);
        g.fillStyle = '#0c0c12';
        g.fillRect(0, y0 + 13, VW, 1);
      }
      // Aisles with steps and a handrail
      for (const [ax, aw] of [
        [0, 4],
        [VW - 4, 4],
        [156, 10],
      ]) {
        g.fillStyle = '#4c4c58';
        g.fillRect(ax, 0, aw, CROWD_H);
        g.fillStyle = '#34343e';
        for (let y = 0; y < CROWD_H; y += 7) {
          g.fillRect(ax, y, aw, 1);
        }
        if (aw > 6) {
          g.fillStyle = '#a0a0ac';
          g.fillRect(ax + aw / 2, 0, 1, CROWD_H);
        }
      }
      const cheer = f >= 2;
      for (const F of fans) {
        const y0 = F.row * ROW_H;
        const x = F.cx;
        if (F.empty) {
          g.fillStyle = seat;
          g.fillRect(x - 4, y0 + 6, 8, 5);
          g.fillStyle = seatD;
          g.fillRect(x - 4, y0 + 10, 8, 1);
          continue;
        }
        // who stands up when the crowd goes wild, and who moves a little in the idle frames
        const stand = cheer && F.fan < 0.7;
        const bounce = stand ? (f === 2 ? 3 : 2) : f === 1 && F.ph < 0.25 ? 1 : 0;
        const y = y0 - bounce;
        const lean = f === 1 && F.ph > 0.85 ? 1 : 0;
        const hx = x - 2 + lean;
        // outline, shoulders, head
        g.fillStyle = '#08080c';
        g.fillRect(x - 5, y + 5, 11, 7 + bounce);
        g.fillRect(hx - 1, y, 7, 7);
        g.fillStyle = F.shirt.c;
        g.fillRect(x - 4, y + 6, 9, 6 + bounce);
        g.fillStyle = mix(F.shirt.c, '#000000', 0.3);
        g.fillRect(x - 4, y + 6, 1, 6 + bounce);
        g.fillRect(x + 4, y + 6, 1, 6 + bounce);
        if (F.shirt.s) {
          g.fillStyle = F.shirt.s;
          g.fillRect(x - 4, y + 9, 9, 1);
        }
        g.fillStyle = F.skin;
        g.fillRect(hx, y + 1, 5, 5);
        g.fillStyle = '#101010';
        g.fillRect(hx + 1, y + 3, 1, 1);
        g.fillRect(hx + 3, y + 3, 1, 1);
        if (F.cap) {
          g.fillStyle = F.cap;
          g.fillRect(hx, y + 1, 5, 2);
          g.fillRect(hx + (lean ? 4 : -1), y + 2, 2, 1);
        } else if (!F.bald) {
          g.fillStyle = F.hair;
          g.fillRect(hx, y + 1, 5, 1);
          g.fillRect(hx, y + 2, 1, 1);
          g.fillRect(hx + 4, y + 2, 1, 1);
        }
        if (cheer && (stand || F.fan < 0.85)) {
          if (F.scarf && stand) {
            // scarf held up over the head, in the home colours
            const sy = y - 3 - (f === 3 ? 1 : 0);
            g.fillStyle = '#08080c';
            g.fillRect(x - 7, sy - 1, 15, 4);
            g.fillStyle = home.c1;
            g.fillRect(x - 6, sy, 13, 2);
            g.fillStyle = home.c3;
            for (let k = -6; k < 7; k += 3) {
              g.fillRect(x + k, sy, 1, 2);
            }
          } else if (stand) {
            // both arms up, alternating height between the two cheering frames
            const up = f === 2 ? 5 : 3;
            const up2 = f === 2 ? 3 : 5;
            g.fillStyle = F.shirt.c;
            g.fillRect(x - 5, y + 1 - up + 4, 2, up + 2);
            g.fillRect(x + 4, y + 1 - up2 + 4, 2, up2 + 2);
            g.fillStyle = F.skin;
            g.fillRect(x - 5, y - up + 3, 2, 2);
            g.fillRect(x + 4, y - up2 + 3, 2, 2);
          } else {
            // clapping in front of the chest
            g.fillStyle = F.skin;
            g.fillRect(x - 1 + (f === 2 ? 0 : 1), y + 7, 2, 2);
          }
        }
      }
    });
    crowd = crowdFrames[0];
  }
  crowdReady = true;
  buildCrowd(TEAM_DB[teamSel[0]], TEAM_DB[teamSel[1]]);
  // Crowd mood: idle, ooh (half stand up), cheering
  const crowdMood = { cheer: 0, ooh: 0, idle: 0, frame: 0 };
  function crowdFrameFor(dt, t) {
    crowdMood.cheer = Math.max(0, crowdMood.cheer - dt);
    crowdMood.ooh = Math.max(0, crowdMood.ooh - dt);
    if (crowdMood.cheer > 0) {
      return crowdFrames[2 + (((t * 5) | 0) % 2)];
    }
    if (crowdMood.ooh > 0) {
      return crowdFrames[2];
    }
    return crowdFrames[((t * 1.3) | 0) % 2];
  }
  const scratches = [];
  for (let i = 0; i < 2600; i++) {
    scratches.push([4 + rnd() * (WW - 8), rnd() * LL, rnd() < 0.5 ? 2 : 1]);
  }
  scratches.sort((a, b) => a[1] - b[1]);
  const meshPat = (() => {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 2;
    const g = c.getContext('2d');
    g.fillStyle = '#fcfcfc';
    g.fillRect(0, 0, 2, 2);
    g.fillStyle = '#9c9ca8';
    g.fillRect(0, 0, 1, 1);
    g.fillRect(1, 1, 1, 1);
    return ctx.createPattern(c, 'repeat');
  })();

  function halfW(z) {
    const zz = z < RR ? z : z > LL - RR ? LL - z : RR;
    return MID - RR + Math.sqrt(Math.max(0, RR * RR - (RR - zz) * (RR - zz)));
  }

  // ---------------- Rendering ----------------
  // Close broadcast camera: ZY = vertical zoom, the view also pans sideways (camX).
  const ZY = 1.75;
  const NET_H = 15;
  const cam = { z: 120, x: MID };
  let zTop = 120;
  let camX = MID;
  const SY = (z) => 20 + (z - zTop) * ZY;
  const SC = (z) => 2.05 + 0.0034 * (z - zTop);
  const SX = (x, z) => 160 + (x - camX) * SC(z);
  const rows = new Array(VH);

  const decals = [];
  const sparks = [];
  const marks = [];
  const sprays = [];
  const puckTrail = [];
  const flyers = [];
  let lastPhase = '';
  let shake = 0;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function render(v, dt, t, isReplay) {
    shake = Math.max(0, shake - dt);
    const sk = reduceMotion.matches ? 0 : shake * 9;
    ctx.setTransform(
      1,
      0,
      0,
      1,
      Math.round((Math.random() * 2 - 1) * sk),
      Math.round((Math.random() * 2 - 1) * sk),
    );
    ctx.fillStyle = '#000';
    ctx.fillRect(-4, -4, VW + 8, VH + 8);
    // The camera always follows the puck
    let focus = v.pk[1];
    let focusX = v.pk[0];
    const celebrating = !isReplay && v.cel >= 0;
    if (celebrating) {
      const a = v.p[v.cel * 2];
      const b = v.p[v.cel * 2 + 1];
      focus = (a[1] + b[1]) / 2;
      focusX = (a[0] + b[0]) / 2;
    }
    const me = mySlot >= 0 && mode !== 'attract' ? v.p[mySlot] : null;
    const target = Math.max(-14, Math.min(LL - 105, focus - 68));
    cam.z += (target - cam.z) * Math.min(1, dt * 4);
    cam.x += (Math.max(MID - 24, Math.min(MID + 24, focusX)) - cam.x) * Math.min(1, dt * 3);
    zTop = cam.z;
    camX = cam.x;

    crowd = crowdFrameFor(isReplay ? 0 : dt, t);
    const off = (((zTop * ZY) % CROWD_H) + CROWD_H) % CROWD_H;
    const ox = Math.round(((camX - MID) * 2.2) % VW);
    for (const dx of [-VW, 0, VW]) {
      ctx.drawImage(crowd, dx - ox, -off);
      ctx.drawImage(crowd, dx - ox, CROWD_H - off);
    }

    for (let y = 0; y < VH; y++) {
      rows[y] = null;
      const z = zTop + (y - 20) / ZY;
      if ((z >= -7 && z < -3.2) || (z > LL + 3.2 && z <= LL + 7)) {
        // glass above the end boards: see-through, with a few light streaks
        if (y % 3 === 0) {
          const hw = MID - RR;
          const xl = Math.round(SX(MID - hw, z));
          const xr = Math.round(SX(MID + hw, z));
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = C.glass;
          ctx.fillRect(xl, y, xr - xl + 1, 1);
          ctx.globalAlpha = 1;
        }
        continue;
      }
      if ((z >= -3.2 && z < 0) || (z > LL && z <= LL + 3.2)) {
        const d = z < 0 ? -z : z - LL;
        const hw = MID - RR;
        ctx.fillStyle = d < 1 ? C.kick : d < 2.4 ? C.board : C.k;
        const xl = Math.round(SX(MID - hw, z));
        const xr = Math.round(SX(MID + hw, z));
        ctx.fillRect(xl, y, xr - xl + 1, 1);
        continue;
      }
      if (z < 0 || z > LL) {
        continue;
      }
      const hw = halfW(z);
      const xl = Math.round(SX(MID - hw, z));
      const xr = Math.round(SX(MID + hw, z));
      rows[y] = [xl, xr];
      ctx.fillStyle = C.ice;
      ctx.fillRect(xl, y, xr - xl + 1, 1);
      ctx.fillStyle = C.kick;
      ctx.fillRect(xl - 1, y, 1, 1);
      ctx.fillRect(xr + 1, y, 1, 1);
      ctx.fillStyle = C.board;
      ctx.fillRect(xl - 3, y, 2, 1);
      ctx.fillRect(xr + 2, y, 2, 1);
      ctx.fillStyle = C.k;
      ctx.fillRect(xl - 4, y, 1, 1);
      ctx.fillRect(xr + 4, y, 1, 1);
      if (y % 3) {
        ctx.fillStyle = C.glass;
        ctx.fillRect(xl - 6, y, 2, 1);
        ctx.fillRect(xr + 5, y, 2, 1);
      }
    }
    const onIce = (x, y) => {
      const r = rows[y];
      return r && x >= r[0] && x <= r[1];
    };
    ctx.fillStyle = C.scr;
    const zLo = zTop - 20 / ZY - 2;
    const zHi = zTop + (VH - 20) / ZY + 2;
    let lo = 0;
    let hi = scratches.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (scratches[m][1] < zLo) {
        lo = m + 1;
      } else {
        hi = m;
      }
    }
    for (let si = lo; si < scratches.length; si++) {
      const [x, z, w] = scratches[si];
      if (z > zHi) {
        break;
      }
      const y = Math.round(SY(z));
      if (y < 0 || y >= VH) {
        continue;
      }
      const sx = Math.round(SX(x, z));
      if (onIce(sx, y)) {
        ctx.fillRect(sx, y, w, 1);
      }
    }
    // Rink lines
    const lines = [
      [Sim.GOALS[0].z, 1.2, C.red],
      [Sim.GOALS[1].z, 1.2, C.red],
      [LY.blue[0], 6, C.blue],
      [LY.blue[1], 6, C.blue],
      [LY.center, 2.5, C.red],
    ];
    for (const [lz, th, col] of lines) {
      const y0 = Math.round(SY(lz - th / 2));
      const y1 = Math.max(y0, Math.round(SY(lz + th / 2)) - 1);
      ctx.fillStyle = col;
      for (let y = Math.max(0, y0); y <= Math.min(VH - 1, y1); y++) {
        if (rows[y]) {
          ctx.fillRect(rows[y][0], y, rows[y][1] - rows[y][0] + 1, 1);
        }
      }
    }
    // Goal creases
    for (const G of Sim.GOALS) {
      for (let y = 0; y < VH; y++) {
        if (!rows[y]) {
          continue;
        }
        const z = zTop + (y - 20) / ZY;
        const dz = (z - G.z) * G.dir;
        if (dz < 0 || dz > 12) {
          continue;
        }
        const hx = Math.sqrt(144 - dz * dz);
        const x0 = Math.round(SX(MID - hx, z));
        const x1 = Math.round(SX(MID + hx, z));
        ctx.fillStyle = C.crease;
        ctx.fillRect(x0, y, x1 - x0 + 1, 1);
        ctx.fillStyle = C.red;
        ctx.fillRect(x0, y, 1, 1);
        ctx.fillRect(x1, y, 1, 1);
      }
    }
    const circle = (cx, cz, r, col) => {
      if (cz + r < zLo || cz - r > zHi) {
        return;
      }
      ctx.fillStyle = col;
      for (let i = 0; i < 480; i++) {
        const a = (i / 480) * Math.PI * 2;
        const x = cx + r * Math.cos(a);
        const z = cz + r * Math.sin(a);
        const px = Math.round(SX(x, z));
        const py = Math.round(SY(z));
        if (onIce(px, py)) {
          ctx.fillRect(px, py, 1, 1);
        }
      }
    };
    const dot = (x, z, col) => {
      const px = Math.round(SX(x, z));
      const py = Math.round(SY(z));
      if (onIce(px, py)) {
        ctx.fillStyle = col;
        ctx.fillRect(px, py, 2, 2);
      }
    };
    for (const cz of LY.circleZ) {
      for (const cx of LY.circleX) {
        circle(cx, cz, LY.circleR, C.red);
        dot(cx, cz, C.red);
      }
    }
    for (const cz of LY.neutralZ) {
      for (const cx of LY.circleX) {
        dot(cx, cz, C.red);
      }
    }
    circle(MID, LY.center, LY.circleR, C.blue);
    dot(MID, LY.center, C.blue);

    // Skate marks carved into the ice
    for (const m of marks) {
      const x0 = SX(m.x, m.z);
      const y0 = SY(m.z);
      const x1 = SX(m.x + m.dx, m.z + m.dz);
      const y1 = SY(m.z + m.dz);
      if (y0 < -4 || y0 > VH + 4) {
        continue;
      }
      if (onIce(Math.round(x0), Math.round(y0))) {
        pline(x0, y0, x1, y1, m.c);
      }
    }
    // Blood and teeth left on the ice by big hits
    for (const d of decals) {
      const dx = Math.round(SX(d.x, d.z));
      const dy = Math.round(SY(d.z));
      if (!onIce(dx, dy)) {
        continue;
      }
      if (d.helmet) {
        ctx.fillStyle = '#000';
        ctx.fillRect(dx - 4, dy - 3, 9, 5);
        ctx.fillStyle = TEAMS[d.team].Q;
        ctx.fillRect(dx - 3, dy - 2, 7, 3);
        ctx.fillStyle = TEAMS[d.team].Y;
        ctx.fillRect(dx, dy - 2, 1, 3);
        ctx.fillStyle = '#000';
        ctx.fillRect(dx - 2, dy + 1, 5, 1);
        continue;
      }
      if (d.tooth) {
        ctx.fillStyle = '#000';
        ctx.fillRect(dx - 1, dy - 1, 5, 4);
        ctx.fillStyle = '#fcf4dc';
        ctx.fillRect(dx, dy, 3, 2);
        ctx.fillStyle = '#a80020';
        ctx.fillRect(dx + 2, dy + 1, 1, 1);
      } else {
        ctx.fillStyle = d.c;
        ctx.fillRect(dx, dy, d.w + 1, d.big ? 2 : 1);
      }
    }
    // Puck trail: shows the flight of passes, shots and tip-ins
    if (v.pk[2] < 0 && v.ph === 'play') {
      puckTrail.push({ x: v.pk[0], z: v.pk[1], h: v.pk[3] || 0, t });
    } else {
      puckTrail.length = 0;
    }
    while (puckTrail.length && puckTrail[0].t < t - 0.28) {
      puckTrail.shift();
    }
    for (let k = 1; k < puckTrail.length; k++) {
      const A = puckTrail[k - 1];
      const B = puckTrail[k];
      const sp = Math.hypot(B.x - A.x, B.z - A.z) / Math.max(1e-3, B.t - A.t);
      if (sp < 60) {
        continue;
      }
      const age = (t - B.t) / 0.28;
      const col = sp > 230 ? (age < 0.5 ? C.yel : '#fca044') : age < 0.4 ? '#505060' : '#9c9ca8';
      const ax = SX(A.x, A.z);
      const ay = SY(A.z) - A.h;
      const bx2 = SX(B.x, B.z);
      const by2 = SY(B.z) - B.h;
      pline(ax, ay, bx2, by2, col);
      if (sp > 170) {
        pline(ax, ay + 1, bx2, by2 + 1, col);
      }
    }
    // Shadows
    const shadow = (x, z, w) => {
      const px = Math.round(SX(x, z));
      const py = Math.round(SY(z));
      ctx.fillStyle = C.shadow;
      ctx.fillRect(px - w, py, w * 2 + 1, 1);
      ctx.fillRect(px - w + 1, py - 1, w * 2 - 1, 1);
      ctx.fillRect(px - w + 1, py + 1, w * 2 - 1, 1);
      ctx.fillRect(px - w + 3, py + 2, w * 2 - 5, 1);
    };
    v.p.forEach((p) => shadow(p[0], p[1], 9));
    v.g.forEach((g) => shadow(g[0], g[1], 12));

    // Depth sorting
    const items = [];
    items.push({ z: Sim.GOALS[0].z, f: () => drawNet(Sim.GOALS[0]) });
    items.push({ z: Sim.GOALS[1].z + 4, f: () => drawNet(Sim.GOALS[1]) });
    drawLamps(v, t);
    v.g.forEach((g, gi) => items.push({ z: g[1], f: () => drawGoalie(g, gi) }));
    v.p.forEach((p, i) => items.push({ z: p[1], f: () => drawPlayer(p, i, v, t, dt, isReplay) }));
    const pkOwner = v.pk[2];
    if (!celebrating) {
      items.push({ z: pkOwner >= 0 ? v.p[pkOwner][1] + 0.1 : v.pk[1], f: () => drawPuck(v) });
    }
    items.sort((a, b) => a.z - b.z).forEach((it) => it.f());
    // Flying helmets
    if (v.ph === 'faceoff' && lastPhase !== 'faceoff') {
      flyers.length = 0;
      for (let k = decals.length - 1; k >= 0; k--) {
        if (decals[k].helmet) {
          decals.splice(k, 1);
        }
      }
    }
    lastPhase = v.ph;
    for (let k = flyers.length - 1; k >= 0; k--) {
      const f = flyers[k];
      if (!isReplay) {
        f.x += f.vx * dt;
        f.z += f.vz * dt;
        f.h += f.vh * dt;
        f.vh -= 220 * dt;
        f.spin += dt * 14;
      }
      if (f.h <= 0) {
        decals.push({ x: f.x, z: f.z, helmet: true, team: f.team });
        flyers.splice(k, 1);
        continue;
      }
      const hx = Math.round(SX(f.x, f.z));
      const hy = Math.round(SY(f.z) - f.h);
      const up = Math.cos(f.spin) > 0;
      const T = TEAMS[f.team];
      ctx.fillStyle = C.shadow;
      ctx.fillRect(Math.round(SX(f.x, f.z)) - 3, Math.round(SY(f.z)), 7, 1);
      ctx.fillStyle = '#000';
      ctx.fillRect(hx - 5, hy - 3, 11, 7);
      ctx.fillStyle = T.Q;
      ctx.fillRect(hx - 4, hy - 2, 9, 5);
      ctx.fillStyle = T.Y;
      ctx.fillRect(hx, hy - 2, 1, 5);
      ctx.fillStyle = T.q;
      ctx.fillRect(hx - 3, up ? hy - 2 : hy + 1, 2, 1);
      ctx.fillStyle = '#000';
      ctx.fillRect(hx - 2, up ? hy + 2 : hy - 2, 5, 1);
    }
    // Snow spray from hockey stops
    for (let k = sprays.length - 1; k >= 0; k--) {
      const s2 = sprays[k];
      s2.t -= dt;
      s2.x += s2.vx * dt;
      s2.y += s2.vy * dt;
      s2.vy += 60 * dt;
      if (s2.t <= 0) {
        sprays.splice(k, 1);
        continue;
      }
      ctx.fillStyle = s2.t > 0.15 ? '#fcfcfc' : '#c4dcf0';
      ctx.fillRect(Math.round(s2.x), Math.round(s2.y), 1, 1);
      ctx.fillStyle = '#9cbcdc';
      ctx.fillRect(Math.round(s2.x) + 1, Math.round(s2.y), 1, 1);
    }
    // Hit sparks
    for (let k = sparks.length - 1; k >= 0; k--) {
      const sp = sparks[k];
      sp.t -= dt;
      if (sp.t <= 0) {
        sparks.splice(k, 1);
        continue;
      }
      const cx = Math.round(SX(sp.x, sp.z));
      const cy = Math.round(SY(sp.z)) - 20;
      const r = Math.round((0.5 - sp.t) * 44);
      ctx.fillStyle = sp.t > 0.28 ? '#fcfcfc' : C.yel;
      for (let a = 0; a < 10; a++) {
        const an = (a * Math.PI) / 5 + sp.seed;
        ctx.fillRect(
          cx + Math.round(Math.cos(an) * r),
          cy + Math.round(Math.sin(an) * r * 0.7),
          3,
          1,
        );
      }
    }
    // Off-screen arrow: points from the edge of the screen towards your own player
    if (me) {
      const px = SX(me[0], me[1]);
      const py = SY(me[1]) - 16;
      if (px < 0 || px > VW || py < 0 || py > VH) {
        drawEdgeArrow(px, py);
      }
    }
    // Crosshair at the mouse position
    if (me && mouse.inside && !overlayOpen() && replayEl.hidden) {
      const mx = Math.round(mouse.x);
      const my = Math.round(mouse.y);
      ctx.fillStyle = '#000';
      ctx.fillRect(mx - 4, my - 1, 9, 3);
      ctx.fillRect(mx - 1, my - 4, 3, 9);
      ctx.fillStyle = mouse.left ? C.red : C.yel;
      ctx.fillRect(mx - 3, my, 7, 1);
      ctx.fillRect(mx, my - 3, 1, 7);
      ctx.fillStyle = '#000';
      ctx.fillRect(mx, my, 1, 1);
    }
  }

  function drawEdgeArrow(px, py) {
    const cx = VW / 2;
    const cy = VH / 2;
    const dx = px - cx;
    const dy = py - cy;
    const l = Math.hypot(dx, dy) || 1;
    const ux = dx / l;
    const uy = dy / l;
    const m = 11;
    const k = Math.min(
      (VW / 2 - m) / Math.max(1e-3, Math.abs(ux)),
      (VH / 2 - m) / Math.max(1e-3, Math.abs(uy)),
    );
    const ax = cx + ux * k;
    const ay = cy + uy * k;
    const tri = (s, col) => {
      const tx = ax + ux * 6 * s;
      const ty = ay + uy * 6 * s;
      const bx = ax - ux * 5 * s;
      const by = ay - uy * 5 * s;
      const nx = -uy * 6 * s;
      const ny = ux * 6 * s;
      const P = [
        [tx, ty],
        [bx + nx, by + ny],
        [bx - nx, by - ny],
      ];
      const minX = Math.floor(Math.min(...P.map((p) => p[0])));
      const maxX = Math.ceil(Math.max(...P.map((p) => p[0])));
      const minY = Math.floor(Math.min(...P.map((p) => p[1])));
      const maxY = Math.ceil(Math.max(...P.map((p) => p[1])));
      const side = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
      ctx.fillStyle = col;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const s1 = side(P[0], P[1], x + 0.5, y + 0.5);
          const s2 = side(P[1], P[2], x + 0.5, y + 0.5);
          const s3 = side(P[2], P[0], x + 0.5, y + 0.5);
          if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) {
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    };
    tri(1.35, '#000');
    tri(1, C.me);
  }

  // Red goal lamp on the glass behind each net; it flashes while a goal is being celebrated
  function drawLamps(v, t) {
    for (let gi = 0; gi < 2; gi++) {
      const G = Sim.GOALS[gi];
      const z = G.dir > 0 ? -6 : LL + 6;
      const px = Math.round(SX(MID, z));
      const py = Math.round(SY(z)) - (G.dir > 0 ? 8 : 12);
      if (py < -20 || py > VH + 20) {
        continue;
      }
      const lit = v.ph === 'goal' && v.cel === gi;
      const on = lit && ((t * 4) | 0) % 2 === 0;
      if (lit) {
        ctx.globalAlpha = on ? 0.22 : 0.1;
        ctx.fillStyle = '#ff1010';
        ctx.beginPath();
        ctx.arc(px, py, on ? 30 : 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = on ? 0.35 : 0.15;
        ctx.beginPath();
        ctx.arc(px, py, 13, 0, Math.PI * 2);
        ctx.fill();
        // rotating beams
        const a = t * 7;
        ctx.globalAlpha = 0.18;
        for (const s of [0, Math.PI]) {
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.arc(px, py, 48, a + s - 0.18, a + s + 0.18);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#000';
      ctx.fillRect(px - 5, py - 4, 11, 9);
      ctx.fillStyle = '#3c3c44';
      ctx.fillRect(px - 4, py + 2, 9, 2);
      ctx.fillStyle = on ? '#ff2a1a' : lit ? '#b80c00' : '#5c0c08';
      ctx.fillRect(px - 4, py - 3, 9, 5);
      ctx.fillStyle = on ? '#ffd8c8' : '#8c2c24';
      ctx.fillRect(px - 2, py - 2, 2, 1);
    }
  }

  function drawNet(G) {
    const P = (x, z, h) => [SX(x, z), SY(z) - h];
    const A = Sim.POST_L;
    const B = Sim.POST_R;
    const HF = NET_H;
    const HB = NET_H - 4;
    const pts = [
      P(A, G.back, 0),
      P(A, G.back, HB),
      P(A, G.z, HF),
      P(B, G.z, HF),
      P(B, G.back, HB),
      P(B, G.back, 0),
    ];
    ctx.fillStyle = meshPat;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.fill();
    const L = (a, b) => {
      pline(a[0], a[1], b[0], b[1], C.red);
      pline(a[0] + 1, a[1], b[0] + 1, b[1], C.red);
    };
    L(P(A, G.z, 0), P(A, G.z, HF));
    L(P(B, G.z, 0), P(B, G.z, HF));
    L(P(A, G.z, HF), P(B, G.z, HF));
    L(P(A, G.z, HF), P(A, G.back, HB));
    L(P(B, G.z, HF), P(B, G.back, HB));
    L(P(A, G.back, HB), P(B, G.back, HB));
    L(P(A, G.z, 0), P(A, G.back, 0));
    L(P(B, G.z, 0), P(B, G.back, 0));
    L(P(A, G.back, 0), P(B, G.back, 0));
  }

  function drawGoalie(g, gi) {
    const team = gi === 0 ? 1 : 0;
    const pose = g[2] || 0;
    const P = pal(team, gi === 0 ? 4 : 5);
    const spr =
      pose === 3
        ? sprite(
            'gbf' + gi,
            () => HELMET(gi === 0 ? look().G_BUTTER_F : look().G_BUTTER_B, gi === 0 ? 6 : 8, 3),
            P,
          )
        : sprite(
            'g' + gi,
            () => HELMET(gi === 0 ? look().G_FRONT : look().G_BACK, gi === 0 ? 6 : 8, 3),
            P,
          );
    const px = Math.round(SX(g[0], g[1]));
    const py = Math.round(SY(g[1]));
    const top = py - spr.height + 1;
    const cy = top + 17;
    ctx.drawImage(spr, px - 15, top);
    if (pose === 1) {
      // glove stretched out to the left
      ctx.fillStyle = '#000';
      ctx.fillRect(px - 20, cy - 2, 7, 6);
      ctx.fillRect(px - 28, cy - 4, 9, 10);
      ctx.fillStyle = P.J;
      ctx.fillRect(px - 19, cy - 1, 6, 4);
      ctx.fillStyle = P.G;
      ctx.fillRect(px - 27, cy - 3, 7, 8);
      ctx.fillStyle = '#fcfcfc';
      ctx.fillRect(px - 25, cy - 1, 3, 3);
      ctx.fillStyle = '#fcfcfc';
      ctx.fillRect(px - 32, cy - 2, 3, 1);
      ctx.fillRect(px - 31, cy + 3, 2, 1);
    } else if (pose === 2) {
      // blocker punched out to the right
      ctx.fillStyle = '#000';
      ctx.fillRect(px + 13, cy - 2, 8, 6);
      ctx.fillRect(px + 20, cy - 7, 10, 15);
      ctx.fillStyle = P.J;
      ctx.fillRect(px + 13, cy - 1, 7, 4);
      ctx.fillStyle = P.L;
      ctx.fillRect(px + 21, cy - 6, 8, 13);
      ctx.fillStyle = P.J;
      ctx.fillRect(px + 21, cy, 8, 2);
      ctx.fillStyle = '#fcfcfc';
      ctx.fillRect(px + 32, cy - 2, 3, 1);
      ctx.fillRect(px + 32, cy + 3, 2, 1);
    }
  }

  // Per-player face damage (missing teeth, black eye) and skating state, kept on the client
  const face = [0, 1, 2, 3].map(() => ({ teeth: 0, bruise: false }));
  const skating = [0, 1, 2, 3].map(() => ({
    frame: 'GLIDE',
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    sfx: 0,
    mark: 0,
  }));
  const TOOTH_ORDER = [11, 13, 9, 12, 14, 10];

  // Own player: a green arrow with a black outline, easy to spot on white ice and dark jerseys
  function meMarker(px, y) {
    ctx.fillStyle = '#000';
    for (let r = 0; r < 6; r++) {
      ctx.fillRect(px - 5 + r, y - 6 + r, 11 - r * 2, 1);
    }
    ctx.fillStyle = C.me;
    for (let r = 0; r < 4; r++) {
      ctx.fillRect(px - 3 + r, y - 5 + r, 7 - r * 2, 1);
    }
  }

  function drawPlayer(p, i, v, t, dt, isReplay) {
    const [x, z, fx, fz, stun, side, windup, defl, speed] = p;
    const skate = p[14] || 0;
    const lean = p[15] || 0;
    const charge = p[16] ?? -1;
    const swinging = p[17] || 0;
    const team = i < 2 ? 0 : 1;
    const P = pal(team, i);
    const px = Math.round(SX(x, z));
    const py = Math.round(SY(z));
    const st = skating[i];
    if (!isReplay) {
      if (dt > 0) {
        st.vx = (x - st.x) / dt;
        st.vz = (z - st.z) / dt;
      }
      st.x = x;
      st.z = z;
    }
    if (stun) {
      // Knocked flat on the ice, seeing stars
      const hm = p[20] !== 0;
      const spr = sprite(
        'f' + team + '_' + i + 'GLIDE' + hm,
        () => (hm ? HELMET(look().FRONT, 6) : look().FRONT).concat(GLIDE),
        P,
        false,
      );
      ctx.save();
      ctx.translate(px, py - 6);
      ctx.rotate(((fx < 0 ? -1 : 1) * Math.PI) / 2);
      ctx.drawImage(spr, -12, -17);
      ctx.restore();
      ctx.fillStyle = C.yel;
      for (let k = 0; k < 3; k++) {
        const a = t * 5 + k * 2.1;
        ctx.fillRect(px + Math.round(Math.cos(a) * 9), py - 18 + Math.round(Math.sin(a) * 3), 2, 2);
      }
      if (i === mySlot && mode !== 'attract') {
        meMarker(px, py - 28);
      }
      return;
    }
    // Skating animation: alternating pushes, glides, crossovers in turns, hockey stops
    let frame = 'GLIDE';
    if (skate === 4) {
      frame = 'STOP';
    } else if (skate === 2) {
      frame = ((t * 6 + i) | 0) % 2 ? 'CROSS' : 'GLIDE';
    } else if (skate === 1 && speed > 6) {
      frame = ['PUSHL', 'GLIDE', 'PUSHR', 'GLIDE'][
        ((t * (1.6 + speed * 0.035) + i * 0.37) | 0) % 4
      ];
    }
    if (!isReplay) {
      skateEffects(i, st, frame, x, z, px, py, fx);
    }
    const back = fz < 0.15;
    const flip = fx < -0.2;
    const hm = p[20] !== 0;
    const key = (back ? 'b' : 'f') + team + '_' + i + frame + lean + (hm ? 'H' : '');
    const spr = sprite(
      key,
      () =>
        LEAN(
          hm
            ? HELMET(back ? look().BACK : look().FRONT, back ? 8 : 6)
            : back
              ? look().BACK
              : look().FRONT,
          lean,
        ).concat(LEGS[frame]),
      P,
      flip,
      back ? NUMS[i] : null,
    );
    const celeb = v.cel >= 0 && v.cel === team;
    const sx0 = px - 12;
    const sy0 = py - spr.height + 1;
    // Stick
    const ext = defl ? 2 : 0;
    const wbx = x + (p[11] ?? fx * 7) + fx * ext;
    const wbz = z + (p[12] ?? fz * 7) + fz * ext;
    const bx = SX(wbx, wbz);
    const by = SY(wbz);
    const gx = px + (bx > px ? 9 : -9);
    const gy = py - 15;
    const drawStick = () => {
      if (celeb) {
        // Celebrating: short arms raised beside the helmet, the stick held crosswise in one glove
        const s = flip ? -1 : 1;
        const gy = sy0 + 2;
        for (const d of [-1, 1]) {
          pline(px + 8 * d, sy0 + 14, px + 9 * d, gy + 3, '#000');
          pline(px + 9 * d, sy0 + 14, px + 10 * d, gy + 3, P.J);
        }
        // stick across, held by its shaft in the stick-side glove, blade out on the far side
        const x0 = px + 3 * s;
        const x1 = px + 29 * s;
        pline(x0, gy, x1, gy, C.stick);
        pline(x0, gy + 1, x1, gy + 1, '#4c2c08');
        ctx.fillStyle = C.k;
        ctx.fillRect(s > 0 ? x1 - 1 : x1 - 4, gy - 1, 6, 3);
        for (const d of [-1, 1]) {
          ctx.fillStyle = '#000';
          ctx.fillRect(px + 10 * d - 3, gy - 2, 6, 6);
          ctx.fillStyle = P.G;
          ctx.fillRect(px + 10 * d - 2, gy - 1, 4, 4);
        }
        return;
      }
      if (charge >= 0) {
        // Charging a check: both hands forward, stick held across the chest
        const yy = sy0 + 17;
        pline(px - 13, yy, px + 13, yy, C.stick);
        pline(px - 13, yy + 1, px + 13, yy + 1, '#4c2c08');
        ctx.fillStyle = '#000';
        ctx.fillRect(px - 10, yy - 2, 5, 5);
        ctx.fillRect(px + 5, yy - 2, 5, 5);
        ctx.fillStyle = P.G;
        ctx.fillRect(px - 9, yy - 1, 3, 3);
        ctx.fillRect(px + 6, yy - 1, 3, 3);
      } else if (windup >= 0) {
        const hx = gx + (bx > px ? -10 : 10);
        const hy = gy - 13 - Math.min(7, windup * 8);
        pline(gx, gy, hx, hy, C.stick);
        pline(gx + 1, gy, hx + 1, hy, C.stick);
        ctx.fillStyle = C.k;
        ctx.fillRect(hx - 2, hy, 5, 2);
      } else {
        pline(gx, gy, bx, by, C.stick);
        pline(gx + 1, gy, bx + 1, by, '#4c2c08');
        ctx.fillStyle = defl ? C.yel : C.k;
        ctx.fillRect(Math.round(bx) + (bx > px ? 0 : -5), Math.round(by), 6, 2);
        if (swinging) {
          ctx.fillStyle = '#fcfcfc';
          for (let k = 1; k < 5; k++) {
            ctx.fillRect(Math.round(bx) + (bx > px ? -k * 3 : k * 3), Math.round(by) - k * 2, 2, 1);
          }
        }
      }
    };
    if (back) {
      drawStick();
    }
    ctx.drawImage(spr, sx0, sy0);
    // Face damage: missing teeth and a black eye
    if (!back) {
      const fd = face[i];
      const fxp = (c) => sx0 + (flip ? 23 - c : c);
      ctx.fillStyle = '#000';
      for (let k = 0; k < Math.min(6, fd.teeth); k++) {
        ctx.fillRect(fxp(TOOTH_ORDER[k]), sy0 + (gnus ? 12 : 9), 1, 1);
      }
      if (fd.bruise) {
        ctx.fillStyle = '#6c3c8c';
        for (const [c, r] of [
          [7, 6],
          [7, 7],
          [8, 7],
          [9, 7],
        ]) {
          ctx.fillRect(fxp(c), sy0 + r, 1, 1);
        }
      }
    }
    if (!back) {
      drawStick();
    }
    // Dash: short streaks behind the skates
    if (p[19] && speed > 40) {
      ctx.fillStyle = '#c4d4e8';
      for (let k = 0; k < 2; k++) {
        ctx.fillRect(px - Math.round(fx * 14) - 6 + k * 8, py - 2 - k * 3, 5, 1);
      }
    }
    // Speed lines while lunging into a check
    if (p[9]) {
      ctx.fillStyle = '#9c9ca8';
      for (let k = 0; k < 3; k++) {
        ctx.fillRect(px - Math.round(fx * 16) - 4 + k * 4, sy0 + 10 + k * 6, 6, 1);
      }
    }
    // Meter above the player
    const meter = (val, col) => {
      ctx.fillStyle = C.k;
      ctx.fillRect(px - 11, sy0 - 6, 22, 4);
      ctx.fillStyle = col;
      ctx.fillRect(px - 10, sy0 - 5, Math.round(Math.min(1, val) * 20), 2);
    };
    // The button's meter: white = a pass on release, yellow = a shot, red = a slapshot loading
    if (windup >= 0) {
      meter(
        windup / 1.2,
        windup < Sim.K.PASS_TAP ? '#fcfcfc' : windup < Sim.K.SLAP_HOLD ? C.yel : C.red,
      );
    }
    // Name tag and own-player marker
    let ty = sy0 - 7;
    if (i === mySlot && mode !== 'attract') {
      meMarker(px, ty);
      ty -= 8;
    }
    // Call bubble: PASS! / SHOOT!
    const call = p[13] || 0;
    if (call) {
      const label = call === 1 ? 'PASS!' : 'SHOOT!';
      const w = textW(label) + 6;
      const bx0 = px - (w >> 1);
      const by0 = ty - 11;
      ctx.fillStyle = '#000';
      ctx.fillRect(bx0 - 1, by0 - 1, w + 2, 9);
      ctx.fillRect(px - 1, by0 + 8, 3, 2);
      ctx.fillStyle = call === 1 ? '#fcfcfc' : C.yel;
      ctx.fillRect(bx0, by0, w, 7);
      ctx.fillRect(px, by0 + 7, 1, 2);
      ctx.fillStyle = '#000';
      for (let k = 0; k < label.length; k++) {
        const gl = FONT[label[k]];
        if (!gl) {
          continue;
        }
        for (let bb = 0; bb < 15; bb++) {
          if (gl[bb] === '1') {
            ctx.fillRect(bx0 + 3 + k * 4 + (bb % 3), by0 + 1 + ((bb / 3) | 0), 1, 1);
          }
        }
      }
      ty -= 11;
    }
    // Every player's name in quiet white: a soft shadow instead of an outline, a little see-through
    const nm = v.n[i];
    if (nm) {
      const str = nm.slice(0, 14).toUpperCase();
      const x0 = px - (textW(str) >> 1);
      const y0 = ty - 6;
      ctx.globalAlpha = 0.7;
      for (const [col, dx, dy] of [
        ['#000', 1, 1],
        ['#fff', 0, 0],
      ]) {
        ctx.fillStyle = col;
        for (let k = 0; k < str.length; k++) {
          const gl = FONT[str[k]];
          if (!gl) {
            continue;
          }
          for (let bb = 0; bb < 15; bb++) {
            if (gl[bb] === '1') {
              ctx.fillRect(x0 + dx + k * 4 + (bb % 3), y0 + dy + ((bb / 3) | 0), 1, 1);
            }
          }
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  // Skate marks, snow spray and the scrape sound of each push
  function skateEffects(i, st, frame, x, z, px, py, fx) {
    const prev = st.frame;
    st.frame = frame;
    const sp = Math.hypot(st.vx, st.vz);
    if (sp < 5) {
      return;
    }
    const ux = st.vx / sp;
    const uz = st.vz / sp;
    const nx = -uz;
    const nz = ux;
    const now = performance.now();
    const onScreen = px > -20 && px < VW + 20 && py > 0 && py < VH + 30;
    const vol = !onScreen ? 0 : i === mySlot ? 1 : 0.45;
    if ((frame === 'PUSHL' || frame === 'PUSHR') && frame !== prev) {
      if (vol && now - st.sfx > 90) {
        strideSfx(vol * Math.min(1, sp / 60));
        st.sfx = now;
      }
      // the pushing skate carves a short diagonal line outwards and backwards
    } else if (frame === 'CROSS' && frame !== prev) {
      if (vol && now - st.sfx > 90) {
        strideSfx(vol * 0.8);
        st.sfx = now;
      }
      // ice shavings thrown to the outside of the turn
      const out = (fx >= 0 ? -1 : 1) * (Math.abs(ux) > 0.3 ? Math.sign(ux) : 1);
      for (let k = 0; k < 7; k++) {
        sprays.push({
          x: px + (Math.random() - 0.5) * 10,
          y: py - 1,
          vx: out * (40 + Math.random() * 50) - ux * 20,
          vy: -25 - Math.random() * 35,
          t: 0.22 + Math.random() * 0.15,
        });
      }
    } else if (frame === 'STOP') {
      if (now - st.mark > 45) {
        st.mark = now;
        if (vol && now - st.sfx > 260) {
          stopSfx(vol);
          st.sfx = now;
        }
        for (let k = 0; k < 6; k++) {
          sprays.push({
            x: px + (Math.random() - 0.5) * 16,
            y: py - 1,
            vx: ux * 70 + (Math.random() - 0.5) * 50,
            vy: -30 - Math.random() * 40,
            t: 0.3 + Math.random() * 0.15,
          });
        }
      }
    }
    while (marks.length > 1400) {
      marks.shift();
    }
  }

  function drawPuck(v) {
    const [x, z] = v.pk;
    const px = Math.round(SX(x, z));
    const py = Math.round(SY(z));
    const h = Math.round(v.pk[3] || 0);
    const qy = py - h;
    ctx.fillStyle = C.shadow;
    ctx.fillRect(px - 3, py + 2, 7, 1);
    if (h > 0) {
      ctx.fillStyle = '#9c9ca8';
      ctx.fillRect(px - 3, py + 1, 7, 2);
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(px - 3, qy - 1, 7, 3);
    ctx.fillRect(px - 2, qy + 2, 5, 1);
    ctx.fillStyle = '#505060';
    ctx.fillRect(px - 2, qy - 2, 5, 1);
    ctx.fillStyle = '#9c9ca8';
    ctx.fillRect(px - 1, qy - 2, 2, 1);
  }

  // ---------------- Sound ----------------
  let ac = null;
  function beep(freq, dur, type, vol, slide) {
    if (!ac || !soundOn) {
      return;
    }
    const o = ac.createOscillator();
    const g = ac.createGain();
    const now = ac.currentTime;
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, now);
    if (slide) {
      o.frequency.exponentialRampToValueAtTime(slide, now + dur);
    }
    g.gain.setValueAtTime(vol || 0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(ac.destination);
    o.start(now);
    o.stop(now + dur);
  }
  function noise(dur, vol) {
    if (!ac || !soundOn) {
      return;
    }
    fnoise('allpass', 1000, 0, 0.7, dur, vol || 0.08);
  }
  let soundOn = true;
  // ---------------- Lo-fi growls ----------------
  // Low, rough, bit-crushed male "örinä": sawtooth + sub-octave through moving vowel formants,
  // a fast LFO for the gravel, then quantised and low-passed like an old sample.
  let lofiIn = null;
  let lastGrowl = 0;
  function lofi() {
    if (lofiIn) {
      return lofiIn;
    }
    const ws = ac.createWaveShaper();
    const n = 2048;
    const c = new Float32Array(n);
    const steps = 7;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.round(Math.tanh(x * 3.5) * steps) / steps;
    }
    ws.curve = c;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2000;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 110;
    const out = ac.createGain();
    out.gain.value = 0.4;
    ws.connect(lp).connect(hp).connect(out).connect(ac.destination);
    return (lofiIn = ws);
  }
  const GROWLS = {
    roar: {
      dur: 1.1,
      f: [88, 118, 72],
      v: [
        [380, 800],
        [760, 1150],
        [520, 1000],
      ],
      vol: 0.55,
      rough: 38,
    }, // goal: "UUAARGH"
    bark: {
      dur: 0.3,
      f: [125, 135, 95],
      v: [
        [520, 1700],
        [720, 1250],
        [650, 1100],
      ],
      vol: 0.5,
      rough: 30,
    }, // call: "HEY!"
    grunt: {
      dur: 0.32,
      f: [92, 84, 60],
      v: [
        [420, 900],
        [450, 850],
        [380, 800],
      ],
      vol: 0.5,
      rough: 42,
    }, // hit: "HNGH"
    ugh: {
      dur: 0.42,
      f: [112, 96, 66],
      v: [
        [560, 950],
        [480, 880],
        [400, 760],
      ],
      vol: 0.5,
      rough: 35,
    }, // taking a hit: "UGH"
    hah: {
      dur: 0.5,
      f: [100, 128, 90],
      v: [
        [650, 1100],
        [760, 1250],
        [600, 1050],
      ],
      vol: 0.45,
      rough: 30,
    }, // save / post: "HAAH"
  };
  function growl(kind, vol) {
    if (!ac || !soundOn || mode === 'attract') {
      return;
    }
    const now0 = performance.now();
    if (now0 - lastGrowl < 180) {
      return;
    }
    lastGrowl = now0;
    const G = GROWLS[kind] || GROWLS.grunt;
    const t = ac.currentTime;
    const d = G.dur * (0.85 + Math.random() * 0.3);
    const pf = 0.85 + Math.random() * 0.3;
    const src = ac.createGain();
    const o = ac.createOscillator();
    const sub = ac.createOscillator();
    const subG = ac.createGain();
    o.type = 'sawtooth';
    sub.type = 'square';
    subG.gain.value = 0.35;
    for (const [osc, mul] of [
      [o, 1],
      [sub, 0.5],
    ]) {
      osc.frequency.setValueAtTime(G.f[0] * pf * mul, t);
      osc.frequency.linearRampToValueAtTime(G.f[1] * pf * mul, t + d * 0.3);
      osc.frequency.exponentialRampToValueAtTime(G.f[2] * pf * mul, t + d);
    }
    const lfo = ac.createOscillator();
    const lfoG = ac.createGain();
    lfo.frequency.value = G.rough;
    lfoG.gain.value = 14;
    lfo.connect(lfoG);
    lfoG.connect(o.frequency);
    lfoG.connect(sub.frequency);
    o.connect(src);
    sub.connect(subG).connect(src);
    const env = ac.createGain();
    const peak = G.vol * (vol || 1);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(peak, t + 0.035);
    env.gain.setValueAtTime(peak, t + d * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t + d);
    for (let k = 0; k < 2; k++) {
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = k ? 9 : 6;
      f.frequency.setValueAtTime(G.v[0][k], t);
      f.frequency.linearRampToValueAtTime(G.v[1][k], t + d * 0.35);
      f.frequency.linearRampToValueAtTime(G.v[2][k], t + d);
      src.connect(f).connect(env);
    }
    env.connect(lofi());
    fnoise('bandpass', 900, 600, 1.2, d * 0.8, 0.05 * (vol || 1)); // breath / rasp
    for (const osc of [o, sub, lfo]) {
      osc.start(t);
      osc.stop(t + d + 0.05);
    }
  }
  // Former speech shouts are now growls
  function shout(_, urgent) {
    growl(urgent ? 'bark' : 'roar');
  }
  function grunt(vol) {
    growl('grunt', vol);
  }
  // ---------------- Theme music (synthesized, no audio files) ----------------
  // A calm, simple theme to hear again and again: soft pad chords in D major, a round bass on
  // the beat, a light kick and hat, and a short four-note tune that comes only every other line.
  // Mostly space and warm low sounds, nothing sharp or busy. 8 bars, then it starts over.
  // track: 'theme' in the menus and stoppages, 'replay' under goal replays
  const music = {
    on: true,
    playing: false,
    next: 0,
    step: 0,
    out: null,
    noise: null,
    dist: null,
    track: 'theme',
  };
  const BPM = 92;
  const S16 = 60 / BPM / 4;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function startMusic(track) {
    if (!ac || music.playing || !music.on) {
      return;
    }
    music.track = track || 'theme';
    music.out = ac.createGain();
    music.out.connect(ac.destination);
    // The replay music fades in under the goal horn; the theme starts at once
    if (music.track === 'replay') {
      music.out.gain.setValueAtTime(0.0001, ac.currentTime);
      music.out.gain.linearRampToValueAtTime(0.45, ac.currentTime + 1.2);
    } else {
      music.out.gain.value = 0.26;
    }
    const len = ac.sampleRate * 0.3;
    const b = ac.createBuffer(1, len, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = Math.random() * 2 - 1;
    }
    music.noise = b;
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = i / 512 - 1;
      curve[i] = Math.tanh(x * 6);
    }
    music.dist = curve;
    music.playing = true;
    music.next = ac.currentTime + 0.1;
    music.step = 0;
  }
  function stopMusic() {
    music.playing = false;
    const o = music.out;
    music.out = null;
    if (o) {
      const t = ac.currentTime;
      o.gain.setValueAtTime(o.gain.value, t);
      o.gain.linearRampToValueAtTime(0, t + 0.6);
      setTimeout(() => o.disconnect(), 700);
    }
  }
  function env(node, t, peak, dur) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    node.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function kick(t, v) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.2);
    env(g, t, 0.95 * (v || 1), 0.32);
    o.connect(g).connect(music.out);
    o.start(t);
    o.stop(t + 0.35);
  }
  function noiseHit(t, hp, peak, dur, lp) {
    const s = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    const f2 = ac.createBiquadFilter();
    const g = ac.createGain();
    s.buffer = music.noise;
    s.loop = true;
    f.type = 'highpass';
    f.frequency.value = hp;
    f2.type = 'lowpass';
    f2.frequency.value = lp || 9000;
    env(g, t, peak, dur);
    s.connect(f).connect(f2).connect(g).connect(music.out);
    s.start(t);
    s.stop(t + dur + 0.02);
  }
  // A big, dark snare on the third beat (half time): body plus a long, filtered tail
  const snare = (t, v) => {
    noiseHit(t, 700, 0.32 * v, 0.32, 5000);
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    env(g, t, 0.2 * v, 0.12);
    o.connect(g).connect(music.out);
    o.start(t);
    o.stop(t + 0.15);
  };
  // Floor toms / taiko: a deep pitched thump
  function tom(t, f0, v) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(f0 * 1.5, t);
    o.frequency.exponentialRampToValueAtTime(f0, t + 0.06);
    env(g, t, 0.55 * v, 0.45);
    o.connect(g).connect(music.out);
    o.start(t);
    o.stop(t + 0.5);
    noiseHit(t, 150, 0.06 * v, 0.08, 1200);
  }
  function timp(t, m, v) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(mtof(m) * 1.04, t);
    o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.08);
    env(g, t, 0.5 * v, 1.1);
    o.connect(g).connect(music.out);
    o.start(t);
    o.stop(t + 1.15);
  }
  function bass(t, m, dur) {
    const o = ac.createOscillator();
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.value = mtof(m);
    f.type = 'lowpass';
    f.frequency.value = 320;
    env(g, t, 0.34, dur);
    o.connect(f).connect(g).connect(music.out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  // Strings: a soft eighth-note pulse, two detuned saws through a dark filter
  function strings(t, m, dur, v) {
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    f.type = 'lowpass';
    f.frequency.value = 1200;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09 * v, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const dt of [-7, 7]) {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(m);
      o.detune.value = dt;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
    f.connect(g).connect(music.out);
  }
  // Horns: detuned saws, a swell and a filter that opens only half way to bright
  function hornSection(t, notes, dur, v) {
    // not horn(): that is the goal horn
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    f.type = 'lowpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(320, t);
    f.frequency.exponentialRampToValueAtTime(2000, t + 0.07);
    f.frequency.exponentialRampToValueAtTime(1100, t + Math.max(0.1, dur * 0.7));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.06);
    g.gain.setValueAtTime(v * 0.9, t + Math.max(0.07, dur - 0.1));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    for (const m of notes) {
      for (const dt of [-8, 0, 8]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mtof(m);
        o.detune.value = dt;
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 0.15);
      }
    }
    f.connect(g).connect(music.out);
  }
  // Soft pad: a chord of triangle waves with a slow swell and a dark filter
  function pad(t, notes, dur, v) {
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.35);
    g.gain.setValueAtTime(v, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const m of notes) {
      for (const dt of [-4, 4]) {
        const o = ac.createOscillator();
        o.type = 'triangle';
        o.frequency.value = mtof(m);
        o.detune.value = dt;
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    }
    f.connect(g).connect(music.out);
  }
  // Round bass: a sine with a little triangle on top for definition
  function softBass(t, m, dur) {
    const g = ac.createGain();
    env(g, t, 0.3, dur);
    for (const [type, k] of [
      ['sine', 1],
      ['triangle', 0.35],
    ]) {
      const o = ac.createOscillator();
      const og = ac.createGain();
      o.type = type;
      o.frequency.value = mtof(m);
      og.gain.value = k;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
    g.connect(music.out);
  }
  // The tune: a mellow electric-piano-like bell, sine plus a quiet octave that fades first
  function bell(t, m, dur) {
    const g = ac.createGain();
    const g2 = ac.createGain();
    const o = ac.createOscillator();
    const o2 = ac.createOscillator();
    o.type = 'sine';
    o.frequency.value = mtof(m);
    o2.type = 'sine';
    o2.frequency.value = mtof(m + 12);
    env(g, t, 0.13, dur);
    env(g2, t, 0.03, Math.min(dur, 0.4));
    o.connect(g).connect(music.out);
    o2.connect(g2).connect(music.out);
    o.start(t);
    o.stop(t + dur + 0.02);
    o2.start(t);
    o2.stop(t + dur + 0.02);
  }
  // Chords per bar: D, Bm, G, A | D, Bm, G, D (root for the bass, then the pad's notes)
  const ROOTS = [38, 35, 43, 45, 38, 35, 43, 38];
  const PADS = [
    [62, 66, 69],
    [62, 66, 71],
    [62, 67, 71],
    [61, 64, 69],
    [62, 66, 69],
    [62, 66, 71],
    [62, 67, 71],
    [62, 66, 69],
  ];
  // The tune: [step in the bar, MIDI note, length in steps]. Only in bars 1-2 and 5-6; the rest is space.
  const THEME = [
    [
      [0, 66, 4],
      [4, 69, 4],
      [8, 71, 8],
    ],
    [[0, 69, 16]],
    [],
    [],
    [
      [0, 66, 4],
      [4, 69, 4],
      [8, 74, 8],
    ],
    [[0, 71, 12]],
    [],
    [],
  ];
  function scheduleMusic() {
    if (!music.playing || !ac) {
      return;
    }
    if (music.track === 'replay') {
      return scheduleReplay();
    }
    while (music.next < ac.currentTime + 0.25) {
      const st = music.step % 128;
      const bar = (st / 16) | 0;
      const s = st % 16;
      const t = music.next;
      const root = ROOTS[bar];
      if (s === 0) {
        pad(t, PADS[bar], S16 * 16, 0.05);
      }
      if (s === 0 || s === 8) {
        softBass(t, root, S16 * 7);
        kick(t, s ? 0.35 : 0.5);
      }
      if (s === 4 || s === 12) {
        noiseHit(t, 6000, 0.02, 0.06, 10000);
      } // a quiet hat on 2 and 4
      for (const [ns, m, len] of THEME[bar]) {
        if (ns === s) {
          bell(t, m, S16 * len * 0.95);
        }
      }
      music.next += S16;
      music.step++;
    }
  }

  // ---------------- Replay music: tense and building ----------------
  // D minor over a pedal: a pulsing low ostinato, a heartbeat kick, high strings creeping up by
  // half steps, and a riser and snare roll into the top of every 4 bars.
  const R16 = 60 / 96 / 4;
  const R_CHORDS = [
    [50, 53, 57],
    [50, 53, 58],
    [50, 53, 57],
    [51, 55, 58],
  ]; // Dm, Dm(b6), Dm, Eb
  const R_CREEP = [69, 70, 71, 72]; // A, Bb, B, C: one step closer each bar
  function riser(t, dur) {
    const s = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    s.buffer = music.noise;
    s.loop = true;
    f.type = 'bandpass';
    f.Q.value = 1.5;
    f.frequency.setValueAtTime(400, t);
    f.frequency.exponentialRampToValueAtTime(5000, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + dur);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
    s.connect(f).connect(g).connect(music.out);
    s.start(t);
    s.stop(t + dur + 0.1);
  }
  function scheduleReplay() {
    while (music.next < ac.currentTime + 0.25) {
      const st = music.step % 64;
      const bar = (st / 16) | 0;
      const s = st % 16;
      const t = music.next;
      const ch = R_CHORDS[bar];
      // Heartbeat: a double kick on every beat pair, toms closing each bar
      if (s === 0 || s === 3 || s === 8 || s === 11) {
        kick(t, s % 8 ? 0.55 : 0.85);
      }
      if (s === 14) {
        tom(t, 98, 0.6);
      }
      if (s === 15) {
        tom(t, 82, 0.7);
      }
      // Low ostinato on the pedal D, accent every beat; bass doubles it below
      strings(t, [38, 38, 45, 38][s % 4] + 12, R16 * 0.8, s % 4 === 0 ? 1.7 : 1.1);
      if (s % 4 === 0) {
        bass(t, 38, R16 * 3);
      }
      // High strings hold a creeping note over the bar, and the chord's top answers on the off-beat
      if (s === 0) {
        strings(t, R_CREEP[bar], R16 * 15, 1.4);
        strings(t, R_CREEP[bar] + 12, R16 * 15, 0.8);
      }
      if (s === 8) {
        hornSection(t, [ch[0], ch[2]], R16 * 6, 0.11);
      }
      if (s === 0 && bar === 0) {
        timp(t, 50, 0.9);
      }
      // The last bar winds up: a snare roll that grows and a riser into the top
      if (bar === 3) {
        if (s >= 8) {
          snare(t, 0.25 + (s - 8) * 0.08);
        }
        if (s === 0) {
          riser(t, R16 * 16);
        }
      } else if (s === 12) {
        snare(t, 0.45);
      }
      music.next += R16;
      music.step++;
    }
  }

  // Layered one-shot: oscillator with pitch sweep through an envelope
  function tone(type, f0, f1, dur, vol, delay, out) {
    const now = ac.currentTime + (delay || 0);
    const o = ac.createOscillator();
    const gn = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, now);
    if (f1) {
      o.frequency.exponentialRampToValueAtTime(f1, now + dur);
    }
    gn.gain.setValueAtTime(0.0001, now);
    gn.gain.exponentialRampToValueAtTime(vol, now + 0.004);
    gn.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(gn).connect(out || ac.destination);
    o.start(now);
    o.stop(now + dur + 0.02);
  }
  // Filtered noise burst; filter frequency can sweep (whooshes, scrapes)
  let noiseBuf = null;
  function getNoise() {
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = Math.random() * 2 - 1;
      }
    }
    return noiseBuf;
  }
  function fnoise(type, f0, f1, q, dur, vol, delay) {
    const now = ac.currentTime + (delay || 0);
    getNoise();
    const s = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    const gn = ac.createGain();
    s.buffer = noiseBuf;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, now);
    if (f1) {
      f.frequency.exponentialRampToValueAtTime(f1, now + dur);
    }
    gn.gain.setValueAtTime(0.0001, now);
    gn.gain.exponentialRampToValueAtTime(vol, now + 0.006);
    gn.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    s.connect(f).connect(gn).connect(ac.destination);
    s.start(now, Math.random() * 1.5);
    s.stop(now + dur + 0.02);
  }
  const live = () => ac && soundOn;

  // Goal horn: a deep, distorted foghorn chord, about three seconds long
  let hornAt = -99;
  function horn() {
    hornAt = time;
    if (!live()) {
      return;
    }
    const t = ac.currentTime;
    const dur = 3.0;
    const out = ac.createGain();
    const lp = ac.createBiquadFilter();
    const ws = ac.createWaveShaper();
    const curve = new Float32Array(512);
    for (let i = 0; i < 512; i++) {
      const x = i / 256 - 1;
      curve[i] = Math.tanh(x * 2.6);
    }
    ws.curve = curve;
    lp.type = 'lowpass';
    lp.frequency.value = 950;
    lp.Q.value = 1.1;
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.3, t + 0.14);
    out.gain.setValueAtTime(0.3, t + dur - 0.45);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    ws.connect(lp).connect(out).connect(ac.destination);
    const lfo = ac.createOscillator();
    const lg = ac.createGain();
    lfo.frequency.value = 4.8;
    lg.gain.value = 1.4;
    lfo.connect(lg);
    for (const [f, v, type] of [
      [92.5, 0.32, 'sawtooth'],
      [116.5, 0.26, 'sawtooth'],
      [138.6, 0.24, 'sawtooth'],
      [46.25, 0.4, 'triangle'],
    ]) {
      const o = ac.createOscillator();
      const gn = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f * 0.94, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.18);
      lg.connect(o.frequency);
      gn.gain.value = v;
      o.connect(gn).connect(ws);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }

  // Victory fanfare: brass arpeggio up to a held chord, with timpani
  function fanfare() {
    if (!live()) {
      return;
    }
    const t0 = ac.currentTime + 0.05;
    const mt = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const brass = (m, at, dur, vol) => {
      const t = t0 + at;
      const f = ac.createBiquadFilter();
      const gn = ac.createGain();
      f.type = 'lowpass';
      f.Q.value = 2;
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(2600, t + 0.06);
      f.frequency.exponentialRampToValueAtTime(1400, t + dur);
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.exponentialRampToValueAtTime(vol, t + 0.03);
      gn.gain.setValueAtTime(vol * 0.8, t + dur * 0.7);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      f.connect(gn).connect(ac.destination);
      for (const d of [-7, 7]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mt(m);
        o.detune.value = d;
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    };
    const timp = (at, f0, vol) => {
      tone('sine', f0, f0 * 0.7, 0.6, vol, at + 0.05);
      fnoise('lowpass', 300, 120, 0.7, 0.25, vol * 0.5, at + 0.05);
    };
    const mel = [
      [67, 0, 0.16],
      [72, 0.18, 0.16],
      [76, 0.36, 0.16],
      [79, 0.54, 0.42],
      [76, 0.98, 0.16],
      [79, 1.16, 1.5],
    ];
    for (const [m, at, d] of mel) {
      brass(m, at, d, 0.07);
      brass(m - 12, at, d, 0.04);
    }
    for (const m of [60, 64, 67, 72]) {
      brass(m, 1.16, 1.6, 0.035);
    }
    timp(0, 98, 0.35);
    timp(0.54, 98, 0.3);
    timp(1.16, 65, 0.45);
    timp(1.3, 65, 0.3);
    timp(1.44, 65, 0.3);
  }

  // Crowd: a constant murmur that swells near the nets, plus cheers, oohs and applause
  const crowdSnd = { gain: null, filt: null };
  function crowdBed(level) {
    if (!ac) {
      return;
    }
    if (!crowdSnd.gain) {
      const src = ac.createBufferSource();
      src.buffer = getNoise();
      src.loop = true;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 650;
      bp.Q.value = 0.55;
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      const gn = ac.createGain();
      gn.gain.value = 0;
      // slow wobble so it sounds like many voices rather than a fan
      const lfo = ac.createOscillator();
      const lg = ac.createGain();
      lfo.frequency.value = 0.37;
      lg.gain.value = 120;
      lfo.connect(lg).connect(bp.frequency);
      lfo.start();
      src.connect(bp).connect(lp).connect(gn).connect(ac.destination);
      src.start();
      crowdSnd.gain = gn;
      crowdSnd.filt = bp;
    }
    crowdSnd.gain.gain.setTargetAtTime(soundOn ? level : 0, ac.currentTime, 0.35);
  }
  function cheer(k) {
    if (!live()) {
      return;
    }
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    const bp = ac.createBiquadFilter();
    const gn = ac.createGain();
    src.buffer = getNoise();
    src.loop = true;
    bp.type = 'bandpass';
    bp.frequency.value = 1250;
    bp.Q.value = 0.5;
    const peak = 0.2 * k;
    const len = 2 + 3 * k;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(peak, t + 0.25);
    gn.gain.setValueAtTime(peak, t + len * 0.35);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(bp).connect(gn).connect(ac.destination);
    src.start(t, Math.random());
    src.stop(t + len + 0.1);
    // whoops and yells on top
    for (let n = 0; n < Math.round(3 + 5 * k); n++) {
      const at = Math.random() * len * 0.5;
      const f0 = 260 + Math.random() * 280;
      const o = ac.createOscillator();
      const f = ac.createBiquadFilter();
      const g2 = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t + at);
      o.frequency.exponentialRampToValueAtTime(f0 * (1.2 + Math.random() * 0.3), t + at + 0.5);
      f.type = 'bandpass';
      f.frequency.value = 900 + Math.random() * 500;
      f.Q.value = 3;
      g2.gain.setValueAtTime(0.0001, t + at);
      g2.gain.exponentialRampToValueAtTime(0.014 * k, t + at + 0.08);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.7);
      o.connect(f).connect(g2).connect(ac.destination);
      o.start(t + at);
      o.stop(t + at + 0.75);
    }
  }
  function ooh(k) {
    if (!live()) {
      return;
    }
    const t = ac.currentTime;
    const f = ac.createBiquadFilter();
    const lp = ac.createBiquadFilter();
    const gn = ac.createGain();
    f.type = 'bandpass';
    f.frequency.value = 480;
    f.Q.value = 1.6;
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(0.09 * k, t + 0.18);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    f.connect(lp).connect(gn).connect(ac.destination);
    for (let n = 0; n < 8; n++) {
      const o = ac.createOscillator();
      const f0 = 150 + Math.random() * 90;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.86, t + 1.2);
      o.connect(f);
      o.start(t + Math.random() * 0.08);
      o.stop(t + 1.35);
    }
  }
  function applause(k, len) {
    if (!live()) {
      return;
    }
    len = len || 2.2;
    for (let n = 0; n < Math.round((60 * k * len) / 2.2); n++) {
      const at = Math.random() * len;
      const fade = 1 - at / len;
      fnoise(
        'bandpass',
        1800 + Math.random() * 1800,
        0,
        1.4,
        0.025,
        0.05 * k * fade * (0.4 + Math.random() * 0.6),
        at,
      );
    }
  }

  // Skates: soft, low "chk" on each push and a grainy scrape on stops (no high hiss)
  function strideSfx(vol) {
    if (!live()) {
      return;
    }
    fnoise('bandpass', 1700, 1100, 1.6, 0.06, 0.03 * vol);
    tone('triangle', 200, 120, 0.04, 0.012 * vol);
  }
  function stopSfx(vol) {
    if (!live()) {
      return;
    }
    fnoise('bandpass', 1400, 750, 1.1, 0.24, 0.055 * vol);
    tone('triangle', 160, 90, 0.09, 0.02 * vol);
  }
  const SFX = {
    // Slapshot: stick cracks on the ice, rubber thwack, low boom and the whoosh of the puck
    slap: () => {
      if (!live()) {
        return;
      }
      fnoise('highpass', 2500, 0, 0.7, 0.045, 0.5);
      tone('triangle', 1600, 380, 0.07, 0.25);
      tone('sine', 110, 38, 0.32, 0.45);
      tone('square', 70, 40, 0.12, 0.08);
      fnoise('bandpass', 1400, 300, 1.5, 0.4, 0.09, 0.03);
    },
    // Wrist shot: sharp snap and a shorter whoosh
    wrist: () => {
      if (!live()) {
        return;
      }
      fnoise('highpass', 3500, 0, 0.7, 0.03, 0.3);
      tone('triangle', 1900, 650, 0.05, 0.14);
      tone('sine', 160, 70, 0.12, 0.18);
      fnoise('bandpass', 1800, 500, 1.5, 0.24, 0.06, 0.02);
    },
    pass: () => {
      if (!live()) {
        return;
      }
      fnoise('highpass', 2500, 0, 0.7, 0.025, 0.12);
      tone('triangle', 900, 500, 0.04, 0.06);
    },
    saucer: () => {
      if (!live()) {
        return;
      }
      fnoise('highpass', 2500, 0, 0.7, 0.025, 0.12);
      fnoise('bandpass', 2400, 900, 2, 0.35, 0.04, 0.02);
    },
    // Tip-in: hard wooden click off the blade
    deflect: () => {
      if (!live()) {
        return;
      }
      tone('square', 2300, 1500, 0.025, 0.12);
      fnoise('bandpass', 3000, 0, 2, 0.04, 0.2);
      tone('sine', 220, 90, 0.08, 0.15);
    },
    // Puck off the post: metallic ping
    post: () => {
      if (!live()) {
        return;
      }
      [1260, 1890, 2520, 3480].forEach((f, k) =>
        tone('sine', f, f * 0.995, 0.9 - k * 0.15, 0.09 / (k + 1)),
      );
      fnoise('highpass', 4000, 0, 0.7, 0.03, 0.2);
    },
    // Puck off the boards: hollow thud
    boards: () => {
      if (!live()) {
        return;
      }
      fnoise('lowpass', 500, 200, 0.8, 0.16, 0.25);
      tone('sine', 85, 55, 0.18, 0.25);
    },
    hit: () => {
      if (!live()) {
        return;
      }
      tone('triangle', 90, 38, 0.25, 0.35);
      fnoise('lowpass', 900, 200, 0.7, 0.2, 0.3);
      fnoise('lowpass', 300, 120, 0.7, 0.3, 0.25, 0.04);
    },
    swing: () => {
      if (!live()) {
        return;
      }
      fnoise('bandpass', 1500, 600, 2, 0.12, 0.05);
    },
    poke: () => {
      if (!live()) {
        return;
      }
      tone('square', 1400, 900, 0.03, 0.06);
    },
    lunge: () => {
      if (!live()) {
        return;
      }
      fnoise('bandpass', 3800, 1800, 0.9, 0.2, 0.07);
    },
    save: () => {
      if (!live()) {
        return;
      }
      fnoise('lowpass', 1200, 300, 0.7, 0.08, 0.3);
      tone('sine', 180, 90, 0.1, 0.2);
    },
    deke: () => {
      if (!live()) {
        return;
      }
      fnoise('bandpass', 4200, 2600, 1, 0.07, 0.04);
    },
    goal: () => {
      horn();
      cheer(1);
    },
  };

  // ---------------- HUD ----------------
  const $ = (id) => document.getElementById(id);
  const hud = {
    home: $('sc-home'),
    away: $('sc-away'),
    clock: $('clock'),
    net: $('net'),
    banner: $('banner'),
    toast: $('toast'),
    status: $('status'),
  };
  const cache = {};
  function setText(el, k, val) {
    if (cache[k] !== val) {
      cache[k] = val;
      el.textContent = val;
    }
  }
  let toastT = 0;
  let bannerT = 0;
  const pick = (a) => a[(Math.random() * a.length) | 0];
  function toast(msg) {
    hud.toast.textContent = msg;
    hud.toast.hidden = false;
    toastT = 1.1;
  }
  function banner(html) {
    hud.banner.innerHTML = html;
    hud.banner.hidden = false;
    bannerT = 2.6;
  }
  let lastView = null;
  function pname(i) {
    const n = lastView && lastView.n[i];
    if (n) {
      return n.toUpperCase();
    }
    return TEAMS[i < 2 ? 0 : 1].team.abbr + ' #' + NUMS[i];
  }
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const tName = (t) => TEAMS[t].team.city + ' ' + TEAMS[t].team.name;

  // ---------- Game stats, counted from events ----------
  const blankStats = () => ({
    p: [0, 1, 2, 3].map(() => ({ g: 0, a: 0, sh: 0, hit: 0, st: 0, dk: 0, ps: 0 })),
    sv: [0, 0],
    sog: [0, 0],
  });
  let stats = blankStats();
  let statsAt = -1;
  let statsAuto = 0;
  let overInfo = null;
  function countStats(e) {
    const P = stats.p;
    switch (e.t) {
      case 'wrist':
      case 'slap':
        if (P[e.p]) {
          P[e.p].sh++;
        }
        break;
      case 'pass':
      case 'saucer':
        if (P[e.p]) {
          P[e.p].ps++;
        }
        break;
      case 'hit':
        if (P[e.a]) {
          P[e.a].hit++;
        }
        break;
      case 'steal':
        if (P[e.p]) {
          P[e.p].st++;
        }
        break;
      case 'deke':
      case 'spin':
        if (P[e.p]) {
          P[e.p].dk++;
        }
        break;
      case 'goal':
        if (P[e.scorer]) {
          P[e.scorer].g++;
        }
        if (P[e.assist]) {
          P[e.assist].a++;
        }
        stats.sog[e.team]++;
        break;
      // the goalie in net k plays for the other team; a save is a shot on goal for the shooting team
      case 'save':
        stats.sv[1 - e.goal]++;
        stats.sog[e.goal]++;
        break;
    }
  }

  function handleEvent(e) {
    if (mode === 'attract' && e.t !== 'goal') {
      return;
    }
    if (SFX[e.t] && mode !== 'attract') {
      SFX[e.t]();
    }
    if (mode !== 'attract') {
      countStats(e);
      crowdReact(e);
    }
    const mine = e.p === mySlot || e.a === mySlot || e.b === mySlot;
    switch (e.t) {
      case 'goal': {
        replay = { goalT: time, startAt: time + 1.3, frames: null };
        setTimeout(
          () => shout(pick(['OH BABY!', 'WHAT A GOAL!', 'SCORE!', 'YEAH BABY!', 'TOP SHELF!'])),
          350,
        );
        const how = e.how || '';
        const tag =
          e.deflected || /tip/.test(how)
            ? 'TIP-IN FROM THE SLOT'
            : /dangle/.test(how)
              ? 'DANGLED THE GOALIE'
              : /onetimer/.test(how)
                ? 'ONE-TIMER'
                : /screen/.test(how)
                  ? 'THROUGH THE SCREEN'
                  : e.kind === 'slap'
                    ? 'CANNON SLAPSHOT'
                    : e.kind === 'wrist'
                      ? 'WRIST SHOT'
                      : '';
        banner(
          '<b>GOAL!</b><span>' +
            esc(e.scorer >= 0 ? pname(e.scorer) : 'OWN GOAL') +
            '</span>' +
            (tag ? '<span class="y">' + tag + '</span>' : '') +
            (e.saucer ? '<span class="y">OFF A SAUCER PASS</span>' : '') +
            (e.assist >= 0 ? '<span class="g">ASSIST: ' + esc(pname(e.assist)) + '</span>' : ''),
        );
        break;
      }
      case 'deflect':
        toast(pick(['TIP-IN!', 'DEFLECTED!']));
        break;
      case 'post':
        toast(pick(['POST!', 'IRON!', 'PING!']));
        growl('hah', 0.8);
        break;
      case 'call':
        if (e.k === 'pass') {
          shout(pick(['HEY! PASS!', 'OVER HERE!', 'GIVE IT!']), true);
        } else {
          shout(pick(['SHOOT!', 'PUT IT ON NET!', 'FIRE AWAY!']), true);
        }
        break;
      case 'saucer':
        if (mine) {
          toast(pick(['SAUCER!', 'FLYING SAUCER!']));
        }
        break;
      case 'save':
        if (Math.random() < 0.4) {
          growl('hah', 0.8);
        }
        toast(
          e.how === 1
            ? pick(['GLOVE SAVE!', 'SNAGGED!'])
            : e.how === 2
              ? pick(['BLOCKER!', 'DENIED!'])
              : pick(['PAD SAVE!', 'THE WALL!', 'NOT TODAY!']),
        );
        break;
      case 'hit': {
        toast(
          e.b === mySlot
            ? pick(['GET UP!', 'FLATTENED!', 'OUCH!'])
            : pick(['CRUSHED!', 'INTO THE BOARDS!', 'BONE CRUSHER!', 'TIMBER!']),
        );
        const vp = lastView && lastView.p[e.b];
        if (vp) {
          sparks.push({ x: vp[0], z: vp[1], t: 0.45, seed: Math.random() });
          if (e.big) {
            for (let k = 0; k < 10 + Math.round((e.k ?? 0.6) * 14); k++) {
              decals.push({
                x: vp[0] + (Math.random() - 0.5) * 12,
                z: vp[1] + (Math.random() - 0.5) * 8,
                w: 1 + ((Math.random() * 3) | 0),
                c: Math.random() < 0.5 ? '#a80020' : '#d82800',
              });
            }
            for (let k = 0; k < 3; k++) {
              decals.push({
                x: vp[0] + (Math.random() - 0.5) * 4,
                z: vp[1] + k * 0.9,
                w: 4,
                c: '#a80020',
              });
            }
            const k2 = e.k ?? 0.6;
            const nT =
              (Math.random() < 0.3 + 0.5 * k2 ? 1 : 0) + (Math.random() < 0.25 * k2 ? 1 : 0);
            for (let k = 0; k < nT; k++) {
              decals.push({
                x: vp[0] + (Math.random() - 0.5) * 14,
                z: vp[1] + (Math.random() - 0.5) * 8,
                tooth: true,
              });
            }
            face[e.b].teeth += nT;
            face[e.b].bruise = true;
            decals.push({ x: vp[0], z: vp[1] + 2, w: 6, c: '#a80020', big: true });
            while (decals.length > 400) {
              decals.shift();
            }
          }
        }
        if (e.helmet && vp) {
          // the helmet flies off in the direction of the hit, spinning, and lands on the ice
          flyers.push({
            x: vp[0],
            z: vp[1],
            vx: (e.fx || 0) * 45 + (Math.random() - 0.5) * 30,
            vz: (e.fz || 0) * 45 + (Math.random() - 0.5) * 30,
            h: 26,
            vh: 60 + Math.random() * 30,
            team: e.b < 2 ? 0 : 1,
            spin: Math.random() * 6,
          });
          toast(pick(['HELMET OFF!', 'LID GONE!', 'BUCKET OFF!']));
        }
        shake = 0.15 + 0.3 * (e.k ?? 0.5);
        grunt(e.big ? 1 : 0.6);
        if (e.big) {
          setTimeout(() => growl('ugh', 0.9), 120);
        }
        break;
      }
      case 'deke':
        if (mine) {
          toast(
            e.goalie
              ? pick(['FAKED OUT!', 'WRONG WAY, GOALIE!', 'SOLD HIM!'])
              : e.bots
                ? pick(['DANGLE!', 'SILKY MITTS!', 'ANKLES BROKEN!'])
                : 'DEKE!',
          );
        }
        break;
      case 'evade':
        if (mine) {
          toast('DODGED!');
        }
        break;
      case 'spin':
        toast(pick(['SPIN-O-RAMA!', 'SPIN MOVE!', 'WHAT A SPIN!']));
        break;
      case 'steal':
        if (mine) {
          toast('STOLEN!');
        }
        break;
      case 'over':
        banner(
          '<b>' +
            esc(tName(e.winner).toUpperCase()) +
            ' WIN!</b><span>FINAL: ' +
            TEAMS[0].team.abbr +
            ' ' +
            e.score[0] +
            ' – ' +
            e.score[1] +
            ' ' +
            TEAMS[1].team.abbr +
            '</span>',
        );
        bannerT = 6;
        fanfare();
        setTimeout(() => {
          cheer(1);
          applause(1, 5);
        }, 200);
        setTimeout(() => growl('roar'), 600);
        overInfo = { score: e.score.slice(), winner: e.winner };
        statsAt = time + 6.5;
        break;
    }
  }
  function crowdReact(e) {
    switch (e.t) {
      case 'goal':
        crowdMood.cheer = 5;
        break;
      case 'over':
        crowdMood.cheer = 9;
        break;
      case 'hit':
        if (e.big) {
          ooh(0.6 + 0.6 * (e.k ?? 0.5));
          crowdMood.ooh = 0.8;
          setTimeout(() => cheer(0.25), 300);
        }
        break;
      case 'post':
        ooh(1);
        crowdMood.ooh = 0.9;
        break;
      case 'save':
        applause(e.spd > 170 ? 0.7 : 0.35);
        break;
      case 'deke':
        if (e.goalie) {
          cheer(0.25);
        }
        break;
      case 'spin':
        cheer(0.3);
        break;
    }
  }

  // End of game: after the celebration, show the final score, three stars and stats
  function showStats() {
    statsAt = -1;
    const info = overInfo || { score: lastView ? lastView.sc : [0, 0], winner: 0 };
    $('fs-home').textContent = TEAMS[0].team.abbr;
    $('fs-away').textContent = TEAMS[1].team.abbr;
    $('fs-a').textContent = info.score[0];
    $('fs-b').textContent = info.score[1];
    $('fs-st-home').style.background = `linear-gradient(${TEAMS[0].J} 0 50%, ${TEAMS[0].W} 50%)`;
    $('fs-st-away').style.background = `linear-gradient(${TEAMS[1].J} 0 50%, ${TEAMS[1].W} 50%)`;
    $('fs-winner').textContent = tName(info.winner).toUpperCase() + ' WIN!';
    // Three stars: goals and assists count most, then hits and steals; a busy goalie can earn one too
    const P = stats.p;
    const cands = P.map((q, i) => ({
      name: '#' + NUMS[i] + ' ' + pname(i),
      team: i < 2 ? 0 : 1,
      sc: q.g * 3 + q.a * 2 + q.hit * 0.6 + q.st * 0.4 + q.sh * 0.15 + (i < 2) * 0.01,
      why: [
        q.g && q.g + (q.g > 1 ? ' GOALS' : ' GOAL'),
        q.a && q.a + (q.a > 1 ? ' ASSISTS' : ' ASSIST'),
        !q.g && !q.a && q.hit && q.hit + (q.hit > 1 ? ' HITS' : ' HIT'),
      ]
        .filter(Boolean)
        .join(' · '),
    }));
    for (const t of [0, 1]) {
      cands.push({
        name: 'GOALIE',
        team: t,
        sc: stats.sv[t] * 0.45 - info.score[1 - t] * 0.5,
        why: stats.sv[t] + (stats.sv[t] === 1 ? ' SAVE' : ' SAVES'),
      });
    }
    cands.sort((a, b) => b.sc - a.sc);
    $('stars').innerHTML = cands
      .slice(0, 3)
      .map(
        (c, k) =>
          `<li><span class="s">${'★'.repeat(k + 1)}</span>${esc(c.name)} · ${esc(TEAMS[c.team].team.abbr)}<span class="why">${c.why}</span></li>`,
      )
      .join('');
    // Just three numbers side by side
    const hits = (t) => P[t * 2].hit + P[t * 2 + 1].hit;
    const rows = [
      ['SHOTS', stats.sog[0], stats.sog[1]],
      ['HITS', hits(0), hits(1)],
      ['SAVES', stats.sv[0], stats.sv[1]],
    ];
    $('team-stats').innerHTML = rows
      .map(
        ([k, a, b]) =>
          `<tr><td class="n${a > b ? ' lead' : ''}">${a}</td><td class="k">${k}</td><td class="n${b > a ? ' lead' : ''}">${b}</td></tr>`,
      )
      .join('');
    if (counted()) {
      paused = true;
    }
    // Online: the room's break decides when the next game starts; the button leaves for the menu
    statsAuto = netGame() ? 0 : 30;
    $('btn-stats-ok').textContent = netGame() ? 'BACK TO MENU' : 'CONTINUE';
    $('stats-auto').textContent = '';
    show('stats');
  }
  // Online and hosted games go on with the next game; the others go back to the menu
  const netGame = () => mode === 'online' || mode === 'host';
  function statsDone() {
    if (!netGame()) {
      return leaveStats();
    }
    statsAuto = 0;
    overInfo = null;
    stats = blankStats();
    show('');
  }
  // The break after an online game: count down to the next one, and close the stats when it starts
  function netBreak(v) {
    if (screen !== 'stats' || !netGame()) {
      return;
    }
    if (v.ph === 'over') {
      setText($('stats-auto'), 'ot', v.ot > 0 ? 'NEXT GAME IN ' + Math.ceil(v.ot) : '');
    } else {
      statsDone();
    }
  }
  function leaveStats() {
    statsAuto = 0;
    overInfo = null;
    stats = blankStats();
    intro.step = -1;
    intro.cd.innerHTML = '';
    netBeat = '';
    hold = false;
    foDone = false;
    if (mode === 'tv' && tvBack) {
      applyTeams(tvBack[0], tvBack[1]);
      tvBack = null;
    } // GnuTV does not change the player's own teams
    if (replay) {
      endReplay();
    }
    closeNet();
    mode = 'attract';
    mySlot = -1;
    paused = false;
    state = Sim.createState();
    prevSnap = curSnap = null;
    decals.length = 0;
    marks.length = 0;
    face.forEach((f) => {
      f.teeth = 0;
      f.bruise = false;
    });
    show('menu');
  }

  function updateHud(v, dt) {
    setText(hud.home, 'h', String(v.sc[0]));
    setText(hud.away, 'a', String(v.sc[1]));
    const c = Math.floor(v.c);
    const mm = (c / 60) | 0;
    const ss = c % 60;
    setText(hud.clock, 'c', mm + ':' + String(ss).padStart(2, '0'));
    if (toastT > 0 && (toastT -= dt) <= 0) {
      hud.toast.hidden = true;
    }
    if (bannerT > 0 && (bannerT -= dt) <= 0) {
      hud.banner.hidden = true;
    }
    tickIntro(dt);
    if (statsAt > 0 && time >= statsAt) {
      showStats();
    }
    netBreak(v);
    if (screen === 'stats' && statsAuto > 0) {
      statsAuto -= dt;
      $('stats-auto').textContent =
        (netGame() ? 'NEXT GAME IN ' : 'BACK TO THE MENU IN ') + Math.ceil(statsAuto);
      if (statsAuto <= 0) {
        statsDone();
      }
    }
    // Crowd murmur: louder when the puck is near a net, during goals and at the end of a game
    let crowdLevel = 0;
    if (mode !== 'attract' && !screen) {
      const dz = Math.min(Math.abs(v.pk[1] - Sim.GOALS[0].z), Math.abs(v.pk[1] - Sim.GOALS[1].z));
      crowdLevel =
        0.022 +
        0.04 * Math.max(0, 1 - dz / 70) +
        (v.ph === 'goal' ? 0.03 : 0) +
        (v.ph === 'over' ? 0.05 : 0);
    } else if (screen === 'pause' || screen === 'stats') {
      crowdLevel = 0.012;
    }
    crowdBed(crowdLevel);
    let net = '';
    if (mode === 'online') {
      net =
        (serverName ? serverName.toUpperCase().slice(0, 24) + ' · ' : '') +
        'ROOM ' +
        roomCode +
        ' · PING ' +
        (ping >= 0 ? ping + ' MS' : '–');
    } else if (mode === 'local') {
      net = 'VS BOTS · ESC = MENU';
    } else if (mode === 'host') {
      net =
        'HOSTING · CODE ' +
        host.code +
        ' · ' +
        host.peers.size +
        (host.peers.size === 1 ? ' PLAYER' : ' PLAYERS') +
        ' CONNECTED';
    } else if (mode === 'tv') {
      net = 'GNUTV · BOTS VS BOTS · ESC = MENU';
    }
    setText(hud.net, 'n', net);
    hud.net.hidden = !net;
  }

  // ---------------- Controls ----------------
  // Keyboard: skating only (and Esc). Mouse: moving it moves the stick and aims; the left button is the one
  // button for everything (with the puck: pass / shot / slapshot; without it: dash, or call for a pass). The same on a gamepad (RT) and on a touch screen (A).
  const keys = new Set();
  const latch = new Set();
  const mouse = { x: -1, y: -1, left: false, right: false, inside: false };
  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') {
      if (e.code === 'Enter') {
        e.target.dispatchEvent(new Event('submit-enter'));
      }
      return;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'Escape') {
      toggleMenu();
      return;
    }
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => {
    keys.clear();
    mouse.left = false;
  });
  const toCanvas = (e) => {
    const r = cv.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) * VW) / r.width;
    mouse.y = ((e.clientY - r.top) * VH) / r.height;
  };
  const isMouse = (e) => e.pointerType !== 'touch' && e.pointerType !== 'pen';
  cv.addEventListener('pointermove', (e) => {
    if (!isMouse(e)) {
      return;
    }
    toCanvas(e);
    mouse.inside = true;
  });
  cv.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  cv.addEventListener('pointerdown', (e) => {
    unlockAudio();
    if (!isMouse(e)) {
      if (!document.body.classList.contains('touch')) {
        document.body.classList.add('touch');
        fit();
      }
      return;
    }
    toCanvas(e);
    if (e.button === 0) {
      mouse.left = true;
      latch.add('shoot');
    }
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
    e.preventDefault();
  });
  cv.addEventListener('pointerup', (e) => {
    if (isMouse(e) && e.button === 0) {
      mouse.left = false;
    }
  });

  // ---------------- Touch controls ----------------
  // The same one button as the mouse, on a touch screen held sideways:
  //   left thumb, anywhere on the left half: a thumbstick for skating
  //   right thumb, anywhere on the right half: moves the stick (and aims) the way the finger goes
  //   A: the button. With the puck: a short tap = pass, a little longer = shot, a long hold =
  //      slapshot. Without it: a dash (into a man: a body check), or a call for a pass.
  //   Gestures with the right thumb, with the puck:
  //      a quick flick = a shot (a saucer pass if flicked at a teammate) in the flick's direction
  //      pull back away from the goal, then flick = a slapshot
  //   II: pause
  const touchEl = $('touch');
  const touch = {
    skate: null, // the left thumb: { id, x0, y0, x, y }
    stick: null, // the right thumb: the same, plus recent positions for flicks
    buttonHeld: false, // A is down
    slapLoading: false, // pulled back for a slapshot
    flicked: false, // this flick has already fired
    pressLeft: 0, // seconds left of a timed press made by a flick
    aimLeft: 0, // seconds left of the aim a flick set
    aimX: 0,
    aimZ: 0,
  };
  const BLADE_PER_PX = 0.3; // rink units of blade offset per screen pixel of drag
  const SHOT_PRESS = 0.22; // a flick presses the button this long: a shot, not a pass
  const FLICK_SPEED = 0.9; // screen pixels per millisecond
  const FLICK_LENGTH = 26; // screen pixels within the last 90 ms

  function showThumb(ringId, knobId, thumb) {
    const ring = $(ringId);
    const knob = $(knobId);
    ring.hidden = knob.hidden = !thumb;
    if (!thumb) {
      return;
    }
    ring.style.left = thumb.x0 + 'px';
    ring.style.top = thumb.y0 + 'px';
    let dx = thumb.x - thumb.x0;
    let dy = thumb.y - thumb.y0;
    const d = Math.hypot(dx, dy);
    const maxR = 48;
    if (d > maxR) {
      dx *= maxR / d;
      dy *= maxR / d;
    }
    knob.style.left = thumb.x0 + dx + 'px';
    knob.style.top = thumb.y0 + dy + 'px';
  }
  // On screen, team 0 attacks upwards and team 1 downwards
  const goalDirY = () => (mySlot >= 2 ? 1 : -1);
  const iHavePuck = () => !!(lastView && mySlot >= 0 && lastView.pk[2] === mySlot);
  function aimFor(dx, dy, seconds) {
    const d = Math.hypot(dx, dy) || 1;
    touch.aimX = (dx / d) * 30;
    touch.aimZ = (dy / d) * 30;
    touch.aimLeft = seconds;
  }
  function flickShot(dx, dy) {
    aimFor(dx, dy, SHOT_PRESS + 0.15);
    if (touch.slapLoading) {
      touch.slapLoading = false;
    } // letting go of the loaded slapshot fires it
    else {
      touch.pressLeft = SHOT_PRESS;
    } // a press long enough to be a shot
  }

  touchEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlockAudio();
    const finger = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      recent: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }],
    };
    const button = e.target.closest && e.target.closest('.tbtn');
    if (button && button.id === 't-pause') {
      toggleMenu();
      return;
    }
    if (button && button.id === 't-a') {
      touch.buttonHeld = true;
      touch.buttonId = e.pointerId;
      latch.add('shoot');
      button.classList.add('on');
    } else if (e.clientX < innerWidth / 2) {
      if (touch.skate) {
        return;
      }
      touch.skate = finger;
    } else {
      if (touch.stick) {
        return;
      }
      touch.stick = finger;
      touch.flicked = false;
    }
    try {
      touchEl.setPointerCapture(e.pointerId);
    } catch (_) {}
  });

  touchEl.addEventListener('pointermove', (e) => {
    const finger = [touch.skate, touch.stick].find((f) => f && f.id === e.pointerId);
    if (!finger) {
      return;
    }
    e.preventDefault();
    finger.x = e.clientX;
    finger.y = e.clientY;
    if (finger !== touch.stick) {
      return;
    }

    // Speed over the last 90 ms
    finger.recent.push({ t: e.timeStamp, x: finger.x, y: finger.y });
    while (finger.recent.length > 2 && e.timeStamp - finger.recent[0].t > 90) {
      finger.recent.shift();
    }
    const first = finger.recent[0];
    const ms = Math.max(1, e.timeStamp - first.t);
    const vx = (finger.x - first.x) / ms;
    const vy = (finger.y - first.y) / ms;
    const speed = Math.hypot(vx, vy);
    const towardsGoal = (vy * goalDirY()) / (speed || 1);

    // Pulled back away from the goal with the puck: load a slapshot
    const ox = finger.x - finger.x0;
    const oy = finger.y - finger.y0;
    const pulled = Math.hypot(ox, oy);
    if (iHavePuck() && !touch.slapLoading && pulled > 28 && (oy * goalDirY()) / pulled < -0.5) {
      touch.slapLoading = true;
      touch.flicked = false;
    }
    // A flick: fast and long enough. With the puck it is a shot (or a slapshot when loaded); a
    // flick without the puck is a tap of the button (poke check, call for a pass).
    const isFlick =
      speed > FLICK_SPEED && Math.hypot(finger.x - first.x, finger.y - first.y) > FLICK_LENGTH;
    if (isFlick && !touch.flicked) {
      touch.flicked = true;
      if (iHavePuck()) {
        flickShot(vx, vy);
      } else if (towardsGoal > 0.25) {
        latch.add('shoot');
      }
    } else if (speed < 0.3) {
      touch.flicked = false;
    }
  });

  function touchEnd(e) {
    if (touch.buttonHeld && touch.buttonId === e.pointerId) {
      touch.buttonHeld = false;
      $('t-a').classList.remove('on');
      return;
    }
    if (touch.skate && touch.skate.id === e.pointerId) {
      touch.skate = null;
    }
    if (touch.stick && touch.stick.id === e.pointerId) {
      // Let go with a slapshot loaded and no flick: it goes at the middle of the goal
      if (touch.slapLoading) {
        const me = lastView && lastView.p[mySlot];
        const goal = Sim.GOALS[mySlot >= 2 ? 1 : 0];
        if (me) {
          aimFor(MID - me[0], goal.z - me[1], 0.25);
        }
        touch.slapLoading = false;
      }
      touch.stick = null;
    }
  }
  touchEl.addEventListener('pointerup', touchEnd);
  touchEl.addEventListener('pointercancel', touchEnd);
  touchEl.addEventListener('contextmenu', (e) => e.preventDefault());

  // The touch layer is shown only in play, on touch screens
  function syncTouch(dt) {
    const on =
      document.body.classList.contains('touch') &&
      !screen &&
      mode !== 'attract' &&
      !(replay && replay.frames);
    if (touchEl.hidden === on) {
      touchEl.hidden = !on;
    }
    if (!on) {
      touch.skate = touch.stick = null;
      touch.slapLoading = touch.buttonHeld = false;
      touch.pressLeft = 0;
    }
    touch.aimLeft = Math.max(0, touch.aimLeft - dt);
    touch.pressLeft = Math.max(0, touch.pressLeft - dt);
    showThumb('t-ring', 't-knob', touch.skate);
    showThumb('t-sring', 't-sknob', touch.stick);
    $('t-sknob').classList.toggle('load', touch.slapLoading);
  }
  function touchInput(inp) {
    if (touch.skate) {
      const dx = touch.skate.x - touch.skate.x0;
      const dy = touch.skate.y - touch.skate.y0;
      const d = Math.hypot(dx, dy);
      if (d > 8) {
        const push = Math.min(1, d / 44);
        inp.mx = (dx / d) * push;
        inp.mz = (dy / d) * push;
      }
    }
    if (touch.aimLeft > 0) {
      inp.ax = touch.aimX;
      inp.az = touch.aimZ;
    } else if (touch.stick) {
      const dx = touch.stick.x - touch.stick.x0;
      const dy = touch.stick.y - touch.stick.y0;
      if (Math.hypot(dx, dy) > 6) {
        inp.ax = dx * BLADE_PER_PX;
        inp.az = dy * BLADE_PER_PX;
      }
    }
    if (touch.buttonHeld || touch.slapLoading || touch.pressLeft > 0) {
      inp.shoot = true;
    }
  }
  // (the browser's right-click menu is blocked by a small script at the top of index.html. Firefox
  // still opens it for Shift + right click whatever a page does, so the game has no Shift key.)

  // Mouse position in rink coordinates (inverse projection)
  function mouseWorld() {
    if (mouse.x < 0) {
      return null;
    }
    const z = zTop + (mouse.y - 20) / ZY;
    return { x: camX + (mouse.x - 160) / SC(z), z };
  }
  function readInput() {
    const k = (c) => keys.has(c);
    const inp = {
      mx: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
      mz: (k('KeyS') || k('ArrowDown') ? 1 : 0) - (k('KeyW') || k('ArrowUp') ? 1 : 0),
      ax: 0,
      az: 0,
      shoot: mouse.left,
      deke: false,
    };
    const me = lastView && mySlot >= 0 ? lastView.p[mySlot] : null;
    const mw = mouseWorld();
    if (me && mw && mouse.inside) {
      inp.ax = mw.x - me[0];
      inp.az = mw.z - me[1];
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) {
        continue;
      }
      const lx = gp.axes[0] || 0;
      const lz = gp.axes[1] || 0;
      const rx = gp.axes[2] || 0;
      const rz = gp.axes[3] || 0;
      if (Math.hypot(lx, lz) > 0.25) {
        inp.mx = lx;
        inp.mz = lz;
      }
      if (Math.hypot(rx, rz) > 0.3) {
        inp.ax = rx * 12;
        inp.az = rz * 12;
      }
      const b = (i) => gp.buttons[i] && gp.buttons[i].pressed;
      if (b(14)) {
        inp.mx = -1;
      }
      if (b(15)) {
        inp.mx = 1;
      }
      if (b(12)) {
        inp.mz = -1;
      }
      if (b(13)) {
        inp.mz = 1;
      }
      if (b(7) || b(2) || b(0)) {
        inp.shoot = true;
      } // RT, X or A: the button
      if (b(9) && !padStart) {
        toggleMenu();
      }
      padStart = b(9);
    }
    touchInput(inp);
    return inp;
  }
  let padStart = false;
  function consume(inp) {
    const o = Object.assign({}, inp);
    for (const b of latch) {
      o[b] = true;
    }
    latch.clear();
    return o;
  }

  // ---------------- Game modes ----------------
  let mode = 'attract';
  let mySlot = -1;
  let state = Sim.createState();
  let paused = false;
  // hold: the rink is frozen at a faceoff until the 3-2-1 countdown says PUCK OFF. foDone: this faceoff has had its countdown.
  let hold = false;
  let foDone = false;
  let tvBack = null;
  const counted = () => mode === 'local' || mode === 'tv'; // modes with a countdown at every faceoff and a pause menu
  let ws = null;
  let snaps = [];
  let roomCode = '';
  let ping = -1;
  let lastSend = 0;
  let pingTimer = 0;
  let serverName = '';
  let serverMsg = '';
  function setWinLabel() {
    const el = document.querySelector('#score .l');
    if (el) {
      el.textContent = 'FIRST TO ' + Sim.K.WIN_GOALS;
    }
  }

  function startLocal(name) {
    closeNet();
    Object.assign(Sim.K, DEFAULT_RULES);
    setWinLabel();
    state = Sim.createState();
    prevSnap = curSnap = null;
    decals.length = 0;
    marks.length = 0;
    face.forEach((f) => {
      f.teeth = 0;
      f.bruise = false;
    });
    mySlot = 0;
    state.players[0].bot = false;
    state.players[0].name = name;
    mode = 'local';
    paused = true;
    hold = false;
    foDone = false;
    stats = blankStats();
    statsAt = -1;
    overInfo = null;
    startIntro();
  }

  // GnuTV: two random teams, all four skaters are bots, and the viewer just watches
  function startTV() {
    closeNet();
    Object.assign(Sim.K, DEFAULT_RULES);
    setWinLabel();
    tvBack = teamSel.slice();
    const a = (Math.random() * TEAM_DB.length) | 0;
    let b = a;
    while (b === a) {
      b = (Math.random() * TEAM_DB.length) | 0;
    }
    applyTeams(a, b);
    state = Sim.createState();
    prevSnap = curSnap = null;
    decals.length = 0;
    marks.length = 0;
    face.forEach((f) => {
      f.teeth = 0;
      f.bruise = false;
    });
    mySlot = -1;
    mode = 'tv';
    paused = true;
    hold = false;
    foDone = false;
    stats = blankStats();
    statsAt = -1;
    overInfo = null;
    startIntro();
  }

  // Intro: matchup and controls until the player is ready (a click, Enter or gamepad Start), then 3-2-1 PUCK OFF!
  // GnuTV has no controls to read, so it goes on by itself after 9 s.
  var intro = { t: 0, step: -1, el: $('intro'), cd: $('countdown') };
  function startIntro() {
    for (const [k, t] of [
      ['home', 0],
      ['away', 1],
    ]) {
      $('iv-city-' + k).textContent = TEAMS[t].team.city.toUpperCase();
      $('iv-nick-' + k).textContent = TEAMS[t].team.name.toUpperCase();
      $('iv-st-' + k).style.background = `linear-gradient(${TEAMS[t].J} 0 50%, ${TEAMS[t].W} 50%)`;
    }
    intro.el.querySelector('.ctrlwin').style.display = mode === 'tv' ? 'none' : ''; // nothing to control in GnuTV
    intro.el.querySelector('.introskip').textContent =
      mode === 'tv'
        ? 'CLICK OR PRESS ENTER TO START'
        : 'READY? CLICK, PRESS ENTER OR GAMEPAD START';
    intro.t = 0;
    intro.step = -1;
    intro.cd.innerHTML = '';
    show('intro');
  }
  // 3-2-1 runs over the frozen rink; on PUCK OFF! the game is live at once
  function skipIntro() {
    if (screen === 'intro' && intro.step < 0) {
      intro.step = 0;
      intro.t = 0;
      hideMenu();
      countBeat();
    }
  }
  function countBeat() {
    const go = intro.step >= 3;
    intro.cd.className = 'countdown' + (go ? ' go' : '');
    intro.cd.innerHTML = '<span>' + (go ? 'PUCK OFF!' : 3 - intro.step) + '</span>';
    if (live()) {
      if (go) {
        tone('square', 1320, 0, 0.5, 0.07);
        tone('square', 660, 0, 0.5, 0.05);
        cheer(0.5);
      } else {
        tone('square', 660, 0, 0.16, 0.07);
      }
    }
    if (go) {
      paused = false;
      hold = false;
      if (state.phase === 'faceoff') {
        state.phase = 'play';
        state.phaseT = 0;
      }
    }
    menuMusic();
  }
  function tickIntro(dt) {
    if (screen === 'intro') {
      intro.t += dt;
      if (mode === 'tv' && intro.t > 9) {
        skipIntro();
      }
      return;
    }
    if (intro.step < 0) {
      return;
    }
    intro.t += dt;
    if (intro.t >= 0.8) {
      intro.t = 0;
      intro.step++;
      if (intro.step > 3) {
        intro.cd.innerHTML = '';
        intro.step = -1;
        return;
      }
      countBeat();
    }
  }
  // Online and hosted games: the room holds the faceoff and says how long is left (v.ft); show the same 3-2-1
  let netBeat = '';
  let netBeatT = 0;
  function netCountdown(v) {
    let b = '';
    if (v.ph === 'faceoff' && v.ft > 0 && v.ft <= 2.45) {
      b = String(Math.min(3, Math.ceil(v.ft / 0.8)));
    } else if (netBeat === 'GO') {
      b = time - netBeatT < 0.8 ? 'GO' : '';
    } // PUCK OFF! stays for a beat
    else if (netBeat === '1' && v.ph === 'play') {
      b = 'GO';
    }
    if (b === netBeat) {
      return;
    }
    netBeat = b;
    netBeatT = time;
    if (!b) {
      intro.cd.innerHTML = '';
      return;
    }
    const go = b === 'GO';
    intro.cd.className = 'countdown' + (go ? ' go' : '');
    intro.cd.innerHTML = '<span>' + (go ? 'PUCK OFF!' : b) + '</span>';
    if (live()) {
      if (go) {
        tone('square', 1320, 0, 0.5, 0.07);
        tone('square', 660, 0, 0.5, 0.05);
        cheer(0.5);
      } else {
        tone('square', 660, 0, 0.16, 0.07);
      }
    }
  }
  intro.el.addEventListener('pointerdown', (e) => {
    if (e.button === 0) {
      skipIntro();
    }
  });
  addEventListener('keydown', (e) => {
    if (screen === 'intro' && e.code === 'Enter') {
      e.preventDefault();
      skipIntro();
    }
  });

  function closeNet() {
    if (ws) {
      ws.onclose = null;
      ws.close();
      ws = null;
    }
    snaps = [];
    ping = -1;
    stopHost();
    if (netBeat) {
      netBeat = '';
      intro.cd.innerHTML = '';
    }
  }

  // base: the server's ws:// or wss:// address; by default the server this page came from
  function startOnline(name, code, base, pw) {
    closeNet();
    roomCode = code;
    hud.status.textContent = 'Connecting to room ' + code + '…';
    const here = !base;
    base = base || (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
    pw = pw ?? $('pw').value;
    try {
      ws = new WebSocket(
        base +
          '/ws?v=' +
          Sim.PROTOCOL +
          '&room=' +
          encodeURIComponent(code) +
          '&name=' +
          encodeURIComponent(name) +
          (pw ? '&pw=' + encodeURIComponent(pw) : ''),
      );
    } catch (e) {
      netFail(here);
      return;
    }
    attachNet(here, code);
  }
  // The same messages arrive over a server's WebSocket or a host's WebRTC channel (ws is either)
  function attachNet(here, code) {
    let opened = false;
    ws.onopen = () => {
      opened = true;
    };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'welcome') {
        mySlot = m.slot;
        mode = 'online';
        paused = false;
        hideMenu();
        Sim.applyRules(m.rules || {});
        setWinLabel();
        serverName = m.server || '';
        if (m.motd) {
          banner('<b>' + esc(serverName || 'SERVER') + '</b><span>' + esc(m.motd) + '</span>');
        }
        if (here) {
          window.history.replaceState(null, '', '?room=' + encodeURIComponent(code));
        }
        stats = blankStats();
        statsAt = -1;
        overInfo = null;
        toast(m.slot >= 0 ? 'YOU PLAY FOR ' + TEAMS[m.slot < 2 ? 0 : 1].team.abbr : 'SPECTATING');
      } else if (m.t === 's') {
        snaps.push({ at: performance.now(), s: m.s });
        if (snaps.length > 40) {
          snaps.shift();
        }
        if (m.e) {
          for (const e of m.e) {
            handleEvent(e);
          }
        }
      } else if (m.t === 'slot') {
        // A player left and this spectator takes their place
        mySlot = m.slot;
        toast('YOU PLAY FOR ' + TEAMS[m.slot < 2 ? 0 : 1].team.abbr);
      } else if (m.t === 'pong') {
        ping = Math.round(performance.now() - m.ts);
      } else if (m.t === 'say') {
        banner('<b>SERVER</b><span>' + esc(m.text) + '</span>');
      } else if (m.t === 'error' || m.t === 'kicked') {
        serverMsg = m.text || '';
      }
    };
    ws.onerror = () => {
      if (!opened) {
        netFail(here);
      }
    };
    ws.onclose = () => {
      const why = serverMsg;
      serverMsg = '';
      if (why) {
        closeNet();
        mode = 'attract';
        mySlot = -1;
        Object.assign(Sim.K, DEFAULT_RULES);
        setWinLabel();
        showMenu(why);
        return;
      }
      if (opened) {
        mode = 'attract';
        mySlot = -1;
        Object.assign(Sim.K, DEFAULT_RULES);
        setWinLabel();
        showMenu('Lost connection to the server.');
      } else {
        netFail(here);
      }
    };
  }
  function netFail(here) {
    closeNet();
    mode = 'attract';
    mySlot = -1;
    showMenu(
      here
        ? 'Online play needs the game server. Start it with npm start and open http://localhost:3000 (see the README). Playing against bots works without a server.'
        : 'Could not connect to the server. It may be down or full; try another one.',
    );
  }

  // ---------------- Hosted games (HOST): the game runs in the host's browser ----------------
  // The host's browser runs a room (room.js, the same code as the server) and players connect to
  // it directly over WebRTC. The server list's Worker only passes the connection setup messages.
  const SERVER_LIST = 'https://gnuhl-servers.jp-hakoluoto.workers.dev'; // master/ in the source
  const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];
  const SIGNAL = SERVER_LIST.replace(/^http/, 'ws');
  const host = {
    room: null,
    me: null,
    sig: null,
    peers: new Map(),
    code: '',
    name: '',
    pw: '',
    infoAt: 0,
  };

  function startHost(name, gameName, pw) {
    closeNet();
    Object.assign(Sim.K, DEFAULT_RULES);
    setWinLabel();
    hud.status.textContent = 'Opening your game…';
    host.room = Room.create('HOST');
    host.name = gameName;
    host.pw = pw;
    host.code = '';
    host.me = { name, slot: -1, send() {}, isOpen: () => true };
    Room.join(host.room, host.me, 8);
    let sig;
    try {
      sig = host.sig = new WebSocket(
        SIGNAL +
          '/host?' +
          new URLSearchParams({
            name: gameName,
            version: Sim.VERSION,
            protocol: Sim.PROTOCOL,
            pw: pw ? '1' : '0',
          }),
      );
    } catch (e) {
      stopHost();
      showMenu('Could not reach the server list, so the game cannot be opened.');
      return;
    }
    sig.onmessage = (ev) => {
      let m;
      try {
        m = JSON.parse(ev.data);
      } catch (e) {
        return;
      }
      if (m.t === 'hosted') {
        // Listed: start playing at once, bots fill the other places until players join
        host.code = m.code;
        host.infoAt = 0;
        state = host.room.state;
        mySlot = host.me.slot;
        mode = 'host';
        paused = false;
        prevSnap = curSnap = null;
        acc = 0;
        hostLast = performance.now();
        hostTicker.start();
        decals.length = 0;
        marks.length = 0;
        face.forEach((f) => {
          f.teeth = 0;
          f.bruise = false;
        });
        stats = blankStats();
        statsAt = -1;
        overInfo = null;
        serverName = gameName;
        hideMenu();
        banner(
          '<b>YOU ARE HOSTING</b><span>' +
            esc(gameName) +
            '</span><span class="y">CODE ' +
            esc(m.code) +
            '</span><span class="g">KEEP THIS TAB OPEN</span>',
        );
      } else if (m.t === 'peer') {
        addPeer(m.peer);
      } else if (m.t === 'signal') {
        const pr = host.peers.get(m.peer);
        if (pr) {
          pr.q = pr.q.then(() => peerSignal(pr, m.data)).catch(() => {});
        }
      } else if (m.t === 'peer-left') {
        const pr = host.peers.get(m.peer);
        if (pr && !pr.client) {
          dropPeer(pr);
        }
      }
    };
    sig.onclose = () => {
      if (host.sig !== sig) {
        return;
      }
      host.sig = null;
      if (mode === 'host') {
        banner('<b>SERVER LIST LOST</b><span>THE GAME GOES ON, BUT NEW PLAYERS CANNOT JOIN</span>');
      } else {
        stopHost();
        showMenu('Could not reach the server list, so the game cannot be opened.');
      }
    };
  }
  function stopHost() {
    if (!host.room) {
      return;
    }
    hostTicker.stop();
    if (host.sig) {
      host.sig.onclose = null;
      try {
        host.sig.close();
      } catch (e) {}
      host.sig = null;
    }
    for (const pr of [...host.peers.values()]) {
      try {
        pr.ch.close();
        pr.pc.close();
      } catch (e) {}
    }
    host.peers.clear();
    host.room = null;
    host.me = null;
  }
  const sigSend = (m) => {
    if (host.sig && host.sig.readyState === 1) {
      host.sig.send(JSON.stringify(m));
    }
  };
  // A player asks to join: open a connection with a data channel and send them an offer
  function addPeer(id) {
    if (!host.room) {
      return;
    }
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const ch = pc.createDataChannel('game');
    const pr = { id, pc, ch, client: null, q: Promise.resolve(), msgs: 0, window: 0, held: [] };
    host.peers.set(id, pr);
    // Candidates wait until the offer has gone, so the other side never gets them first
    const ice = (c) => sigSend({ t: 'signal', peer: id, data: { ice: c } });
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        pr.held ? pr.held.push(e.candidate) : ice(e.candidate);
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        dropPeer(pr);
      }
    };
    ch.onmessage = (e) => peerMessage(pr, e.data);
    ch.onclose = () => dropPeer(pr);
    pr.q = pr.q
      .then(() => pc.createOffer())
      .then((o) => pc.setLocalDescription(o))
      .then(() => {
        sigSend({ t: 'signal', peer: id, data: { sdp: pc.localDescription } });
        pr.held.forEach(ice);
        pr.held = null;
      })
      .catch(() => dropPeer(pr));
    setTimeout(() => {
      if (!pr.client) {
        dropPeer(pr);
      }
    }, 20000); // never got through
  }
  async function peerSignal(pr, d) {
    if (d && d.sdp) {
      await pr.pc.setRemoteDescription(d.sdp);
    } else if (d && d.ice) {
      await pr.pc.addIceCandidate(d.ice);
    }
  }
  function peerMessage(pr, text) {
    if (typeof text !== 'string' || text.length > 2048 || !host.room) {
      return;
    }
    const now = performance.now();
    if (now - pr.window >= 1000) {
      pr.window = now;
      pr.msgs = 0;
    }
    if (++pr.msgs > 120) {
      return;
    } // a normal player sends ~60 inputs a second
    let m;
    try {
      m = JSON.parse(text);
    } catch (e) {
      return;
    }
    const out = (o) => {
      if (pr.ch.readyState === 'open') {
        pr.ch.send(JSON.stringify(o));
      }
    };
    if (!pr.client) {
      // The first message says who they are
      if (m.t !== 'hello') {
        return;
      }
      const refuse = (why) => {
        out({ t: 'error', text: why });
        setTimeout(() => dropPeer(pr), 300);
      };
      if (m.v !== Sim.PROTOCOL) {
        return refuse('This game runs a different version of GnuHL. Reload the page.');
      }
      if (host.pw && m.pw !== host.pw) {
        return refuse('Wrong or missing password.');
      }
      const client = {
        name: Room.cleanName(m.name, host.room.clients.size + 1),
        slot: -1,
        send: (t) => {
          if (pr.ch.readyState === 'open') {
            pr.ch.send(t);
          }
        },
        isOpen: () => pr.ch.readyState === 'open',
      };
      const slot = Room.join(host.room, client, 8);
      if (slot === null) {
        return refuse('This game is full.');
      }
      pr.client = client;
      host.infoAt = 0;
      out({
        t: 'welcome',
        slot,
        room: host.code,
        server: host.name,
        motd: '',
        rules: {},
        protocol: Sim.PROTOCOL,
      });
      toast(client.name.toUpperCase() + (slot >= 0 ? ' JOINED' : ' IS WATCHING'));
      return;
    }
    if (m.t === 'in') {
      Room.input(host.room, pr.client, m.i);
    } else if (m.t === 'ping' && Number.isFinite(m.ts)) {
      out({ t: 'pong', ts: m.ts });
    }
  }
  function dropPeer(pr) {
    if (host.peers.get(pr.id) !== pr) {
      return;
    }
    host.peers.delete(pr.id);
    try {
      pr.ch.close();
      pr.pc.close();
    } catch (e) {}
    if (pr.client && host.room) {
      const moved = Room.leave(host.room, pr.client);
      if (mode === 'host') {
        toast(
          pr.client.name.toUpperCase() +
            ' LEFT' +
            (moved ? ' · ' + moved.name.toUpperCase() + ' PLAYS' : ''),
        );
      }
      host.infoAt = 0;
    }
  }
  // The host's own frame: its input goes straight into the room, which steps and sends snapshots
  // The hosted game runs on the clock, not on the screen: a browser stops drawing a tab in the
  // background, but the game must go on for the others. A worker's timer keeps ticking there.
  let hostLast = 0;
  let hostInp = {};
  const hostTicker = (() => {
    try {
      const src =
        'let t=null;onmessage=e=>{clearInterval(t);t=e.data?setInterval(()=>postMessage(0),e.data):null}';
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = () => hostAdvance();
      return { start: () => w.postMessage(8), stop: () => w.postMessage(0) };
    } catch (e) {
      let t = null; // No workers here (a page opened from a file): a plain timer, slower in the background
      return {
        start: () => {
          clearInterval(t);
          t = setInterval(hostAdvance, 8);
        },
        stop: () => {
          clearInterval(t);
          t = null;
        },
      };
    }
  })();
  function hostAdvance() {
    if (mode !== 'host' || !host.room) {
      return;
    }
    const now = performance.now();
    acc += Math.min(0.25, (now - hostLast) / 1000);
    hostLast = now;
    // In the background the host's own player stands still: no keys reach a hidden tab
    const inp = document.hidden ? {} : hostInp;
    while (acc >= 1 / 60) {
      Room.input(host.room, host.me, consume(inp));
      prevSnap = curSnap || Sim.snapshot(state);
      const events = Room.step(host.room, 1 / 60);
      curSnap = Sim.snapshot(state);
      for (const e of events) {
        handleEvent(e);
      }
      acc -= 1 / 60;
    }
    if (host.sig && now >= host.infoAt) {
      // The player count for the list, every 30 s and soon after someone joins or leaves
      host.infoAt = now + 30000;
      let players = 0;
      let spectators = 0;
      for (const c of host.room.clients) {
        c.slot >= 0 ? players++ : spectators++;
      }
      sigSend({ t: 'info', players, spectators });
    }
  }
  function hostFrame(inp) {
    hostInp = inp;
    hostAdvance();
    if (!curSnap) {
      curSnap = Sim.snapshot(state);
    }
    return prevSnap ? lerpSnap(prevSnap, curSnap, Math.min(1, acc * 60)) : curSnap;
  }

  // Joining a hosted game: set up WebRTC through the Worker, then talk over the data channel with
  // the same messages as a server. The returned object looks like a WebSocket to attachNet.
  function joinHosted(game, name, pw) {
    closeNet();
    roomCode = game.id;
    hud.status.textContent = 'Connecting to ' + game.name + '…';
    const sock = { readyState: 0, onopen: null, onmessage: null, onerror: null, onclose: null };
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const sig = new WebSocket(SIGNAL + '/join/' + encodeURIComponent(game.id));
    let ch = null;
    let done = false;
    let q = Promise.resolve();
    let held = [];
    let told = false;
    const finish = (why) => {
      if (done) {
        return;
      }
      done = true;
      try {
        sig.close();
      } catch (e) {}
      try {
        pc.close();
      } catch (e) {}
      sock.readyState = 3;
      // The host's own reason (wrong password, full) stays; otherwise say what happened here
      if (why && !told && sock.onmessage) {
        sock.onmessage({ data: JSON.stringify({ t: 'error', text: why }) });
      }
      if (sock.onclose) {
        sock.onclose();
      }
    };
    sock.send = (t) => {
      if (ch && ch.readyState === 'open') {
        ch.send(t);
      }
    };
    sock.close = () => finish('');
    // Candidates wait until the answer has gone, so the host never gets them first
    const ice = (c) => {
      if (sig.readyState === 1) {
        sig.send(JSON.stringify({ t: 'signal', data: { ice: c } }));
      }
    };
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        held ? held.push(e.candidate) : ice(e.candidate);
      }
    };
    pc.ondatachannel = (e) => {
      ch = e.channel;
      ch.onopen = () => {
        sock.readyState = 1;
        ch.send(JSON.stringify({ t: 'hello', v: Sim.PROTOCOL, name, pw }));
        if (sock.onopen) {
          sock.onopen();
        }
        try {
          sig.close();
        } catch (err) {} // the setup is done; the game runs over the channel
      };
      ch.onmessage = (ev) => {
        if (/^\{"t":"error"/.test(ev.data)) {
          told = true;
        }
        if (sock.onmessage) {
          sock.onmessage(ev);
        }
      };
      ch.onclose = () => finish('The host closed the game.');
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        finish(
          sock.readyState === 1
            ? 'Lost the connection to the host.'
            : 'Could not connect to the host. Their network or yours blocks direct connections.',
        );
      }
    };
    sig.onmessage = (ev) => {
      let m;
      try {
        m = JSON.parse(ev.data);
      } catch (e) {
        return;
      }
      if (m.t === 'error') {
        finish(m.text || 'This game is not running any more.');
      } else if (m.t === 'signal') {
        q = q
          .then(async () => {
            const d = m.data || {};
            if (d.sdp) {
              await pc.setRemoteDescription(d.sdp);
              await pc.setLocalDescription(await pc.createAnswer());
              sig.send(JSON.stringify({ t: 'signal', data: { sdp: pc.localDescription } }));
              held.forEach(ice);
              held = null;
            } else if (d.ice) {
              await pc.addIceCandidate(d.ice);
            }
          })
          .catch(() => {});
      }
    };
    sig.onclose = () => {
      if (sock.readyState !== 1) {
        finish('This game is not running any more.');
      }
    };
    setTimeout(() => {
      if (sock.readyState !== 1) {
        finish('Could not connect to the host in time. Try again, or pick another game.');
      }
    }, 15000);
    ws = sock;
    attachNet(false, game.id);
  }

  // ---------------- Server list ----------------
  // Game servers announce themselves to the list (master/ in the source); the server this page
  // came from is shown first when the page was served by a GnuHL server.
  let srvs = [];
  let srvPick = -1;
  let srvGen = 0;
  const srvMsg = (t) => {
    $('srv-msg').textContent = t;
  };
  async function probe(url) {
    // Ask a server for its /status; the second request's time is the ping (the first sets up the connection)
    let st = null;
    let ms = -1;
    for (let k = 0; k < 2; k++) {
      const t0 = performance.now();
      try {
        const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
        if (!r.ok) {
          return null;
        }
        st = await r.json();
        ms = Math.round(performance.now() - t0);
      } catch (e) {
        return st ? { st, ms } : null;
      }
    }
    return { st, ms };
  }
  const statusUrl = (wsUrl) => wsUrl.replace(/^ws/, 'http') + '/status';
  async function refreshServers() {
    const gen = ++srvGen;
    srvs = [];
    srvPick = -1;
    drawServers();
    srvFields();
    srvMsg('LOOKING FOR GAMES…');
    const add = (s) => {
      if (gen === srvGen && !srvs.some((o) => o.url === s.url)) {
        srvs.push(s);
        drawServers();
      }
    };
    const here = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
    const jobs = [];
    if (location.protocol.startsWith('http')) {
      jobs.push(
        probe(location.origin + '/status').then((p) => {
          if (p && p.st && p.st.name) {
            add({ ...p.st, url: here, here: true, ping: p.ms });
          }
        }),
      );
    }
    let listOk = true;
    jobs.push(
      fetch(SERVER_LIST + '/servers', { cache: 'no-store', signal: AbortSignal.timeout(6000) })
        .then((r) => r.json())
        .then((d) => {
          // Games hosted in a player's browser first: they are the usual way to play with friends
          for (const g of d.games || []) {
            add({ ...g, url: 'game:' + g.id, game: true });
          }
          for (const s of d.servers || []) {
            if (location.protocol === 'https:' && !s.url.startsWith('wss:')) {
              continue;
            } // an HTTPS page can only reach wss://
            if (s.url === here) {
              continue;
            }
            const row = { ...s, ping: -1 };
            add(row);
            probe(statusUrl(s.url)).then((p) => {
              if (gen !== srvGen) {
                return;
              }
              row.ping = p ? p.ms : -2;
              if (p && p.st) {
                Object.assign(row, { players: p.st.players, passworded: !!p.st.passworded });
              }
              drawServers();
            });
          }
        })
        .catch(() => {
          listOk = false;
        }),
    );
    await Promise.all(jobs);
    if (gen !== srvGen) {
      return;
    }
    srvMsg(
      srvs.length
        ? ''
        : listOk
          ? 'NO GAMES RIGHT NOW. PRESS HOST TO START ONE FOR YOUR FRIENDS.'
          : 'COULD NOT REACH THE SERVER LIST. CHECK YOUR CONNECTION AND TRY AGAIN.',
    );
    if (srvPick < 0 && srvs.length) {
      pickServer(0, false);
    }
  }
  function drawServers() {
    $('srv-list').innerHTML = srvs
      .map((s, i) => {
        const other = s.protocol !== Sim.PROTOCOL;
        const ping = s.game
          ? 'CODE ' + s.id
          : s.ping >= 0
            ? s.ping + ' MS'
            : s.ping === -2
              ? 'NO ANSWER'
              : '…';
        const meta = other
          ? 'OTHER VERSION'
          : (s.players | 0) +
            (s.game ? '/4' : '') +
            ' PLAYING · ' +
            ping +
            (s.passworded ? ' · PASSWORD' : '');
        return (
          `<button class="opt srv${i === srvPick ? ' picked' : ''}" data-i="${i}"${other ? ' aria-disabled="true"' : ''}><span>${esc(s.here ? s.name + ' (THIS SITE)' : s.name)}` +
          (s.motd ? `<span class="motd">${esc(s.motd)}</span>` : '') +
          `</span><span class="meta">${meta}</span></button>`
        );
      })
      .join('');
  }
  function pickServer(i, join) {
    const s = srvs[i];
    if (!s || s.protocol !== Sim.PROTOCOL) {
      return;
    }
    if (join && i === srvPick) {
      joinServer();
      return;
    }
    srvPick = i;
    drawServers();
    srvFields();
  }
  // Room only for a server (a hosted game is one room); password only when the pick needs one
  function srvFields() {
    const s = srvs[srvPick];
    $('mp-room-row').hidden = !s || !!s.game;
    $('mp-pw-row').hidden = !s || !s.passworded;
  }
  function joinServer() {
    const s = srvs[srvPick];
    if (!s) {
      srvMsg('PICK A GAME FROM THE LIST FIRST.');
      return;
    }
    const room =
      $('mp-room')
        .value.trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8) || 'PUBLIC';
    nameIn.value = $('mp-name').value;
    unlockAudio();
    if (s.game) {
      joinHosted(s, cleanName(), s.passworded ? $('mp-pw').value : '');
    } else {
      startOnline(cleanName(), room, s.here ? null : s.url, s.passworded ? $('mp-pw').value : '');
    }
  }
  // HOST: this browser runs the game; the password is optional
  function hostGame() {
    if (typeof RTCPeerConnection === 'undefined') {
      srvMsg('THIS BROWSER CANNOT HOST GAMES.');
      return;
    }
    nameIn.value = $('mp-name').value;
    unlockAudio();
    const name = cleanName();
    startHost(name, name.toUpperCase() + "'S GAME", $('mp-hpw').value);
  }
  $('srv-list').addEventListener('click', (e) => {
    const b = e.target.closest('.srv');
    if (b) {
      pickServer(+b.dataset.i, true);
    }
  });
  $('btn-srv-back').addEventListener('click', () => show('menu'));
  $('btn-srv-refresh').addEventListener('click', () => refreshServers());
  $('btn-srv-join').addEventListener('click', () => joinServer());
  $('btn-srv-host').addEventListener('click', () => hostGame());

  // Blend two snapshots (positions, stick, puck, goalies); used for online smoothing and for
  // rendering between fixed 60 Hz simulation steps on any refresh rate.
  function lerpSnap(A, B, k) {
    const L = (x, y) => x + (y - x) * k;
    const jump = Math.hypot(A.pk[0] - B.pk[0], A.pk[1] - B.pk[1]) > 40;
    if (jump) {
      return B;
    }
    return Object.assign({}, B, {
      pk: [L(A.pk[0], B.pk[0]), L(A.pk[1], B.pk[1]), B.pk[2], L(A.pk[3] || 0, B.pk[3] || 0)],
      p: B.p.map((q, i) => {
        const o = A.p[i];
        const r = q.slice();
        if (Math.hypot(o[0] - q[0], o[1] - q[1]) > 30) {
          return r;
        }
        r[0] = L(o[0], q[0]);
        r[1] = L(o[1], q[1]);
        r[2] = L(o[2], q[2]);
        r[3] = L(o[3], q[3]);
        if (o[11] != null) {
          r[11] = L(o[11], q[11]);
          r[12] = L(o[12], q[12]);
        }
        return r;
      }),
      g: B.g.map((q, i) => [L(A.g[i][0], q[0]), L(A.g[i][1], q[1]), q[2] || 0]),
    });
  }
  function interp() {
    if (!snaps.length) {
      return null;
    }
    const rt = performance.now() - 100;
    let a = snaps[0];
    let b = null;
    for (let i = 0; i < snaps.length - 1; i++) {
      if (snaps[i].at <= rt && snaps[i + 1].at >= rt) {
        a = snaps[i];
        b = snaps[i + 1];
        break;
      }
    }
    if (!b) {
      return snaps[snaps.length - 1].s;
    }
    return lerpSnap(a.s, b.s, (rt - a.at) / Math.max(1, b.at - a.at));
  }

  // ---------------- Menus ----------------
  // Screens: title (#menu), team select (#teams), pause (#pause), controls/about window (#dialog)
  const SCREENS = ['menu', 'teams', 'pause', 'dialog', 'stats', 'intro', 'servers'];
  let screen = 'menu';
  let dialogBack = 'menu';
  const overlayOpen = () => screen !== '';
  function show(name, msg) {
    screen = name || '';
    for (const s of SCREENS) {
      $(s).hidden = s !== name;
    }
    document.body.classList.toggle('playing', !name);
    document.body.classList.toggle('on-stats', name === 'stats');
    if (name === 'menu') {
      hud.status.textContent = msg || '';
      focusFirst('opts-title');
    }
    if (name === 'pause') {
      focusFirst('opts-pause');
    }
    if (name === 'teams') {
      drawTeamCards();
      $('btn-start').focus({ preventScroll: true });
    }
    if (name === 'dialog') {
      $('btn-close').focus({ preventScroll: true });
    }
    if (name === 'servers') {
      $('mp-name').value = nameIn.value;
      $('btn-srv-join').focus({ preventScroll: true });
      refreshServers();
    }
    if (name === 'stats') {
      focusFirst('opts-stats');
    }
    if (typeof menuMusic === 'function' && ac) {
      menuMusic();
    }
  }
  function focusFirst(id) {
    const b = $(id).querySelector('.opt:not([aria-disabled="true"])');
    if (b) {
      b.focus({ preventScroll: true });
      markSel(b);
    }
  }
  function markSel(el) {
    document.querySelectorAll('.opt.sel').forEach((o) => o.classList.remove('sel'));
    if (el) {
      el.classList.add('sel');
    }
  }
  document.addEventListener('focusin', (e) => {
    if (e.target.classList && e.target.classList.contains('opt')) {
      markSel(e.target);
    }
  });
  document.addEventListener('mousemove', (e) => {
    const o = e.target.closest && e.target.closest('.opt');
    if (o && o !== document.activeElement && !o.matches('[aria-disabled="true"]')) {
      o.focus({ preventScroll: true });
    }
  });

  // Old call sites
  function showMenu(msg) {
    if (counted() && !msg) {
      paused = true;
      show('pause');
    } else {
      show('menu', msg);
    }
  }
  function hideMenu() {
    show('');
  }
  function toggleMenu() {
    if (screen === 'dialog') {
      show(dialogBack);
      return;
    }
    if (screen === 'teams' || screen === 'servers') {
      show('menu');
      return;
    }
    if (screen === 'stats') {
      leaveStats();
      return;
    }
    if (screen === 'intro') {
      skipIntro();
      return;
    }
    if (intro && intro.step >= 0 && intro.step < 3) {
      return;
    } // no pausing in the middle of the countdown
    if (mode === 'attract') {
      return;
    }
    if (screen === 'pause') {
      show('');
      paused = false;
    } else if (!screen) {
      paused = counted();
      show('pause');
    }
  }

  const nameIn = $('name');
  const roomIn = $('room');
  nameIn.value = Room.animalName();
  const params = new URLSearchParams(location.search);
  if (params.get('room')) {
    roomIn.value = params.get('room').toUpperCase().slice(0, 8);
  }
  const cleanName = () =>
    nameIn.value
      .trim()
      .replace(/[^A-Za-z0-9ÄÖäö\- ]/g, '')
      .slice(0, 12) || (nameIn.value = Room.animalName());
  function unlockAudio() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {}
    }
  }

  // Title
  $('btn-single').addEventListener('click', () => {
    unlockAudio();
    show('teams');
  });
  $('btn-tv').addEventListener('click', () => {
    unlockAudio();
    startTV();
  });
  $('btn-multi').addEventListener('click', () => {
    unlockAudio();
    show('servers');
  });
  $('btn-controls').addEventListener('click', () => openDialog('controls', 'menu'));
  $('btn-about').addEventListener('click', () => openDialog('about', 'menu'));
  function openDialog(which, back) {
    dialogBack = back;
    $('dialog-title').textContent = which === 'about' ? 'ABOUT & LICENSE' : 'CONTROLS';
    $('dlg-controls').hidden = which !== 'controls';
    $('dlg-about').hidden = which !== 'about';
    show('dialog');
  }
  $('btn-close').addEventListener('click', () => show(dialogBack));
  // Sound and music toggles (title footer and pause menu)
  function syncToggles() {
    document.querySelectorAll('.snd').forEach((b) => {
      b.textContent = 'SOUND: ' + (soundOn ? 'ON' : 'OFF');
    });
    document.querySelectorAll('.mus').forEach((b) => {
      b.textContent = 'MUSIC: ' + (music.on ? 'ON' : 'OFF');
    });
    $('btn-look').textContent = 'PLAYERS: ' + (gnus ? 'GNUS' : 'HUMANS');
  }
  $('btn-look').addEventListener('click', () => {
    setGnus(!gnus);
    syncToggles();
  });
  document.querySelectorAll('.snd').forEach((b) =>
    b.addEventListener('click', () => {
      soundOn = !soundOn;
      syncToggles();
    }),
  );
  $('btn-stats-ok').addEventListener('click', () => (netGame() ? leaveStats() : statsDone()));
  document.querySelectorAll('.mus').forEach((b) =>
    b.addEventListener('click', () => {
      unlockAudio();
      music.on = !music.on;
      syncToggles();
      menuMusic();
    }),
  );
  // Music plays in the menus, on the pause screen, in goal replays and in every stoppage. Never while the puck is live.
  function wantMusic() {
    if (!music.on) {
      return false;
    }
    if (screen === 'menu' || screen === 'teams' || screen === 'pause' || screen === 'stats') {
      return true;
    }
    if (screen === 'intro') {
      return true;
    }
    if (intro && intro.step >= 0) {
      return false;
    }
    if (screen) {
      return music.playing;
    }
    if (mode === 'attract' || !lastView) {
      return false;
    }
    if (lastView.ph === 'over') {
      return false;
    } // the fanfare and the crowd own the end of the game
    if (replay && replay.frames) {
      return true;
    } // the replay has its own music, fading in under the horn
    if (time - hornAt < 3.2) {
      return false;
    } // let the goal horn ring out first
    return !!replay || lastView.ph !== 'play';
  }
  function menuMusic() {
    if (!ac) {
      return;
    }
    const w = wantMusic();
    const track = replay && replay.frames ? 'replay' : 'theme';
    if (w && music.playing && music.track !== track) {
      stopMusic();
    } // switch tracks: the old one fades out
    if (w && !music.playing) {
      startMusic(track);
    } else if (!w && music.playing) {
      stopMusic();
    }
  }
  const firstGesture = () => {
    unlockAudio();
    menuMusic();
  };
  addEventListener('pointerdown', firstGesture, { once: true });
  addEventListener('keydown', firstGesture, { once: true });

  // Team select
  let teamSide = 0;
  function drawTeamCards() {
    document.querySelectorAll('.card').forEach((card) => {
      const side = +card.dataset.side;
      const t = TEAM_DB[teamSel[side]];
      card.classList.toggle('sel', side === teamSide);
      card.querySelector('.city').textContent = t.city.toUpperCase();
      card.querySelector('.nick').textContent = t.name.toUpperCase();
      card.querySelector('.abbr').textContent =
        t.abbr + (side ? ' · AWAY WHITES' : ' · HOME DARKS');
      const cv2 = card.querySelector('.jersey');
      const g2 = cv2.getContext('2d');
      g2.clearRect(0, 0, cv2.width, cv2.height);
      g2.drawImage(
        sprite(
          'preview' + side + t.abbr,
          () => HELMET(look().FRONT, 6).concat(GLIDE),
          pal(side, side ? 3 : 0),
          false,
        ),
        0,
        0,
      );
    });
  }
  function changeTeam(side, d) {
    let i = teamSel[side];
    do {
      i = (i + d + TEAM_DB.length) % TEAM_DB.length;
    } while (i === teamSel[1 - side]);
    const sel = teamSel.slice();
    sel[side] = i;
    applyTeams(sel[0], sel[1]);
    teamSide = side;
    drawTeamCards();
  }
  document
    .querySelectorAll('.arrow')
    .forEach((b) => b.addEventListener('click', () => changeTeam(+b.dataset.side, +b.dataset.d)));
  document.querySelectorAll('.card').forEach((c) =>
    c.addEventListener('click', () => {
      teamSide = +c.dataset.side;
      drawTeamCards();
    }),
  );
  $('btn-back').addEventListener('click', () => show('menu'));
  // On a phone, the game goes full screen and sideways (where the browser allows it)
  function touchFullscreen() {
    if (!document.body.classList.contains('touch') || document.fullscreenElement) {
      return;
    }
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) {
      return;
    }
    try {
      Promise.resolve(req.call(el))
        .then(
          () =>
            window.screen.orientation &&
            window.screen.orientation.lock &&
            window.screen.orientation.lock('landscape').catch(() => {}),
        )
        .catch(() => {});
    } catch (_) {}
  }
  $('btn-start').addEventListener('click', () => {
    unlockAudio();
    touchFullscreen();
    startLocal(cleanName());
  });
  nameIn.addEventListener('submit-enter', () => $('btn-start').click());

  // Pause
  $('btn-resume').addEventListener('click', () => {
    show('');
    paused = false;
  });
  $('btn-quit').addEventListener('click', () => leaveStats());

  // Keyboard: arrows move between options, left/right change teams on the team screen
  addEventListener('keydown', (e) => {
    if (!screen) {
      return;
    }
    const typing = e.target && e.target.tagName === 'INPUT';
    if (screen === 'teams' && !typing) {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        changeTeam(teamSide, e.code === 'ArrowLeft' ? -1 : 1);
        return;
      }
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
        teamSide = 1 - teamSide;
        drawTeamCards();
        return;
      }
      if (e.code === 'Enter' && document.activeElement === document.body) {
        $('btn-start').click();
        return;
      }
    }
    if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && !typing) {
      const list = [...$(screen).querySelectorAll('.opt')].filter(
        (o) => o.offsetParent && o.getAttribute('aria-disabled') !== 'true',
      );
      if (!list.length) {
        return;
      }
      e.preventDefault();
      const i = list.indexOf(document.activeElement);
      list[(i + (e.code === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus({
        preventScroll: true,
      });
    }
  });

  // Online play stays reachable for testing (?room=CODE&online=1), hidden from the menu for now
  $('btn-online').addEventListener('click', () => {
    unlockAudio();
    let code = roomIn.value
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);
    if (!code) {
      code = Math.random().toString(36).slice(2, 6).toUpperCase();
      roomIn.value = code;
    }
    startOnline(cleanName(), code);
  });

  // Random teams behind the title screen, then the chosen defaults
  applyTeams(teamSel[0], teamSel[1]);
  // Version shown on the title screen and in About (from sim.js, the same file the server uses)
  document.querySelectorAll('.ver').forEach((el) => {
    el.textContent = 'v' + Sim.VERSION;
  });
  show('menu');
  if (params.get('online') === '1' && params.get('room')) {
    $('btn-online').click();
  }

  // ---------------- Replays ----------------
  // Every rendered frame is recorded; after a goal the moments before it are shown in slow motion.
  const frameHistory = [];
  let replay = null;
  const replayEl = $('replay');
  const skipHint = $('skip-hint');
  function endReplay() {
    replay = null;
    replayEl.hidden = true;
    document.body.classList.remove('replaying');
    if (counted() && state.phase === 'goal') {
      state.phaseT = Math.min(state.phaseT, 0.4);
    }
  }
  // Enter or a click skips a goal replay, but only after it has played for a full second
  const canSkip = () => replay && replay.frames && time - replay.startAt >= 1;
  addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && canSkip() && e.target.tagName !== 'INPUT') {
      endReplay();
    }
  });
  cv.addEventListener('pointerdown', () => {
    if (canSkip()) {
      endReplay();
    }
  });
  function replayView() {
    if (!replay || time < replay.startAt) {
      return null;
    }
    skipHint.style.visibility = time - replay.startAt >= 1 ? 'visible' : 'hidden';
    if (!replay.frames) {
      replay.frames = frameHistory.filter(
        (f) => f.t >= replay.goalT - 3.2 && f.t <= replay.goalT + 0.7,
      );
      if (replay.frames.length < 2) {
        replay = null;
        return null;
      }
      replayEl.hidden = false;
      document.body.classList.add('replaying');
    }
    const fr = replay.frames;
    const rt = fr[0].t + (time - replay.startAt) * 0.6;
    if (rt > fr[fr.length - 1].t) {
      endReplay();
      return null;
    }
    let i = 0;
    while (i < fr.length - 1 && fr[i + 1].t <= rt) {
      i++;
    }
    return fr[i].v;
  }

  // ---------------- Main loop ----------------
  let last = performance.now();
  let acc = 0;
  let time = 0;
  let prevSnap = null;
  let curSnap = null;
  const perf = [];
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    const inp = readInput();
    let v = null;
    if (mode === 'local' || mode === 'attract' || mode === 'tv') {
      if (!paused && !hold) {
        acc += dt;
        while (acc >= 1 / 60) {
          const ins = state.players.map((p) =>
            mode === 'local' && p.i === mySlot ? consume(inp) : Sim.botInput(state, p.i),
          );
          prevSnap = curSnap || Sim.snapshot(state);
          Sim.step(state, ins, 1 / 60);
          curSnap = Sim.snapshot(state);
          for (const e of state.events) {
            handleEvent(e);
          }
          state.events.length = 0;
          acc -= 1 / 60;
        }
      }
      // Every faceoff, also after a goal, waits for 3-2-1 PUCK OFF (once the replay and any menu are gone)
      if (counted()) {
        if (state.phase !== 'faceoff') {
          foDone = false;
        } else if (!foDone) {
          hold = true;
          acc = 0;
          if (!screen && !replay && intro.step < 0) {
            foDone = true;
            intro.step = 0;
            intro.t = 0;
            countBeat();
          }
        }
      }
      if (!curSnap) {
        curSnap = Sim.snapshot(state);
      }
      v = prevSnap ? lerpSnap(prevSnap, curSnap, Math.min(1, acc * 60)) : curSnap;
    } else if (mode === 'host') {
      v = hostFrame(inp);
    } else if (mode === 'online') {
      if (ws && ws.readyState === 1) {
        if (now - lastSend > 15) {
          ws.send(JSON.stringify({ t: 'in', i: consume(inp) }));
          lastSend = now;
        }
        if ((pingTimer -= dt) <= 0) {
          ws.send(JSON.stringify({ t: 'ping', ts: performance.now() }));
          pingTimer = 2;
        }
      }
      v = interp() || Sim.snapshot(state);
    }
    lastView = v;
    if (netGame() && v) {
      netCountdown(v);
    }
    const rv = replayView();
    if (!rv && !paused) {
      frameHistory.push({ t: time, v });
      while (frameHistory.length && frameHistory[0].t < time - 6) {
        frameHistory.shift();
      }
    }
    menuMusic();
    scheduleMusic();
    const tR = performance.now();
    render(rv || v, dt, time, !!rv);
    perf.push(performance.now() - tR);
    if (perf.length > 600) {
      perf.shift();
    }
    updateHud(v, dt);
    syncTouch(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // Debug hook for the browser console and automated tests
  window.__gnuhl = {
    growl: (k) => growl(k),
    perf: () => {
      const a = perf.slice().sort((x, y) => x - y);
      return {
        avg: a.reduce((s, x) => s + x, 0) / a.length,
        p95: a[Math.floor(a.length * 0.95)],
        max: a[a.length - 1],
      };
    },
    get mode() {
      return mode;
    },
    get state() {
      return state;
    },
    get decals() {
      return decals.length;
    },
    get music() {
      return music.playing;
    },
    get slot() {
      return mySlot;
    },
    get hosting() {
      return host.room
        ? {
            code: host.code,
            peers: host.peers.size,
            players: host.room.state.players.map((p) => (p.bot ? '' : p.name)),
          }
        : null;
    },
    startLocal,
  };
})();
