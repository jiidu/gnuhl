// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The team select screen.
import { unlockAudio } from '../audio/context.js';
import { $ } from '../dom.js';
import { GLIDE } from '../graphics/sprite-data.js';
import { HELMET, look, pal, sprite } from '../graphics/sprites.js';
import { startLocal } from '../modes.js';
import { TEAM_DB, applyTeams, teamSel } from '../teams.js';
import { show } from './screens.js';
import { cleanName, nameIn } from './title.js';

export let teamSide = 0; // the card the keyboard changes: 0 = home, 1 = away

export function drawTeamCards() {
  document.querySelectorAll('.card').forEach((card) => {
    const side = +card.dataset.side;
    const t = TEAM_DB[teamSel[side]];
    card.classList.toggle('sel', side === teamSide);
    card.querySelector('.city').textContent = t.city.toUpperCase();
    card.querySelector('.nick').textContent = t.name.toUpperCase();
    card.querySelector('.abbr').textContent = t.abbr + (side ? ' · AWAY WHITES' : ' · HOME DARKS');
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

export function selectSide(side) {
  teamSide = side;
  drawTeamCards();
}

export function changeTeam(side, d) {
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

export function initTeamSelect() {
  document
    .querySelectorAll('.arrow')
    .forEach((b) => b.addEventListener('click', () => changeTeam(+b.dataset.side, +b.dataset.d)));

  document.querySelectorAll('.card').forEach((c) =>
    c.addEventListener('click', () => {
      selectSide(+c.dataset.side);
    }),
  );

  $('btn-back').addEventListener('click', () => show('menu'));

  $('btn-start').addEventListener('click', () => {
    unlockAudio();
    touchFullscreen();
    startLocal(cleanName());
  });

  nameIn.addEventListener('submit-enter', () => $('btn-start').click());
}
