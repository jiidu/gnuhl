// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The matchup screen before a game and the 3-2-1 PUCK OFF countdown at every faceoff.
import { live, tone } from './audio/context.js';
import { cheer } from './audio/crowd-sounds.js';
import { menuMusic } from './audio/music.js';
import { $ } from './dom.js';
import { hideMenu, screen, show } from './menus/screens.js';
import { game } from './state.js';
import { TEAMS } from './teams.js';

// Intro: matchup and controls until the player is ready (a click, Enter or gamepad Start), then 3-2-1 PUCK OFF!
// GnuTV has no controls to read, so it goes on by itself after 9 s.
export var intro = { t: 0, step: -1, el: $('intro'), cd: $('countdown') };

export function startIntro() {
  for (const [k, t] of [
    ['home', 0],
    ['away', 1],
  ]) {
    $('iv-city-' + k).textContent = TEAMS[t].team.city.toUpperCase();
    $('iv-nick-' + k).textContent = TEAMS[t].team.name.toUpperCase();
    $('iv-st-' + k).style.background = `linear-gradient(${TEAMS[t].J} 0 50%, ${TEAMS[t].W} 50%)`;
  }
  intro.el.querySelector('.ctrlwin').style.display = game.mode === 'tv' ? 'none' : ''; // nothing to control in GnuTV
  intro.el.querySelector('.introskip').textContent =
    game.mode === 'tv'
      ? 'CLICK OR PRESS ENTER TO START'
      : 'READY? CLICK, PRESS ENTER OR GAMEPAD START';
  intro.t = 0;
  intro.step = -1;
  intro.cd.innerHTML = '';
  show('intro');
}

// 3-2-1 runs over the frozen rink; on PUCK OFF! the game is live at once
export function skipIntro() {
  if (screen === 'intro' && intro.step < 0) {
    intro.step = 0;
    intro.t = 0;
    hideMenu();
    countBeat();
  }
}

export function countBeat() {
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
    game.paused = false;
    game.hold = false;
    if (game.state.phase === 'faceoff') {
      game.state.phase = 'play';
      game.state.phaseT = 0;
    }
  }
  menuMusic();
}

export function tickIntro(dt) {
  if (screen === 'intro') {
    intro.t += dt;
    if (game.mode === 'tv' && intro.t > 9) {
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

let netBeat = ''; // what the countdown shows: '3', '2', '1', 'GO' or nothing
let netBeatT = 0;

export function clearNetCountdown() {
  if (netBeat) {
    netBeat = '';
    intro.cd.innerHTML = '';
  }
}

export function netCountdown(v) {
  let b = '';
  if (v.ph === 'faceoff' && v.ft > 0 && v.ft <= 2.45) {
    b = String(Math.min(3, Math.ceil(v.ft / 0.8)));
  } else if (netBeat === 'GO') {
    b = game.time - netBeatT < 0.8 ? 'GO' : '';
  } // PUCK OFF! stays for a beat
  else if (netBeat === '1' && v.ph === 'play') {
    b = 'GO';
  }
  if (b === netBeat) {
    return;
  }
  netBeat = b;
  netBeatT = game.time;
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

export function initIntro() {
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
}
