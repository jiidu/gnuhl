// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The title screen, the pause menu and their settings.
import * as Room from '../../room.js';
import * as Sim from '../../sim.js';
import { soundOn, toggleSound, unlockAudio } from '../audio/context.js';
import { music } from '../audio/instruments.js';
import { menuMusic } from '../audio/music.js';
import { $ } from '../dom.js';
import { gnus, setGnus } from '../graphics/sprites.js';
import { startTV } from '../modes.js';
import { startOnline } from '../net/online.js';
import { game } from '../state.js';
import { leaveStats } from '../stats.js';
import { dialogBack, openDialog, show } from './screens.js';

export const nameIn = $('name');

const roomIn = $('room');

export const params = new URLSearchParams(location.search);

export const cleanName = () =>
  nameIn.value
    .trim()
    .replace(/[^A-Za-z0-9ÄÖäö\- ]/g, '')
    .slice(0, 12) || (nameIn.value = Room.animalName());

// Sound and music toggles (title footer and pause menu)
function syncToggles() {
  document.querySelectorAll('.snd').forEach((b) => {
    b.textContent = 'SOUND: ' + (soundOn ? 'ON' : 'OFF');
  });
  document.querySelectorAll('.mus').forEach((b) => {
    b.textContent = 'MUSIC: ' + (music.on ? 'ON' : 'OFF');
  });
  $('btn-look').textContent = 'PLAYERS: ' + (gnus ? 'GNUS' : 'HUMANS');
}

export function initTitle() {
  nameIn.value = Room.animalName();

  if (params.get('room')) {
    roomIn.value = params.get('room').toUpperCase().slice(0, 8);
  }

  // Title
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

  $('btn-controls').addEventListener('click', () => openDialog('controls', 'menu'));

  $('btn-about').addEventListener('click', () => openDialog('about', 'menu'));

  $('btn-close').addEventListener('click', () => show(dialogBack));

  $('btn-look').addEventListener('click', () => {
    setGnus(!gnus);
    syncToggles();
  });

  document.querySelectorAll('.snd').forEach((b) =>
    b.addEventListener('click', () => {
      toggleSound();
      syncToggles();
    }),
  );

  document.querySelectorAll('.mus').forEach((b) =>
    b.addEventListener('click', () => {
      unlockAudio();
      music.on = !music.on;
      syncToggles();
      menuMusic();
    }),
  );

  // Pause
  $('btn-resume').addEventListener('click', () => {
    show('');
    game.paused = false;
  });

  $('btn-quit').addEventListener('click', () => leaveStats());

  // Online play stays reachable for testing (?room=CODE&online=1), hidden from the menu for now
  $('btn-online').addEventListener('click', () => {
    unlockAudio();
    let code = roomIn.value
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);
    if (!code) {
      code = Math.random().toString(36).slice(2, 6).toUpperCase();
      roomIn.value = code;
    }
    startOnline(cleanName(), code);
  });

  // Version shown on the title screen and in About (from sim.js, the same file the server uses)
  document.querySelectorAll('.ver').forEach((el) => {
    el.textContent = 'v' + Sim.VERSION;
  });
}
