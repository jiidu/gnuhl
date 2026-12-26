// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Joining a hosted game.
import * as Sim from '../../sim.js';
import { hud } from '../hud.js';
import { attachNet, closeNet } from './online.js';
import { ICE, SIGNAL } from './signaling.js';

// Joining a hosted game: set up WebRTC through the Worker, then talk over the data channel with
// the same messages as a server. The returned object looks like a WebSocket to attachNet.
export function joinHosted(game, name, pw) {
  closeNet();
  game.roomCode = game.id;
  hud.status.textContent = 'Connecting to ' + game.name + '…';
  const sock = { readyState: 0, onopen: null, onmessage: null, onerror: null, onclose: null };
  const pc = new RTCPeerConnection({ iceServers: ICE });
  const sig = new WebSocket(SIGNAL + '/join/' + encodeURIComponent(game.id));
  let ch = null;
  let done = false;
  let q = Promise.resolve();
  let held = [];
  let told = false;
  const finish = (why) => {
    if (done) {
      return;
    }
    done = true;
    try {
      sig.close();
    } catch (e) {}
    try {
      pc.close();
    } catch (e) {}
    sock.readyState = 3;
    // The host's own reason (wrong password, full) stays; otherwise say what happened here
    if (why && !told && sock.onmessage) {
      sock.onmessage({ data: JSON.stringify({ t: 'error', text: why }) });
    }
    if (sock.onclose) {
      sock.onclose();
    }
  };
  sock.send = (t) => {
    if (ch && ch.readyState === 'open') {
      ch.send(t);
    }
  };
  sock.close = () => finish('');
  // Candidates wait until the answer has gone, so the host never gets them first
  const ice = (c) => {
    if (sig.readyState === 1) {
      sig.send(JSON.stringify({ t: 'signal', data: { ice: c } }));
    }
  };
  pc.onicecandidate = (e) => {
    if (e.candidate) {
      held ? held.push(e.candidate) : ice(e.candidate);
    }
  };
  pc.ondatachannel = (e) => {
    ch = e.channel;
    ch.onopen = () => {
      sock.readyState = 1;
      ch.send(JSON.stringify({ t: 'hello', v: Sim.PROTOCOL, name, pw }));
      if (sock.onopen) {
        sock.onopen();
      }
      try {
        sig.close();
      } catch (err) {} // the setup is done; the game runs over the channel
    };
    ch.onmessage = (ev) => {
      if (/^\{"t":"error"/.test(ev.data)) {
        told = true;
      }
      if (sock.onmessage) {
        sock.onmessage(ev);
      }
    };
    ch.onclose = () => finish('The host closed the game.');
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') {
      finish(
        sock.readyState === 1
          ? 'Lost the connection to the host.'
          : 'Could not connect to the host. Their network or yours blocks direct connections.',
      );
    }
  };
  sig.onmessage = (ev) => {
    let m;
    try {
      m = JSON.parse(ev.data);
    } catch (e) {
      return;
    }
    if (m.t === 'error') {
      finish(m.text || 'This game is not running any more.');
    } else if (m.t === 'signal') {
      q = q
        .then(async () => {
          const d = m.data || {};
          if (d.sdp) {
            await pc.setRemoteDescription(d.sdp);
            await pc.setLocalDescription(await pc.createAnswer());
            sig.send(JSON.stringify({ t: 'signal', data: { sdp: pc.localDescription } }));
            held.forEach(ice);
            held = null;
          } else if (d.ice) {
            await pc.addIceCandidate(d.ice);
          }
        })
        .catch(() => {});
    }
  };
  sig.onclose = () => {
    if (sock.readyState !== 1) {
      finish('This game is not running any more.');
    }
  };
  setTimeout(() => {
    if (sock.readyState !== 1) {
      finish('Could not connect to the host in time. Try again, or pick another game.');
    }
  }, 15000);
  game.ws = sock;
  attachNet(false, game.id);
}
