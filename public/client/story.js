// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Story mode: a run of games against better and better teams, and how far the player has come.
import { load, save } from './storage.js';
import { TEAM_DB } from './team-data.js';

// {team} is the opponent
const CHAPTERS = [
  {
    opponent: 'ANA',
    title: 'THE FROZEN POND',
    text: 'You, a friend, one van and two sticks. The Golden Horn is eight wins away. {team} have come to the pond for a swim. Show them it is frozen.',
  },
  {
    opponent: 'SJS',
    title: 'THE LONG ROAD',
    text: 'Word gets around about the two from the pond. {team} smell fresh meat, but they are slow on their skates.',
  },
  {
    opponent: 'OTT',
    title: 'A REAL ARENA',
    text: 'Your first game with a roof and warm showers. {team} pass better than anyone you have met.',
  },
  {
    opponent: 'MIN',
    title: 'THE HEATING IS OFF',
    text: 'The van broke down, so you skated here along the river. {team} do not feel sorry for you.',
  },
  {
    opponent: 'NYR',
    title: 'BIG CITY LIGHTS',
    text: 'The cameras are on and the whole town is watching. {team} do not lose at home. Usually.',
  },
  {
    opponent: 'CHI',
    title: 'EYES IN THE SKY',
    text: '{team} see every pass before you make it. Dangle, or go home.',
  },
  {
    opponent: 'BOS',
    title: 'THE SEMI-FINAL',
    text: 'One win from the final. {team} hit hard and their goalie has not smiled since autumn.',
  },
  {
    opponent: 'PIT',
    title: 'THE GOLDEN HORN',
    text: 'The final. {team} were born on the ice, and nothing gets past their goalie. The horn is right there.',
  },
];

export const CHAPTER_COUNT = CHAPTERS.length;

// Plays in place of the opponent that the player has taken as his own team
const SUBSTITUTE = 'MTL';

// ---- How good the opponents are ----
// Each number multiplies a rule of the simulation for that team only, see newSkill in state.js

const FIRST_SKILL = { speed: 0.82, thinking: 1.9, stealing: 0.45, goalie: 0.8 };
const LAST_SKILL = { speed: 1.1, thinking: 0.6, stealing: 1.5, goalie: 1.07 };

export function opponentSkill(chapter) {
  const share = chapter / (CHAPTER_COUNT - 1);
  return Object.fromEntries(
    Object.entries(FIRST_SKILL).map(([key, first]) => [
      key,
      first + (LAST_SKILL[key] - first) * share,
    ]),
  );
}

// ---- Progress ----

const STORAGE_KEY = 'story';
const TORONTO = 26;

const isIndex = (value, length) => Number.isInteger(value) && value >= 0 && value < length;

function readProgress() {
  const saved = load(STORAGE_KEY);
  const isValid =
    saved && isIndex(saved.team, TEAM_DB.length) && isIndex(saved.wins, CHAPTER_COUNT + 1);
  return isValid ? { team: saved.team, wins: saved.wins } : { team: TORONTO, wins: 0 };
}

export const story = {
  ...readProgress(), // team: an index in TEAM_DB; wins: how many chapters are behind
  isPlaying: false, // a game of the story is on
  chapter: 0, // the chapter that is or was played
  lastResult: '', // 'won' or 'lost' the game that was just played
};

const saveProgress = () => save(STORAGE_KEY, { team: story.team, wins: story.wins });

export const isStoryOver = () => story.wins >= CHAPTER_COUNT;

// The opponent (an index in TEAM_DB), the title and the text of a chapter
export function chapterAt(index) {
  const { opponent, title, text } = CHAPTERS[index];
  const isOwnTeam = TEAM_DB[story.team].abbr === opponent;
  const abbr = isOwnTeam ? SUBSTITUTE : opponent;
  const team = TEAM_DB.findIndex((candidate) => candidate.abbr === abbr);
  return { team, title, text: text.replace('{team}', `The ${TEAM_DB[team].name}`) };
}

// The team can be changed only before the first win
export const canChangeTeam = () => story.wins === 0;

export function changeStoryTeam(direction) {
  if (canChangeTeam()) {
    story.team = (story.team + direction + TEAM_DB.length) % TEAM_DB.length;
    saveProgress();
  }
}

export function restartStory() {
  story.wins = 0;
  story.lastResult = '';
  saveProgress();
}

export function finishStoryGame(hasWon) {
  story.lastResult = hasWon ? 'won' : 'lost';
  if (hasWon) {
    story.wins++;
    saveProgress();
  }
}
