// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// State shared by the whole client. Everything that only one module changes lives in that module.
import * as Sim from '../sim.js';
import { blankStats } from './stats.js';

export const game = {
  time: 0, // seconds since the page opened, advanced by the frame loop
  lastView: null,
  stats: blankStats(),
  statsAt: -1,
  statsAuto: 0,
  overInfo: null,
  mode: 'attract',
  mySlot: -1,
  state: Sim.createState(),
  paused: false,
  // hold: the rink is frozen at a faceoff until the 3-2-1 countdown says PUCK OFF. foDone: this faceoff has had its countdown.
  hold: false,
  foDone: false,
  tvBack: null,
  ws: null,
  roomCode: '',
  serverName: '',
  replay: null,
  acc: 0,
  prevSnap: null,
  curSnap: null,
};
