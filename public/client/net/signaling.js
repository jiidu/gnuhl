// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Addresses for finding games and setting up direct connections.

// The host's browser runs a room (room.js, the same code as the server) and players connect to
// it directly over WebRTC. The server list's Worker only passes the connection setup messages.
export const SERVER_LIST = 'https://gnuhl-servers.jp-hakoluoto.workers.dev'; // master/ in the source

export const ICE = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

export const SIGNAL = SERVER_LIST.replace(/^http/, 'ws');
