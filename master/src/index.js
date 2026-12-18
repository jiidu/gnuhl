// GnuHL server list: game servers announce themselves here and browsers fetch the list.
//
//   POST /announce  {"url": "wss://gnuhl.example.com"}   a game server says it is up (every minute)
//   GET  /servers                                       the servers seen in the last few minutes
//
// The list never trusts what an announcement says about the server: it fetches the server's own
// /status and stores that. A server that stops announcing drops off the list.
//
// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).

const ALIVE = 150;         // seconds since the last announcement for a server to stay listed
const MIN_GAP = 20;        // announcements closer together than this are not checked again
const MAX_LISTED = 200;

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...CORS, ...extra } });

// Printable text only, trimmed to a length
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim().slice(0, n);
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(+v) || 0));

// Only secure WebSocket addresses on a host name, so the game on an HTTPS page can connect
function parseUrl(raw) {
  let u;
  try { u = new URL(String(raw)); } catch { return null; }
  if (u.protocol !== 'wss:' || u.username || u.password || u.search || u.hash) return null;
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)) return null;   // a domain, not an IP address
  if (u.pathname !== '/' && u.pathname !== '') return null;
  return { url: 'wss://' + u.host.toLowerCase(), status: 'https://' + u.host.toLowerCase() + '/status' };
}

async function announce(req, env) {
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Send JSON: {"url": "wss://your.server"}' }, 400); }
  const target = parseUrl(body && body.url);
  if (!target) return json({ error: 'url must be wss://<domain>[:port] with no path' }, 400);

  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare('SELECT last_seen FROM servers WHERE url = ?').bind(target.url).first();
  if (row && now - row.last_seen < MIN_GAP) return json({ ok: true, listed: true });

  // Ask the server itself
  let st;
  try {
    const r = await fetch(target.status, { headers: { 'User-Agent': 'gnuhl-server-list' }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    st = await r.json();
  } catch (e) {
    return json({ error: 'Could not read ' + target.status + ': ' + clean(e.message, 80) }, 502);
  }
  if (!st || typeof st.name !== 'string' || typeof st.version !== 'string' || !Number.isInteger(st.protocol)) {
    return json({ error: target.status + ' does not look like a GnuHL server' }, 502);
  }

  await env.DB.batch([
    env.DB.prepare(`INSERT INTO servers (url, name, motd, version, protocol, passworded, players, spectators, rooms, last_seen)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
      ON CONFLICT (url) DO UPDATE SET name = ?2, motd = ?3, version = ?4, protocol = ?5, passworded = ?6,
        players = ?7, spectators = ?8, rooms = ?9, last_seen = ?10`)
      .bind(target.url, clean(st.name, 32) || 'GnuHL server', clean(st.motd, 100), clean(st.version, 16), int(st.protocol, 1e6),
        st.passworded ? 1 : 0, int(st.players, 9999), int(st.spectators, 9999), int(st.rooms, 9999), now),
    env.DB.prepare('DELETE FROM servers WHERE last_seen < ?').bind(now - 86400),
  ]);
  return json({ ok: true, listed: true });
}

async function list(env) {
  const now = Math.floor(Date.now() / 1000);
  const { results } = await env.DB.prepare(
    `SELECT url, name, motd, version, protocol, passworded, players, spectators, rooms FROM servers
     WHERE last_seen >= ? ORDER BY players DESC, name LIMIT ?`).bind(now - ALIVE, MAX_LISTED).all();
  return json({ servers: results.map(s => ({ ...s, passworded: !!s.passworded })) }, 200, { 'Cache-Control': 'public, max-age=10' });
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (pathname === '/servers' && req.method === 'GET') return list(env);
    if (pathname === '/announce' && req.method === 'POST') return announce(req, env);
    if (pathname === '/') return json({ name: 'GnuHL server list', endpoints: ['GET /servers', 'POST /announce'] });
    return json({ error: 'Not found' }, 404);
  },
};
