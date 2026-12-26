// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The title screen, the pause menu and their settings.
import * as Room from '../../room.js';
import * as Sim from '../../sim.js';
import { soundOn, toggleSound, unlockAudio } from '../audio/context.js';
import { isMusicOn, toggleMusic } from '../audio/music.js';
import { $ } from '../dom.js';
import { areGnus, setGnus } from '../graphics/sprites.js';
import { leaveGame, startTV } from '../modes.js';
import { startOnline } from '../net/online.js';
import { openDialog, resumeGame, show } from './screens.js';

const MAX_ROOM_LENGTH = 8;

// The player's name as the game accepts it; an empty one is replaced with an animal
export function chosenName() {
  const input = $('name');
  const name = input.value
    .trim()
    .replace(/[^A-Za-z0-9ÄÖäö\- ]/g, '')
    .slice(0, 12);
  if (!name) {
    input.value = Room.animalName();
  }
  return name || input.value;
}

export const cleanRoomCode = (text) =>
  text
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, MAX_ROOM_LENGTH);

// ---- Settings: on the title screen and in the pause menu ----

function showSettings() {
  document.querySelectorAll('.snd').forEach((button) => {
    button.textContent = 'SOUND: ' + (soundOn ? 'ON' : 'OFF');
  });
  document.querySelectorAll('.mus').forEach((button) => {
    button.textContent = 'MUSIC: ' + (isMusicOn() ? 'ON' : 'OFF');
  });
  $('btn-look').textContent = 'PLAYERS: ' + (areGnus() ? 'GNUS' : 'HUMANS');
}

function initSettings() {
  $('btn-look').addEventListener('click', () => {
    setGnus(!areGnus());
    showSettings();
  });
  document.querySelectorAll('.snd').forEach((button) =>
    button.addEventListener('click', () => {
      toggleSound();
      showSettings();
    }),
  );
  document.querySelectorAll('.mus').forEach((button) =>
    button.addEventListener('click', () => {
      unlockAudio();
      toggleMusic();
      showSettings();
    }),
  );
}

// ---- Rooms by link ----
// Online play in a named room stays reachable for testing (?room=CODE&online=1), hidden from the
// menu for now

const linkParams = new URLSearchParams(location.search);

const randomRoomCode = () => Math.random().toString(36).slice(2, 6).toUpperCase();

function joinTypedRoom() {
  unlockAudio();
  const room = cleanRoomCode($('room').value) || randomRoomCode();
  $('room').value = room;
  startOnline({ name: chosenName(), room, password: $('pw').value });
}

export function openLinkedRoom() {
  if (linkParams.get('online') === '1' && linkParams.get('room')) {
    joinTypedRoom();
  }
}

export function initTitle() {
  $('name').value = Room.animalName();
  $('room').value = cleanRoomCode(linkParams.get('room') || '');
  // The version comes from the simulation, the same file the server uses
  document.querySelectorAll('.ver').forEach((label) => {
    label.textContent = 'v' + Sim.VERSION;
  });

  $('btn-single').addEventListener('click', () => {
    unlockAudio();
    show('teams');
  });
  $('btn-tv').addEventListener('click', () => {
    unlockAudio();
    startTV();
  });
  $('btn-multi').addEventListener('click', () => {
    unlockAudio();
    show('servers');
  });
  $('btn-online').addEventListener('click', joinTypedRoom);
  $('btn-controls').addEventListener('click', () => openDialog('controls'));
  $('btn-about').addEventListener('click', () => openDialog('about'));
  $('btn-close').addEventListener('click', () => show('menu'));
  $('btn-resume').addEventListener('click', resumeGame);
  $('btn-quit').addEventListener('click', () => leaveGame());
  initSettings();
}
