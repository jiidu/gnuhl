// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The MY PLAYERS screen: what the player's own character and the bot teammate look like, and how
// the teammate plays. It has a page for each.
//
// A page is a set of rows. A row has label(), text() for the value it shows, and change(direction)
// that takes the value one step on (1) or back (-1). One with type(text) can also be typed.
import { cleanName } from '../../room.js';
import { $ } from '../dom.js';
import { clearSprites, homeSprite } from '../graphics/sprites.js';
import { stickColors } from '../graphics/stick.js';
import { usePlayersInGame } from '../modes.js';
import {
  changeOwnLook,
  changeTeammateLook,
  lookOfTeammate,
  ownLook,
  teammateName,
} from '../own-player.js';
import { nextOf } from './choices.js';
import { createLookRows } from './look-rows.js';
import { drawPlay } from './play-drawing.js';
import { show } from './screens.js';
import { TACTIC_ROWS } from './tactic-rows.js';

const OWN_SLOT = 0; // the places in the home team, for the preview
const TEAMMATE_SLOT = 1;

function changeOwnName(typed) {
  $('name').value = cleanName(typed);
  changeOwnLook({ name: $('name').value });
}

// Without a name the teammate gets a random one for every game
const changeTeammateName = (typed) =>
  changeTeammateLook({ name: typed.trim() ? cleanName(typed) : '' });

const PAGES = {
  me: {
    rows: createLookRows({
      look: () => ownLook,
      otherNumber: () => lookOfTeammate().number,
      slot: OWN_SLOT,
      change: changeOwnLook,
    }),
    person: {
      look: () => ownLook,
      slot: OWN_SLOT,
      name: () => $('name').value,
      changeName: changeOwnName,
    },
  },
  teammate: {
    rows: createLookRows({
      look: lookOfTeammate,
      otherNumber: () => ownLook.number,
      slot: TEAMMATE_SLOT,
      change: changeTeammateLook,
    }),
    person: {
      look: lookOfTeammate,
      slot: TEAMMATE_SLOT,
      name: teammateName,
      changeName: changeTeammateName,
    },
  },
  tactics: { rows: TACTIC_ROWS, person: null },
};
const PAGE_NAMES = Object.keys(PAGES);

const TABS = 'tabs'; // the arrow keys are on the tabs, not on a row

let openPage = 'me';
let selectedKey = TABS;

// ---- Drawing ----

const SPRITE_LEFT = 8;

function drawPreview(canvasId, facing, { look, slot }) {
  const canvas = $(canvasId);
  const target = canvas.getContext('2d');
  const sprite = homeSprite(slot, look(), facing);
  const colors = stickColors(look());
  const fill = (color, x, y, width, height) => {
    target.fillStyle = color;
    target.fillRect(x, y, width, height);
  };
  target.clearRect(0, 0, canvas.width, canvas.height);
  target.drawImage(sprite, SPRITE_LEFT, 0);
  // The stick stands beside him, from the glove down to the ice
  const x = SPRITE_LEFT + sprite.width - 1;
  fill(colors.shaft, x, 12, 1, 20);
  fill(colors.shaftShade, x + 1, 12, 1, 20);
  fill(colors.tape, x, 31, 7, 2);
  fill(colors.tapeShade, x, 33, 7, 1);
}

const rowElement = (key) => $('look-rows').querySelector(`[data-setting="${key}"]`);

function drawRows() {
  for (const [key, row] of Object.entries(PAGES[openPage].rows)) {
    const element = rowElement(key);
    element.classList.toggle('sel', key === selectedKey);
    element.querySelector('.looklabel').textContent = row.label();
    const value = element.querySelector('.lookvalue');
    if (row.type) {
      value.value = row.text();
    } else {
      value.textContent = row.text();
    }
  }
}

function drawTabs() {
  $('look-tabs').classList.toggle('sel', selectedKey === TABS);
  document.querySelectorAll('.looktab').forEach((tab) => {
    tab.setAttribute('aria-pressed', String(tab.dataset.page === openPage));
  });
}

