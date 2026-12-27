// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// State shared by the whole client. Everything that only one module changes lives in that module.
import * as Sim from '../sim.js';

export const game = {
  time: 0, // seconds since the page opened, advanced by the frame loop
  // 'attract' (bots play behind the title screen), 'local' (against bots), 'tv' (GnuTV),
  // 'online' (on a server or in someone's hosted game) or 'host' (hosting a game here)
  mode: 'attract',
  mySlot: -1, // the player's own slot 0..3, or -1 when only watching
  state: Sim.createState(), // the simulation, when it runs in this browser
  view: null, // the snapshot that is on the screen
  paused: false,
  frozen: false, // the rink stands still at a faceoff until the 3-2-1 countdown says PUCK OFF
  replay: null, // the goal replay that is coming or playing, see replay.js
  socket: null, // the connection to a server or to a host
  roomCode: '',
  serverName: '',
};

export const teammateSlot = (slot) => slot ^ 1; // 0 and 1, 2 and 3

export const isNetGame = () => game.mode === 'online' || game.mode === 'host';

// The modes that stop for a countdown at every faceoff and have a real pause
export const isLocalGame = () => game.mode === 'local' || game.mode === 'tv';

export const isSpectacle = () => game.mode === 'attract';
