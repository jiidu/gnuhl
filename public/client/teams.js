// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Teams: names and colours, and the two teams of the current game.
import { dist, lum, mix } from './colors.js';
import { buildCrowd } from './graphics/crowd.js';
import { palCache, spriteCache } from './graphics/sprites.js';

// Real cities, altered nicknames, no logos. Colours: c1 main, c2 secondary, c3 stripes.
export const TEAM_DB = [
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

export const TEAMS = [null, null];

export let teamSel = [14, 26]; // Montreal vs Toronto by default

export function applyTeams(a, b) {
  teamSel = [a, b];
  TEAMS[0] = teamColors(TEAM_DB[a], false);
  TEAMS[1] = teamColors(TEAM_DB[b], true);
  buildCrowd(TEAM_DB[a], TEAM_DB[b]);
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

export const NUMS = [19, 7, 2, 11];

export const tName = (t) => TEAMS[t].team.city + ' ' + TEAMS[t].team.name;