function drawPage() {
  const { person } = PAGES[openPage];
  drawTabs();
  drawRows();
  $('look-figures').hidden = !person;
  $('look-name-row').hidden = !person;
  $('look-play').hidden = !!person;
  $('look-play-hint').hidden = !!person;
  if (person) {
    $('look-name').value = person.name();
    $('look-name').placeholder = openPage === 'teammate' ? 'RANDOM' : '';
    drawPreview('look-front', 'front', person);
    drawPreview('look-back', 'back', person);
  } else {
    drawPlay($('look-play'));
  }
}

// ---- Building the rows ----

function createArrow(key, direction) {
  const arrow = document.createElement('button');
  arrow.className = 'arrow';
  arrow.textContent = direction < 0 ? '◀' : '▶';
  arrow.setAttribute('aria-label', direction < 0 ? 'Previous' : 'Next');
  arrow.addEventListener('click', () => stepRow(key, direction));
  return arrow;
}

function createTypedValue(row, id) {
  const input = document.createElement('input');
  Object.assign(input, { id, maxLength: 2, inputMode: 'numeric', autocomplete: 'off' });
  input.addEventListener('change', () => {
    row.type(input.value);
    showChange();
  });
  return input;
}

function createRow(key, row) {
  const element = document.createElement('div');
  element.className = 'lookrow';
  element.dataset.setting = key;
  const label = document.createElement(row.type ? 'label' : 'span');
  label.className = 'looklabel';
  const valueId = `look-${key}`;
  const value = row.type ? createTypedValue(row, valueId) : document.createElement('b');
  value.classList.add('lookvalue');
  if (row.type) {
    label.htmlFor = valueId;
  }
  element.append(label, createArrow(key, -1), value, createArrow(key, 1));
  return element;
}

function turnToPage(name) {
  openPage = name;
  selectedKey = TABS;
  const rows = Object.entries(PAGES[name].rows);
  $('look-rows').classList.toggle('tactics', name === 'tactics');
  $('look-rows').replaceChildren(...rows.map(([key, row]) => createRow(key, row)));
  drawPage();
}

// Called when the screen opens
export const drawCharacterScreen = () => turnToPage(openPage);

// ---- Changing ----

function showChange() {
  clearSprites();
  drawPage();
}

function stepRow(key, direction) {
  selectedKey = key;
  PAGES[openPage].rows[key].change(direction);
  showChange();
}

function stepSelected(direction) {
  if (selectedKey === TABS) {
    turnToPage(nextOf(PAGE_NAMES, openPage, direction));
  } else {
    stepRow(selectedKey, direction);
  }
}

function selectRow(direction) {
  const keys = [TABS, ...Object.keys(PAGES[openPage].rows)];
  selectedKey = nextOf(keys, selectedKey, direction);
  drawPage();
  (selectedKey === TABS ? $('look-tabs') : rowElement(selectedKey)).scrollIntoView({
    block: 'nearest',
  });
}

// Returns true when the key did something here
export function handleCharacterKey(code) {
  const actions = {
    ArrowLeft: () => stepSelected(-1),
    ArrowRight: () => stepSelected(1),
    ArrowUp: () => selectRow(-1),
    ArrowDown: () => selectRow(1),
  };
  actions[code]?.();
  return code in actions;
}

// ---- Opening and closing ----

let openedFrom = 'menu';

export function openCharacterScreen(from) {
  openedFrom = from;
  show('character');
}

export function closeCharacterScreen() {
  if (openedFrom === 'pause') {
    usePlayersInGame($('name').value);
  }
  show(openedFrom);
}

export function initCharacterScreen() {
  document
    .querySelectorAll('.looktab')
    .forEach((tab) => tab.addEventListener('click', () => turnToPage(tab.dataset.page)));
  $('look-name').addEventListener('change', (e) => {
    PAGES[openPage].person.changeName(e.target.value);
    showChange();
  });
  document
    .querySelectorAll('.open-character')
    .forEach((button) =>
      button.addEventListener('click', () => openCharacterScreen(button.dataset.from)),
    );
  $('btn-look-done').addEventListener('click', closeCharacterScreen);
}
