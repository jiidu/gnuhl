// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The two teams of the current game and what they wear.
import { colorDistance, luminance, mix } from './colors.js';
import { $ } from './dom.js';
import { buildCrowd } from './graphics/crowd.js';
import { clearSprites } from './graphics/sprites.js';
import { TEAM_DB } from './team-data.js';

// Real cities, altered nicknames, no logos.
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
