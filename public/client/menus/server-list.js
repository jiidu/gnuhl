// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The multiplayer screen: finding, joining and hosting games.
import * as Sim from '../../sim.js';
import { unlockAudio } from '../audio/context.js';
import { $, esc } from '../dom.js';
import { startHost } from '../net/host.js';
import { joinHosted } from '../net/join-hosted.js';
import { startOnline } from '../net/online.js';
import { SERVER_LIST } from '../net/signaling.js';
import { show } from './screens.js';
import { cleanName, nameIn } from './title.js';

// Game servers announce themselves to the list (master/ in the source); the server this page
// came from is shown first when the page was served by a GnuHL server.
let srvs = [];

let srvPick = -1;

let srvGen = 0;

const srvMsg = (t) => {
  $('srv-msg').textContent = t;
};

async function probe(url) {
  // Ask a server for its /status; the second request's time is the ping (the first sets up the connection)
  let st = null;
  let ms = -1;
  for (let k = 0; k < 2; k++) {
    const t0 = performance.now();
    try {
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
      if (!r.ok) {
        return null;
      }
      st = await r.json();
      ms = Math.round(performance.now() - t0);
    } catch (e) {
      return st ? { st, ms } : null;
    }
  }
  return { st, ms };
}

const statusUrl = (wsUrl) => wsUrl.replace(/^ws/, 'http') + '/status';

export async function refreshServers() {
  const gen = ++srvGen;
  srvs = [];
  srvPick = -1;
  drawServers();
  srvFields();
  srvMsg('LOOKING FOR GAMES…');
  const add = (s) => {
    if (gen === srvGen && !srvs.some((o) => o.url === s.url)) {
      srvs.push(s);
      drawServers();
    }
  };
  const here = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
  const jobs = [];
  if (location.protocol.startsWith('http')) {
    jobs.push(
      probe(location.origin + '/status').then((p) => {
        if (p && p.st && p.st.name) {
          add({ ...p.st, url: here, here: true, ping: p.ms });
        }
      }),
    );
  }
  let listOk = true;
  jobs.push(
    fetch(SERVER_LIST + '/servers', { cache: 'no-store', signal: AbortSignal.timeout(6000) })
      .then((r) => r.json())
      .then((d) => {
        // Games hosted in a player's browser first: they are the usual way to play with friends
        for (const g of d.games || []) {
          add({ ...g, url: 'game:' + g.id, game: true });
        }
        for (const s of d.servers || []) {
          if (location.protocol === 'https:' && !s.url.startsWith('wss:')) {
            continue;
          } // an HTTPS page can only reach wss://
          if (s.url === here) {
            continue;
          }
          const row = { ...s, ping: -1 };
          add(row);
          probe(statusUrl(s.url)).then((p) => {
            if (gen !== srvGen) {
              return;
            }
            row.ping = p ? p.ms : -2;
            if (p && p.st) {
              Object.assign(row, { players: p.st.players, passworded: !!p.st.passworded });
            }
            drawServers();
          });
        }
      })
      .catch(() => {
        listOk = false;
      }),
  );
  await Promise.all(jobs);
  if (gen !== srvGen) {
    return;
  }
  srvMsg(
    srvs.length
      ? ''
      : listOk
        ? 'NO GAMES RIGHT NOW. PRESS HOST TO START ONE FOR YOUR FRIENDS.'
        : 'COULD NOT REACH THE SERVER LIST. CHECK YOUR CONNECTION AND TRY AGAIN.',
  );
  if (srvPick < 0 && srvs.length) {
    pickServer(0, false);
  }
}

function drawServers() {
  $('srv-list').innerHTML = srvs
    .map((s, i) => {
      const other = s.protocol !== Sim.PROTOCOL;
      const ping = s.game
        ? 'CODE ' + s.id
        : s.ping >= 0
          ? s.ping + ' MS'
          : s.ping === -2
            ? 'NO ANSWER'
            : '…';
      const meta = other
        ? 'OTHER VERSION'
        : (s.players | 0) +
          (s.game ? '/4' : '') +
          ' PLAYING · ' +
          ping +
          (s.passworded ? ' · PASSWORD' : '');
      return (
        `<button class="opt srv${i === srvPick ? ' picked' : ''}" data-i="${i}"${other ? ' aria-disabled="true"' : ''}><span>${esc(s.here ? s.name + ' (THIS SITE)' : s.name)}` +
        (s.motd ? `<span class="motd">${esc(s.motd)}</span>` : '') +
        `</span><span class="meta">${meta}</span></button>`
      );
    })
    .join('');
}

function pickServer(i, join) {
  const s = srvs[i];
  if (!s || s.protocol !== Sim.PROTOCOL) {
    return;
  }
  if (join && i === srvPick) {
    joinServer();
    return;
  }
  srvPick = i;
  drawServers();
  srvFields();
}

// Room only for a server (a hosted game is one room); password only when the pick needs one
function srvFields() {
  const s = srvs[srvPick];
  $('mp-room-row').hidden = !s || !!s.game;
  $('mp-pw-row').hidden = !s || !s.passworded;
}

function joinServer() {
  const s = srvs[srvPick];
  if (!s) {
    srvMsg('PICK A GAME FROM THE LIST FIRST.');
    return;
  }
  const room =
    $('mp-room')
      .value.trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8) || 'PUBLIC';
  nameIn.value = $('mp-name').value;
  unlockAudio();
  if (s.game) {
    joinHosted(s, cleanName(), s.passworded ? $('mp-pw').value : '');
  } else {
    startOnline(cleanName(), room, s.here ? null : s.url, s.passworded ? $('mp-pw').value : '');
  }
}

// HOST: this browser runs the game; the password is optional
function hostGame() {
  if (typeof RTCPeerConnection === 'undefined') {
    srvMsg('THIS BROWSER CANNOT HOST GAMES.');
    return;
  }
  nameIn.value = $('mp-name').value;
  unlockAudio();
  const name = cleanName();
  startHost(name, name.toUpperCase() + "'S GAME", $('mp-hpw').value);
}

export function initServerList() {
  $('srv-list').addEventListener('click', (e) => {
    const b = e.target.closest('.srv');
    if (b) {
      pickServer(+b.dataset.i, true);
    }
  });

  $('btn-srv-back').addEventListener('click', () => show('menu'));

  $('btn-srv-refresh').addEventListener('click', () => refreshServers());

  $('btn-srv-join').addEventListener('click', () => joinServer());

  $('btn-srv-host').addEventListener('click', () => hostGame());
}
