// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The MY PLAYER screen: the player's own character, gear, number and name.
import { CHARACTER_CHOICES, MAX_NUMBER, TEAMS_OWN, TONE_COUNT } from '../../look.js';
import { cleanName } from '../../room.js';
import { $ } from '../dom.js';
import { characterOf, clearSprites, ownSprite } from '../graphics/sprites.js';
import { stickColors } from '../graphics/stick.js';
import { STICKS, TAPES, changeOwnLook, ownLook } from '../own-player.js';
import { show } from './screens.js';

const ownCharacter = () => characterOf(0, ownLook);

const next = (index, direction, count) => (index + direction + count) % count;

// ---- The settings, one row each ----
// text(): what the row shows. change(direction): the new value, one step on (1) or back (-1).

const toneInUse = () => ownLook.tone ?? ownCharacter().usualTone(0);

const SETTINGS = {
  character: {
    text: () => (ownLook.character === TEAMS_OWN ? "TEAM'S OWN" : ownCharacter().name),
    change(direction) {
      const index = CHARACTER_CHOICES.indexOf(ownLook.character);
      return CHARACTER_CHOICES[next(index, direction, CHARACTER_CHOICES.length)];
    },
  },
  tone: {
    text: () => ownCharacter().tones[toneInUse()].name,
    change: (direction) => next(toneInUse(), direction, TONE_COUNT),
  },
  stick: {
    text: () => STICKS[ownLook.stick].name,
    change: (direction) => next(ownLook.stick, direction, STICKS.length),
  },
  tape: {
    text: () => TAPES[ownLook.tape].name,
    change: (direction) => next(ownLook.tape, direction, TAPES.length),
  },
  number: {
    text: () => String(ownLook.number),
    change: (direction) => 1 + next(ownLook.number - 1, direction, MAX_NUMBER),
  },
};
const SETTING_KEYS = Object.keys(SETTINGS);

let selectedKey = SETTING_KEYS[0]; // the row the keyboard changes

const rowOf = (key) => document.querySelector(`.lookrow[data-setting="${key}"]`);

// ---- Drawing ----

const SPRITE_LEFT = 8;

function drawPreview(canvasId, facing) {
  const canvas = $(canvasId);
  const target = canvas.getContext('2d');
  const sprite = ownSprite(facing);
  const colors = stickColors(ownLook);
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

export function drawCharacterScreen() {
  for (const key of SETTING_KEYS) {
    const row = rowOf(key);
    row.classList.toggle('sel', key === selectedKey);
    if (key === 'number') {
      $('look-number').value = SETTINGS.number.text();
    } else {
      row.querySelector('.lookvalue').textContent = SETTINGS[key].text();
    }
  }
  $('look-tone-label').textContent = ownCharacter().toneLabel;
  $('look-name').value = $('name').value;
  drawPreview('look-front', 'front');
  drawPreview('look-back', 'back');
}

// ---- Changing ----

function changeLook(changes) {
  changeOwnLook(changes);
  clearSprites();
  drawCharacterScreen();
}

function stepSetting(key, direction) {
  selectedKey = key;
  const changes = { [key]: SETTINGS[key].change(direction) };
  if (key === 'character') {
    changes.tone = null; // the colours of another character are different ones
  }
  changeLook(changes);
}

function selectRow(direction) {
  const index = SETTING_KEYS.indexOf(selectedKey);
  selectedKey = SETTING_KEYS[next(index, direction, SETTING_KEYS.length)];
  drawCharacterScreen();
}

// Returns true when the key did something here
export function handleCharacterKey(code) {
  const actions = {
    ArrowLeft: () => stepSetting(selectedKey, -1),
    ArrowRight: () => stepSetting(selectedKey, 1),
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

export const closeCharacterScreen = () => show(openedFrom);

export function initCharacterScreen() {
  for (const key of SETTING_KEYS) {
    rowOf(key)
      .querySelectorAll('.arrow')
      .forEach((arrow) =>
        arrow.addEventListener('click', () => stepSetting(key, Number(arrow.dataset.d))),
      );
  }
  $('look-number').addEventListener('change', (e) =>
    changeLook({ number: Number(e.target.value) }),
  );
  $('look-name').addEventListener('change', (e) => {
    $('name').value = cleanName(e.target.value);
    changeLook({ name: $('name').value });
  });
  document
    .querySelectorAll('.open-character')
    .forEach((button) =>
      button.addEventListener('click', () => openCharacterScreen(button.dataset.from)),
    );
  $('btn-look-done').addEventListener('click', closeCharacterScreen);
}
