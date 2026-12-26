// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The multiplayer screen: finding, joining and hosting games. Game servers announce themselves to
// the list (master/ in the source), and games hosted in a player's browser are there too. The
// server this page came from is shown as well when a GnuHL server served the page.
import * as Room from '../../room.js';
import * as Sim from '../../sim.js';
import { unlockAudio } from '../audio/context.js';
import { $, escapeHtml } from '../dom.js';
import { startHost } from '../net/host.js';
import { joinHosted } from '../net/join-hosted.js';
import { ownServer, startOnline } from '../net/online.js';
import { SERVER_LIST } from '../net/peer.js';
import { show } from './screens.js';
import { chosenName } from './title.js';

const LIST_TIMEOUT_MS = 6000;
const STATUS_TIMEOUT_MS = 4000;
const NO_ANSWER = -2; // as a ping; -1 = not measured yet

const NO_GAMES = 'NO GAMES RIGHT NOW. PRESS HOST TO START ONE FOR YOUR FRIENDS.';
const LIST_UNREACHABLE = 'COULD NOT REACH THE SERVER LIST. CHECK YOUR CONNECTION AND TRY AGAIN.';

let rows = []; // the servers and games on the screen
let picked = -1; // index of the picked row
let refreshCount = 0; // answers that belong to an earlier refresh are ignored

function showMessage(text) {
  $('srv-msg').textContent = text;
}

// ---- Finding games ----

async function fetchJson(url, timeout) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(timeout) });
  if (!response.ok) {
    throw new Error('HTTP ' + response.status);
  }
  return response.json();
}

// Asks a server for its /status. Returns null when it does not answer.
async function probe(statusUrl) {
  try {
    // The first request sets up the connection, so only the second one tells the ping
    await fetchJson(statusUrl, STATUS_TIMEOUT_MS);
    const startedAt = performance.now();
    const status = await fetchJson(statusUrl, STATUS_TIMEOUT_MS);
    return { status, ping: Math.round(performance.now() - startedAt) };
  } catch {
    return null;
  }
}

function addRow(row) {
  if (!rows.some((other) => other.url === row.url)) {
    rows.push(row);
    drawRows();
  }
}

async function findOwnServer(isCurrent) {
  if (!location.protocol.startsWith('http')) {
    return;
  }
  const answer = await probe(location.origin + '/status');
  if (isCurrent() && answer?.status.name) {
    addRow({ ...answer.status, url: ownServer(), isHere: true, ping: answer.ping });
  }
}

async function measureServer(row, isCurrent) {
  const answer = await probe(row.url.replace(/^ws/, 'http') + '/status');
  if (!isCurrent()) {
    return;
  }
  row.ping = answer ? answer.ping : NO_ANSWER;
  if (answer) {
    row.players = answer.status.players;
    row.passworded = !!answer.status.passworded;
  }
  drawRows();
}

// An HTTPS page can only reach wss:// addresses
const isReachable = (server) => location.protocol !== 'https:' || server.url.startsWith('wss:');

async function findListedGames(isCurrent) {
  const list = await fetchJson(SERVER_LIST + '/servers', LIST_TIMEOUT_MS);
  if (!isCurrent()) {
    return;
  }
  // Games hosted in a player's browser first: they are the usual way to play with friends
  for (const hosted of list.games || []) {
    addRow({ ...hosted, url: 'game:' + hosted.id, isHosted: true });
  }
  for (const server of list.servers || []) {
    if (isReachable(server) && server.url !== ownServer()) {
      const row = { ...server, ping: -1 };
      addRow(row);
      measureServer(row, isCurrent);
    }
  }
}

export async function refreshServers() {
  refreshCount++;
  const thisRefresh = refreshCount;
  const isCurrent = () => thisRefresh === refreshCount;
  rows = [];
  picked = -1;
  drawRows();
  showFields();
  showMessage('LOOKING FOR GAMES…');
  const [, list] = await Promise.allSettled([findOwnServer(isCurrent), findListedGames(isCurrent)]);
  if (!isCurrent()) {
    return;
  }
  if (rows.length) {
    showMessage('');
    if (picked < 0) {
      pickRow(0);
    }
  } else {
    showMessage(list.status === 'fulfilled' ? NO_GAMES : LIST_UNREACHABLE);
  }
}

// ---- The list ----

const isPlayable = (row) => row.protocol === Sim.PROTOCOL;

function describePing(ping) {
  if (ping === NO_ANSWER) {
    return 'NO ANSWER';
  }
  return ping >= 0 ? ping + ' MS' : '…';
}

function describeRow(row) {
  if (!isPlayable(row)) {
    return 'OTHER VERSION';
  }
  const players = Math.floor(Number(row.players) || 0) + (row.isHosted ? '/4' : '');
  const parts = [`${players} PLAYING`, row.isHosted ? 'CODE ' + row.id : describePing(row.ping)];
  if (row.passworded) {
    parts.push('PASSWORD');
  }
  return parts.join(' · ');
}

function rowHtml(row, index) {
  const name = escapeHtml(row.isHere ? row.name + ' (THIS SITE)' : row.name);
  const motd = row.motd ? `<span class="motd">${escapeHtml(row.motd)}</span>` : '';
  const pickedClass = index === picked ? ' picked' : '';
  const disabled = isPlayable(row) ? '' : ' aria-disabled="true"';
  return (
    `<button class="opt srv${pickedClass}" data-i="${index}"${disabled}>` +
    `<span>${name}${motd}</span><span class="meta">${escapeHtml(describeRow(row))}</span></button>`
  );
}

function drawRows() {
  $('srv-list').innerHTML = rows.map(rowHtml).join('');
}

// The room only for a server (a hosted game is one room), the password only when it is needed
function showFields() {
  const row = rows[picked];
  $('mp-room-row').hidden = !row || !!row.isHosted;
  $('mp-pw-row').hidden = !row || !row.passworded;
}

function pickRow(index) {
  if (rows[index] && isPlayable(rows[index])) {
    picked = index;
    drawRows();
    showFields();
  }
}

// ---- Joining and hosting ----

function takeName() {
  $('name').value = $('mp-name').value;
  return chosenName();
}

function joinPicked() {
  const row = rows[picked];
  if (!row) {
    showMessage('PICK A GAME FROM THE LIST FIRST.');
    return;
  }
  unlockAudio();
  const name = takeName();
  const password = row.passworded ? $('mp-pw').value : '';
  if (row.isHosted) {
    joinHosted(row, name, password);
  } else {
    const room = Room.cleanCode($('mp-room').value) || 'PUBLIC';
    startOnline({ name, room, server: row.isHere ? null : row.url, password });
  }
}

// This browser runs the game; the password is optional
function hostGame() {
  if (typeof RTCPeerConnection === 'undefined') {
    showMessage('THIS BROWSER CANNOT HOST GAMES.');
    return;
  }
  unlockAudio();
  const name = takeName();
  startHost(name, name.toUpperCase() + "'S GAME", $('mp-hpw').value);
}

export function initServerList() {
  $('srv-list').addEventListener('click', (e) => {
    const button = e.target.closest('.srv');
    if (!button) {
      return;
    }
    const index = Number(button.dataset.i);
    if (index === picked) {
      joinPicked(); // a second click on the same row
    } else {
      pickRow(index);
    }
  });
  $('btn-srv-back').addEventListener('click', () => show('menu'));
  $('btn-srv-refresh').addEventListener('click', refreshServers);
  $('btn-srv-join').addEventListener('click', joinPicked);
  $('btn-srv-host').addEventListener('click', hostGame);
}
