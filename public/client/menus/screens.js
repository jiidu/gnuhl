// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Showing and hiding screens, and moving around in them with the keyboard.
import { updateMusic } from '../audio/music.js';
import { $ } from '../dom.js';
import { isWaitingForPuckOff, skipIntro } from '../intro.js';
import { leaveGame, returnTeams } from '../modes.js';
import { game, isLocalGame, isSpectacle } from '../state.js';
import { closeCharacterScreen, drawCharacterScreen, handleCharacterKey } from './character.js';
import { refreshServers } from './server-list.js';
import { drawStoryScreen, focusOfStory, handleStoryKey } from './story-screen.js';
import { drawTeamCards, handleTeamKey } from './team-select.js';

const focus = (element) => element?.focus({ preventScroll: true });

const USABLE_OPTION = '.opt:not([aria-disabled="true"])';

function focusFirstOption(listId) {
  const option = $(listId).querySelector(USABLE_OPTION);
  focus(option);
  markSelected(option);
}

// Every screen by the id of its element, and what happens when it opens
const SCREENS = {
  menu() {
    returnTeams();
    focusFirstOption('opts-title');
  },
  teams() {
    drawTeamCards();
    focus($('btn-start'));
  },
  story() {
    drawStoryScreen();
    focus(focusOfStory());
  },
  character() {
    drawCharacterScreen();
    focus($('btn-look-done'));
  },
  servers() {
    $('mp-name').value = $('name').value;
    focus($('btn-srv-join'));
    refreshServers();
  },
  dialog: () => focus($('btn-close')), // the controls and about windows
  pause() {
    // Only a game against bots has a teammate to give orders to
    $('btn-pause-players').hidden = game.mode !== 'local';
    focusFirstOption('opts-pause');
  },
  stats: () => focusFirstOption('opts-stats'),
  intro() {},
};

export let screen = 'menu'; // the open screen, or '' when only the rink is on view

// message: shown on the title screen, for example why a connection was lost
export function show(name, message = '') {
  screen = name;
  for (const id of Object.keys(SCREENS)) {
    $(id).hidden = id !== name;
  }
  document.body.classList.toggle('playing', !name);
  document.body.classList.toggle('on-stats', name === 'stats');
  if (name === 'menu') {
    $('status').textContent = message;
  }
  SCREENS[name]?.();
  updateMusic();
}

export const hideScreens = () => show('');

export function resumeGame() {
  hideScreens();
  game.paused = false;
}

// Esc, the gamepad's Start and the pause button on a touch screen: one step back
export function toggleMenu() {
  switch (screen) {
    case 'dialog':
    case 'teams':
    case 'story':
    case 'servers':
      show('menu');
      break;
    case 'character':
      closeCharacterScreen();
      break;
    case 'stats':
      leaveGame();
      break;
    case 'intro':
      skipIntro();
      break;
    case 'pause':
      resumeGame();
      break;
    case '':
      if (!isWaitingForPuckOff() && !isSpectacle()) {
        game.paused = isLocalGame(); // an online game goes on behind the menu
        show('pause');
      }
      break;
  }
}

export function openDialog(name) {
  $('dialog-title').textContent = name === 'about' ? 'ABOUT & LICENSE' : 'CONTROLS';
  $('dlg-controls').hidden = name !== 'controls';
  $('dlg-about').hidden = name !== 'about';
  show('dialog');
}

// ---- Moving between the options ----

function markSelected(option) {
  document.querySelectorAll('.opt.sel').forEach((old) => old.classList.remove('sel'));
  option?.classList.add('sel');
}

function moveSelection(direction) {
  const options = [...$(screen).querySelectorAll(USABLE_OPTION)].filter(
    (option) => option.offsetParent, // only the visible ones
  );
  if (!options.length) {
    return false;
  }
  const current = options.indexOf(document.activeElement);
  focus(options[(current + direction + options.length) % options.length]);
  return true;
}

// Screens with keys of their own
const SCREEN_KEYS = {
  teams: handleTeamKey,
  story: handleStoryKey,
  character: handleCharacterKey,
};

function handleKey(e) {
  if (!screen || e.target.tagName === 'INPUT') {
    return;
  }
  const isHandled =
    SCREEN_KEYS[screen]?.(e.code) ||
    (e.code === 'ArrowDown' && moveSelection(1)) ||
    (e.code === 'ArrowUp' && moveSelection(-1));
  if (isHandled) {
    e.preventDefault();
  }
}

export function initScreens() {
  document.addEventListener('focusin', (e) => {
    if (e.target.classList?.contains('opt')) {
      markSelected(e.target);
    }
  });
  document.addEventListener('mousemove', (e) => {
    const option = e.target.closest?.(USABLE_OPTION);
    if (option && option !== document.activeElement) {
      focus(option);
    }
  });
  addEventListener('keydown', handleKey);
}
