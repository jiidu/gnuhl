// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Showing and hiding screens, and moving around in them with the keyboard.
import { ac } from '../audio/context.js';
import { menuMusic } from '../audio/music.js';
import { $ } from '../dom.js';
import { hud } from '../hud.js';
import { intro, skipIntro } from '../intro.js';
import { counted } from '../modes.js';
import { game } from '../state.js';
import { leaveStats } from '../stats.js';
import { refreshServers } from './server-list.js';
import { changeTeam, drawTeamCards, selectSide, teamSide } from './team-select.js';
import { nameIn } from './title.js';

// Screens: title (#menu), team select (#teams), pause (#pause), controls/about window (#dialog)
const SCREENS = ['menu', 'teams', 'pause', 'dialog', 'stats', 'intro', 'servers'];

export let screen = 'menu';

export let dialogBack = 'menu';

export const overlayOpen = () => screen !== '';

export function show(name, msg) {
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

// Old call sites
export function showMenu(msg) {
  if (counted() && !msg) {
    game.paused = true;
    show('pause');
  } else {
    show('menu', msg);
  }
}

export function hideMenu() {
  show('');
}

export function toggleMenu() {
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
  if (game.mode === 'attract') {
    return;
  }
  if (screen === 'pause') {
    show('');
    game.paused = false;
  } else if (!screen) {
    game.paused = counted();
    show('pause');
  }
}

export function openDialog(which, back) {
  dialogBack = back;
  $('dialog-title').textContent = which === 'about' ? 'ABOUT & LICENSE' : 'CONTROLS';
  $('dlg-controls').hidden = which !== 'controls';
  $('dlg-about').hidden = which !== 'about';
  show('dialog');
}

export function initScreens() {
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
        selectSide(1 - teamSide);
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
}
