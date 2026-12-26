// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Teams: names and colours, and the two teams of the current game.
import { colorDistance, luminance, mix } from './colors.js';
import { $ } from './dom.js';
import { buildCrowd } from './graphics/crowd.js';
import { clearSprites } from './graphics/sprites.js';

// Real cities, altered nicknames, no logos.
// [abbreviation, city, nickname, main colour, second colour, colour of the stripes]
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
].map(([abbr, city, name, main, second, stripes]) => ({
  abbr,
  city,
  name,
  main,
  second,
  stripes,
}));

const WHITE = '#ffffff';
const NEAR_WHITE = '#f0f0f0';
const DARK_PANTS = '#181828';

// The home team wears its dark jersey, the away team white with team-coloured stripes (as in the NHL)
function kitFor(team, isAway) {
  const { main, second, stripes } = team;
  const helmet = luminance(main) > 0.85 ? second : main;
  const shared = {
    team,
    pads: NEAR_WHITE,
    pants: luminance(second) < 0.25 ? second : DARK_PANTS,
    helmet,
    helmetShine: mix(helmet, WHITE, 0.35),
  };
  if (isAway) {
    return {
      ...shared,
      jersey: NEAR_WHITE,
      jerseyShade: '#bcc2d0',
      jerseyLight: WHITE,
      stripe: main,
      socks: NEAR_WHITE,
      gloves: main,
      helmetStripe: NEAR_WHITE,
    };
  }
  const plainStripe = luminance(main) < 0.5 ? WHITE : '#111111';
  const stripe = colorDistance(stripes, main) > 90 ? stripes : plainStripe;
  const isDark = luminance(main) < 0.18;
  return {
    ...shared,
    jersey: main,
    jerseyShade: isDark ? mix(main, WHITE, 0.18) : mix(main, '#000000', 0.28),
    jerseyLight: mix(main, WHITE, 0.35),
    stripe,
    socks: main,
    gloves: luminance(second) > 0.85 ? main : second,
    helmetStripe: stripe,
  };
}

const MONTREAL = 14;
const TORONTO = 26;

export let chosenTeams = [MONTREAL, TORONTO]; // indexes in TEAM_DB: home, away

// What the two teams of the game wear, see kitFor
export const TEAMS = [null, null];

export function applyTeams(home, away) {
  chosenTeams = [home, away];
  TEAMS[0] = kitFor(TEAM_DB[home], false);
  TEAMS[1] = kitFor(TEAM_DB[away], true);
  buildCrowd(TEAM_DB[home], TEAM_DB[away]);
  clearSprites();
  $('ab-home').textContent = TEAMS[0].team.abbr;
  $('ab-away').textContent = TEAMS[1].team.abbr;
  $('st-home').style.background = jerseyStripes(TEAMS[0]);
  $('st-away').style.background = jerseyStripes(TEAMS[1]);
}

// Slots 0 and 1 are the home team, 2 and 3 the away team
export const teamOf = (slot) => (slot < 2 ? 0 : 1);

export const teamName = (index) => `${TEAMS[index].team.city} ${TEAMS[index].team.name}`;

// A CSS background: a small flag in the colours of the jersey
export const jerseyStripes = (kit) => `linear-gradient(${kit.jersey} 0 50%, ${kit.stripe} 50%)`;
