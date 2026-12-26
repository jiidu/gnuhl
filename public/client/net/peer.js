// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Finding games and setting up the direct connections between browsers (WebRTC).
// The server list's Worker (master/ in the source) only passes the setup messages between the
// host and a joining player; the game itself then runs directly between them.

export const SERVER_LIST = 'https://gnuhl-servers.jp-hakoluoto.workers.dev';
const SIGNALING = SERVER_LIST.replace(/^http/, 'ws');
const ICE_SERVERS = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

export const openSignaling = (path) => new WebSocket(SIGNALING + path);

// The message as an object, or null when it is not JSON
export function parseMessage(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function sendJson(channel, message) {
  // A WebSocket says OPEN as a number, a data channel as a word
  if (channel && (channel.readyState === WebSocket.OPEN || channel.readyState === 'open')) {
    channel.send(JSON.stringify(message));
  }
}

// One end of a direct connection. sendSignal(data) takes the setup messages to the other end,
// receive(data) handles the ones that come from there.
export function openPeer(sendSignal) {
  const connection = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  // Candidates wait until the offer or the answer has gone, so the other end never gets them first
  let waitingCandidates = [];
  let jobs = Promise.resolve(); // setup messages are handled one at a time, in order

  connection.onicecandidate = ({ candidate }) => {
    if (!candidate) {
      return;
    }
    if (waitingCandidates) {
      waitingCandidates.push(candidate);
    } else {
      sendSignal({ ice: candidate });
    }
  };

  async function sendDescription(description) {
    await connection.setLocalDescription(description);
    sendSignal({ sdp: connection.localDescription });
    waitingCandidates.forEach((candidate) => sendSignal({ ice: candidate }));
    waitingCandidates = null;
  }

  async function handleSignal(data) {
    if (data?.sdp) {
      await connection.setRemoteDescription(data.sdp);
      if (data.sdp.type === 'offer') {
        await sendDescription(await connection.createAnswer());
      }
    } else if (data?.ice) {
      await connection.addIceCandidate(data.ice);
    }
  }

  return {
    connection,
    async offer() {
      const offered = jobs.then(async () => sendDescription(await connection.createOffer()));
      jobs = offered.catch(() => {});
      await offered;
    },
    receive(data) {
      // A bad message is skipped: the connection may still open without it
      jobs = jobs.then(() => handleSignal(data)).catch(() => {});
    },
  };
}
