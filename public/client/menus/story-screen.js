// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The STORY screen: the own team, the opponents on the way to the final, and the next chapter.
import { unlockAudio } from '../audio/context.js';
import { $, escapeHtml } from '../dom.js';
import { borrowTeams, startStoryGame } from '../modes.js';
import {
  CHAPTER_COUNT,
  canChangeTeam,
  changeStoryTeam,
  chapterAt,
  isStoryOver,
  restartStory,
  story,
} from '../story.js';
import { TEAM_DB } from '../team-data.js';
import { show } from './screens.js';
import { chosenName } from './title.js';

const ENDING = {
  title: 'CHAMPIONS!',
  text: 'The horn is yours. It is dented, it smells, and it is the most beautiful thing you have ever held. The van starts on the first try.',
};

const RESULT_TEXTS = {
  won: 'YOU WON! THE NEXT ONE IS TOUGHER.',
  lost: 'YOU LOST. LICK YOUR WOUNDS AND TRY AGAIN.',
};

let isRestartAsked = false; // starting over loses the wins, so it takes two presses

function stepMarkup(index) {
  const team = TEAM_DB[chapterAt(index).team];
  const isBeaten = index < story.wins;
  const state = isBeaten ? 'beaten' : index === story.wins ? 'next' : '';
  const mark = isBeaten ? '✓' : index + 1;
  return (
    `<li class="${state}" style="--team: ${team.main}" title="${escapeHtml(team.city)}">` +
    `<i>${mark}</i>${escapeHtml(team.abbr)}</li>`
  );
}

export function drawStoryScreen() {
  // The teams of the next game play behind the menu too
  borrowTeams(story.team, chapterAt(Math.min(story.wins, CHAPTER_COUNT - 1)).team);
  const { city, name } = TEAM_DB[story.team];
  const isOver = isStoryOver();
  $('story-team').textContent = `${city} ${name}`.toUpperCase();
  document.querySelectorAll('#story .arrow').forEach((arrow) => {
    arrow.hidden = !canChangeTeam();
  });
  $('story-steps').innerHTML = Array.from({ length: CHAPTER_COUNT }, (_, i) => stepMarkup(i)).join(
    '',
  );
  $('story-result').textContent = isOver ? '' : (RESULT_TEXTS[story.lastResult] ?? '');
  const { title, text } = isOver ? ENDING : chapterAt(story.wins);
  $('story-title').textContent = isOver ? title : `${story.wins + 1}. ${title}`;
  $('story-text').textContent = text;
  $('btn-story-start').hidden = isOver;
  $('btn-story-start').textContent = story.lastResult === 'lost' ? 'TRY AGAIN' : 'FACE OFF!';
  isRestartAsked = false;
  $('btn-story-restart').textContent = 'START OVER';
  $('btn-story-restart').hidden = story.wins === 0;
}

export const focusOfStory = () => $(isStoryOver() ? 'btn-story-restart' : 'btn-story-start');

function changeTeam(direction) {
  changeStoryTeam(direction);
  drawStoryScreen();
}

// Returns true when the key did something here
export function handleStoryKey(code) {
  if (code === 'ArrowLeft' || code === 'ArrowRight') {
    changeTeam(code === 'ArrowLeft' ? -1 : 1);
    return true;
  }
  return false;
}

export function initStoryScreen() {
  document
    .querySelectorAll('#story .arrow')
    .forEach((arrow) => arrow.addEventListener('click', () => changeTeam(Number(arrow.dataset.d))));
  $('btn-story-start').addEventListener('click', () => {
    unlockAudio();
    startStoryGame(chosenName());
  });
  $('btn-story-restart').addEventListener('click', () => {
    if (!isRestartAsked) {
      isRestartAsked = true;
      $('btn-story-restart').textContent = 'SURE? PRESS AGAIN';
      return;
    }
    restartStory();
    show('story');
  });
  $('btn-story-back').addEventListener('click', () => show('menu'));
}
