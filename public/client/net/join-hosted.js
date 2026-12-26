// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Joining a hosted game: set up a direct connection through the server list, then talk to the host
// over a data channel with the same messages as a server.
import * as Room from '../../room.js';
import * as Sim from '../../sim.js';
import { $ } from '../dom.js';
import { lookToSend } from '../own-player.js';
import { game } from '../state.js';
import { attachSocket, closeNet } from './online.js';
import { openPeer, openSignaling, sendJson } from './peer.js';

const CONNECT_TIMEOUT_MS = 15000;

const GAME_GONE = 'This game is not running any more.';
const HOST_CLOSED = 'The host closed the game.';
const HOST_LOST = 'Lost the connection to the host.';
const HOST_BLOCKED =
  'Could not connect to the host. Their network or yours blocks direct connections.';
const HOST_TIMEOUT = 'Could not connect to the host in time. Try again, or pick another game.';

// The connection to the host, dressed up as a WebSocket so that online.js can use it like one
function openHostSocket(gameId, name, password) {
  const socket = {
    readyState: WebSocket.CONNECTING,
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send(text) {
      if (channel && channel.readyState === 'open') {
        channel.send(text);
      }
    },
    close: () => finish(''),
  };
  const signaling = openSignaling('/join/' + encodeURIComponent(gameId));
  const peer = openPeer((data) => sendJson(signaling, { t: 'signal', data }));
  let channel = null;
  let hostGaveReason = false;

  const isOpen = () => socket.readyState === WebSocket.OPEN;

  function finish(reason) {
    if (socket.readyState === WebSocket.CLOSED) {
      return;
    }
    socket.readyState = WebSocket.CLOSED;
    signaling.close();
    peer.connection.close();
    // The host's own reason (wrong password, full) stays; otherwise say what happened here
    if (reason && !hostGaveReason) {
      socket.onmessage?.({ data: JSON.stringify({ t: 'error', text: reason }) });
    }
    socket.onclose?.();
  }

  peer.connection.ondatachannel = (e) => {
    channel = e.channel;
    channel.onopen = () => {
      socket.readyState = WebSocket.OPEN;
      sendJson(channel, {
        t: 'hello',
        v: Sim.PROTOCOL,
        name,
        pw: password,
        look: lookToSend(),
      });
      socket.onopen?.();
      signaling.close(); // the setup is done; the game runs over the channel
    };
    channel.onmessage = (message) => {
      if (Room.parseMessage(message.data)?.t === 'error') {
        hostGaveReason = true;
      }
      socket.onmessage?.(message);
    };
    channel.onclose = () => finish(HOST_CLOSED);
  };
  peer.connection.onconnectionstatechange = () => {
    if (peer.connection.connectionState === 'failed') {
      finish(isOpen() ? HOST_LOST : HOST_BLOCKED);
    }
  };
  signaling.onmessage = (e) => {
    const message = Room.parseMessage(e.data);
    if (message?.t === 'error') {
      finish(message.text || GAME_GONE);
    } else if (message?.t === 'signal') {
      peer.receive(message.data);
    }
  };
  signaling.onclose = () => {
    if (!isOpen()) {
      finish(GAME_GONE);
    }
  };
  setTimeout(() => {
    if (!isOpen()) {
      finish(HOST_TIMEOUT);
    }
  }, CONNECT_TIMEOUT_MS);
  return socket;
}

export function joinHosted(hostedGame, name, password) {
  closeNet();
  game.roomCode = hostedGame.id;
  $('status').textContent = 'Connecting to ' + hostedGame.name + '…';
  attachSocket(openHostSocket(hostedGame.id, name, password));
}
