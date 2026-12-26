// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The screen after a game: the final score, three stars and team stats.
import { $, escapeHtml, setText } from '../dom.js';
import { leaveGame } from '../modes.js';
import { game, isLocalGame, isNetGame } from '../state.js';
import { resetStats, teamStats, threeStars } from '../stats.js';
import { TEAMS, jerseyStripes, teamName } from '../teams.js';
import { screen, show } from './screens.js';

const CELEBRATION_SECONDS = 6.5; // the winners celebrate before the stats come up
const AUTO_CLOSE_SECONDS = 30;

let result = null; // { score, winner, showAt } from the end of a game until the stats are shown
let closesIn = 0; // seconds until the screen closes by itself, 0 = it does not

export function planStatsScreen(score, winner) {
  result = { score: score.slice(), winner, showAt: game.time + CELEBRATION_SECONDS };
}

export function closeStats() {
  result = null;
  closesIn = 0;
  resetStats();
}

function starRow(star, index) {
  const stars = '★'.repeat(index + 1);
  const who = `${escapeHtml(star.name)} · ${escapeHtml(TEAMS[star.team].team.abbr)}`;
  return `<li><span class="s">${stars}</span>${who}<span class="why">${star.why}</span></li>`;
}

function teamRow([label, home, away]) {
  const cell = (own, other) => `<td class="n${own > other ? ' lead' : ''}">${own}</td>`;
  return `<tr>${cell(home, away)}<td class="k">${label}</td>${cell(away, home)}</tr>`;
}

function showStats({ score, winner }) {
  $('fs-home').textContent = TEAMS[0].team.abbr;
  $('fs-away').textContent = TEAMS[1].team.abbr;
  $('fs-a').textContent = score[0];
  $('fs-b').textContent = score[1];
  $('fs-st-home').style.background = jerseyStripes(TEAMS[0]);
  $('fs-st-away').style.background = jerseyStripes(TEAMS[1]);
  $('fs-winner').textContent = `${teamName(winner).toUpperCase()} WIN!`;
  $('stars').innerHTML = threeStars(score).map(starRow).join('');
  $('team-stats').innerHTML = teamStats().map(teamRow).join('');
  // Online the room's break decides when the next game starts; the button leaves for the menu
  $('btn-stats-ok').textContent = isNetGame() ? 'BACK TO MENU' : 'CONTINUE';
  $('stats-auto').textContent = '';
  closesIn = isNetGame() ? 0 : AUTO_CLOSE_SECONDS;
  if (isLocalGame()) {
    game.paused = true;
  }
  show('stats');
}

// The break after an online game: count down to the next one, and close the stats when it starts
function updateNetBreak(view) {
  if (view.ph === 'over') {
    setText($('stats-auto'), view.ot > 0 ? 'NEXT GAME IN ' + Math.ceil(view.ot) : '');
  } else {
    closeStats();
    show('');
  }
}

export function updateStatsScreen(view, dt) {
  if (result && game.time >= result.showAt) {
    showStats(result);
    result = null;
  }
  if (screen !== 'stats') {
    return;
  }
  if (isNetGame()) {
    updateNetBreak(view);
  } else if (closesIn > 0) {
    closesIn -= dt;
    $('stats-auto').textContent = 'BACK TO THE MENU IN ' + Math.ceil(closesIn);
    if (closesIn <= 0) {
      leaveGame();
    }
  }
}

export function initStatsScreen() {
  $('btn-stats-ok').addEventListener('click', () => leaveGame());
}
