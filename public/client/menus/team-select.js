// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The team select screen.
import { unlockAudio } from '../audio/context.js';
import { isTouchScreen } from '../canvas.js';
import { $ } from '../dom.js';
import { previewSprite } from '../graphics/sprites.js';
import { startLocal } from '../modes.js';
import { TEAM_DB } from '../team-data.js';
import { applyTeams, chosenTeams } from '../teams.js';
import { show } from './screens.js';
import { chosenName } from './title.js';

let selectedSide = 0; // the card the keyboard changes: 0 = home, 1 = away

export function drawTeamCards() {
  document.querySelectorAll('.card').forEach((card) => {
    const side = Number(card.dataset.side);
    const team = TEAM_DB[chosenTeams[side]];
    card.classList.toggle('sel', side === selectedSide);
    card.querySelector('.city').textContent = team.city.toUpperCase();
    card.querySelector('.nick').textContent = team.name.toUpperCase();
    card.querySelector('.abbr').textContent =
      team.abbr + (side === 0 ? ' · HOME DARKS' : ' · AWAY WHITES');
    const jersey = card.querySelector('.jersey');
    const jerseyCtx = jersey.getContext('2d');
    jerseyCtx.clearRect(0, 0, jersey.width, jersey.height);
    jerseyCtx.drawImage(previewSprite(side), 0, 0);
  });
}

function selectSide(side) {
  selectedSide = side;
  drawTeamCards();
}

// The next team in the given direction, skipping the one the other side has
function changeTeam(side, direction) {
  const teams = chosenTeams.slice();
  do {
    teams[side] = (teams[side] + direction + TEAM_DB.length) % TEAM_DB.length;
  } while (teams[side] === teams[1 - side]);
  applyTeams(...teams);
  selectSide(side);
}

// Returns true when the key did something here
export function handleTeamKey(code) {
  switch (code) {
    case 'ArrowLeft':
      changeTeam(selectedSide, -1);
      return true;
    case 'ArrowRight':
      changeTeam(selectedSide, 1);
      return true;
    case 'ArrowUp':
    case 'ArrowDown':
      selectSide(1 - selectedSide);
      return true;
    case 'Enter':
      // On a focused button the browser itself turns Enter into a click
      if (document.activeElement === document.body) {
        $('btn-start').click();
        return true;
      }
      return false;
    default:
      return false;
  }
}

// On a phone, the game goes full screen and sideways. Not every browser allows it, and the game
// is playable without it, so a refusal is ignored.
async function goFullscreen() {
  const page = document.documentElement;
  const request = page.requestFullscreen || page.webkitRequestFullscreen;
  if (!isTouchScreen() || document.fullscreenElement || !request) {
    return;
  }
  try {
    await request.call(page);
    await window.screen.orientation?.lock?.('landscape');
  } catch {
    // Not allowed here
  }
}

export function initTeamSelect() {
  document
    .querySelectorAll('#teams .arrow')
    .forEach((arrow) =>
      arrow.addEventListener('click', () =>
        changeTeam(Number(arrow.dataset.side), Number(arrow.dataset.d)),
      ),
    );
  document
    .querySelectorAll('.card')
    .forEach((card) => card.addEventListener('click', () => selectSide(Number(card.dataset.side))));
  $('btn-back').addEventListener('click', () => show('menu'));
  $('btn-start').addEventListener('click', () => {
    unlockAudio();
    goFullscreen();
    startLocal(chosenName());
  });
  $('name').addEventListener('submit-enter', () => $('btn-start').click());
}
