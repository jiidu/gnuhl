// GnuHL server list: game servers announce themselves here and browsers fetch the list.
// It is also the meeting point for games hosted in a player's browser (HOST).
//
//   POST /announce  {"url": "wss://gnuhl.example.com"}   a game server says it is up (every minute)
//   GET  /servers                                       servers and hosted games that are up
//   GET  /host?name=&version=&protocol=&pw=1 (WebSocket) a browser hosts a game; it gets a code
//   GET  /join/<code> (WebSocket)                       a browser asks to join a hosted game
//
// The list never trusts what an announcement says about the server: it fetches the server's own
// /status and stores that. A server that stops announcing drops off the list.
//
// A hosted game is one Durable Object (Game). It only passes the WebRTC setup messages between
// the host and each joining player; the game itself then runs directly between the browsers.
//
// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).

const ALIVE = 150; // seconds since the last announcement for a server to stay listed
const MIN_GAP = 20; // announcements closer together than this are not checked again
const MAX_LISTED = 200;

import { DurableObject } from 'cloudflare:workers';

const GAME_ALIVE = 90; // a hosted game sends its player count every 30 s
const MAX_JOINING = 12; // players setting up a connection to one hosted game at the same time
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS, ...extra },
  });

// Printable text only, trimmed to a length
const clean = (s, n) =>
  String(s ?? '')
    // eslint-disable-next-line no-control-regex -- taking the control characters out is the point
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .trim()
    .slice(0, n);
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(+v) || 0));

// Only secure WebSocket addresses on a host name, so the game on an HTTPS page can connect
function parseUrl(raw) {
  let u;
  try {
    u = new URL(String(raw));
  } catch {
    return null;
  }
  if (u.protocol !== 'wss:' || u.username || u.password || u.search || u.hash) {
    return null;
  }
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)) {
    return null;
  } // a domain, not an IP address
  if (u.pathname !== '/' && u.pathname !== '') {
    return null;
  }
  return {
    url: 'wss://' + u.host.toLowerCase(),
    status: 'https://' + u.host.toLowerCase() + '/status',
  };
}

async function announce(req, env) {
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Send JSON: {"url": "wss://your.server"}' }, 400);
  }
  const target = parseUrl(body && body.url);
  if (!target) {
    return json({ error: 'url must be wss://<domain>[:port] with no path' }, 400);
  }

  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare('SELECT last_seen FROM servers WHERE url = ?')
    .bind(target.url)
    .first();
  if (row && now - row.last_seen < MIN_GAP) {
    return json({ ok: true, listed: true });
  }

  // Ask the server itself
  let st;
  try {
    const r = await fetch(target.status, {
      headers: { 'User-Agent': 'gnuhl-server-list' },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) {
      throw new Error('HTTP ' + r.status);
    }
    st = await r.json();
  } catch (e) {
    return json({ error: 'Could not read ' + target.status + ': ' + clean(e.message, 80) }, 502);
  }
  if (
    !st ||
    typeof st.name !== 'string' ||
    typeof st.version !== 'string' ||
    !Number.isInteger(st.protocol)
  ) {
    return json({ error: target.status + ' does not look like a GnuHL server' }, 502);
  }

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO servers (url, name, motd, version, protocol, passworded, players, spectators, rooms, last_seen)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
      ON CONFLICT (url) DO UPDATE SET name = ?2, motd = ?3, version = ?4, protocol = ?5, passworded = ?6,
        players = ?7, spectators = ?8, rooms = ?9, last_seen = ?10`,
    ).bind(
      target.url,
      clean(st.name, 32) || 'GnuHL server',
      clean(st.motd, 100),
      clean(st.version, 16),
      int(st.protocol, 1e6),
      st.passworded ? 1 : 0,
      int(st.players, 9999),
      int(st.spectators, 9999),
      int(st.rooms, 9999),
      now,
    ),
    env.DB.prepare('DELETE FROM servers WHERE last_seen < ?').bind(now - 86400),
  ]);
  return json({ ok: true, listed: true });
}

async function list(env) {
  const now = Math.floor(Date.now() / 1000);
  const [servers, games] = await env.DB.batch([
    env.DB.prepare(
      `SELECT url, name, motd, version, protocol, passworded, players, spectators, rooms FROM servers
      WHERE last_seen >= ? ORDER BY players DESC, name LIMIT ?`,
    ).bind(now - ALIVE, MAX_LISTED),
    env.DB.prepare(
      `SELECT id, name, version, protocol, passworded, players, spectators FROM games
      WHERE last_seen >= ? ORDER BY players DESC, name LIMIT ?`,
    ).bind(now - GAME_ALIVE, MAX_LISTED),
  ]);
  return json(
    {
      servers: servers.results.map((s) => ({ ...s, passworded: !!s.passworded })),
      games: games.results.map((g) => ({ ...g, passworded: !!g.passworded })),
    },
    200,
    { 'Cache-Control': 'public, max-age=5' },
  );
}

// A browser hosts a game: give it a fresh code and hand the WebSocket to that game's object
function host(req, env, url) {
  if (req.headers.get('Upgrade') !== 'websocket') {
    return json({ error: 'Expected a WebSocket' }, 426);
  }
  let code = '';
  for (const b of crypto.getRandomValues(new Uint8Array(6))) {
    code += CODE_CHARS[b % CODE_CHARS.length];
  }
  const q = new URLSearchParams({
    role: 'host',
    code,
    name: clean(url.searchParams.get('name'), 32) || 'GnuHL game',
    version: clean(url.searchParams.get('version'), 16),
    protocol: String(int(url.searchParams.get('protocol'), 1e6)),
    pw: url.searchParams.get('pw') === '1' ? '1' : '0',
  });
  return env.GAMES.get(env.GAMES.idFromName(code)).fetch(new Request('https://game/?' + q, req));
}

function join(req, env, code) {
  if (req.headers.get('Upgrade') !== 'websocket') {
    return json({ error: 'Expected a WebSocket' }, 426);
  }
  code = code.toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    return json({ error: 'No such game' }, 404);
  }
  return env.GAMES.get(env.GAMES.idFromName(code)).fetch(
    new Request('https://game/?role=peer', req),
  );
}

export class Game extends DurableObject {
  async fetch(req) {
    const q = new URL(req.url).searchParams;
    const [client, server] = Object.values(new WebSocketPair());
    const host = this.ctx.getWebSockets('host')[0];
    if (q.get('role') === 'host') {
      if (host) {
        return json({ error: 'Code in use' }, 409);
      }
      const info = {
        code: q.get('code'),
        name: q.get('name'),
        version: q.get('version'),
        protocol: +q.get('protocol'),
        passworded: q.get('pw') === '1',
      };
      await this.ctx.storage.put('info', info);
      this.ctx.acceptWebSocket(server, ['host']);
      server.serializeAttachment({ role: 'host', written: Math.floor(Date.now() / 1000) });
      await this.list(info, 1, 0);
      server.send(JSON.stringify({ t: 'hosted', code: info.code }));
    } else {
      this.ctx.acceptWebSocket(server, ['peer']);
      if (!host || this.ctx.getWebSockets('peer').length > MAX_JOINING) {
        server.send(
          JSON.stringify({
            t: 'error',
            text: host
              ? 'Too many players are joining right now. Try again.'
              : 'This game is not running any more.',
          }),
        );
        server.close(4004, 'no game');
      } else {
        const peer = crypto.randomUUID().slice(0, 8);
        server.serializeAttachment({ role: 'peer', peer });
        host.send(JSON.stringify({ t: 'peer', peer }));
      }
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > 16384) {
      return;
    }
    let m;
    try {
      m = JSON.parse(text);
    } catch {
      return;
    }
    const a = ws.deserializeAttachment() || {};
    if (a.role === 'host') {
      if (m.t === 'signal' && typeof m.peer === 'string') {
        const p = this.peer(m.peer);
        if (p) {
          p.send(JSON.stringify({ t: 'signal', data: m.data }));
        }
      } else if (m.t === 'info') {
        const now = Math.floor(Date.now() / 1000);
        if (now - a.written < 25) {
          return;
        }
        a.written = now;
        ws.serializeAttachment(a);
        await this.list(
          await this.ctx.storage.get('info'),
          int(m.players, 4),
          int(m.spectators, 99),
        );
      }
    } else if (a.role === 'peer' && m.t === 'signal') {
      const h = this.ctx.getWebSockets('host')[0];
      if (h) {
        h.send(JSON.stringify({ t: 'signal', peer: a.peer, data: m.data }));
      }
    }
  }

  async webSocketClose(ws) {
    const a = ws.deserializeAttachment() || {};
    try {
      ws.close();
    } catch {
      // the other side had already closed it
    }
    if (a.role === 'host') {
      const info = await this.ctx.storage.get('info');
      if (info) {
        await this.env.DB.prepare('DELETE FROM games WHERE id = ?').bind(info.code).run();
      }
      for (const p of this.ctx.getWebSockets('peer')) {
        try {
          p.close(4004, 'host left');
        } catch {
          // this player had already left
        }
      }
    } else if (a.role === 'peer') {
      const h = this.ctx.getWebSockets('host')[0];
      if (h) {
        h.send(JSON.stringify({ t: 'peer-left', peer: a.peer }));
      }
    }
  }

  async webSocketError(ws) {
    return this.webSocketClose(ws);
  }

  peer(id) {
    return this.ctx
      .getWebSockets('peer')
      .find((p) => (p.deserializeAttachment() || {}).peer === id);
  }

  async list(info, players, spectators) {
    const now = Math.floor(Date.now() / 1000);
    await this.env.DB.batch([
      this.env.DB.prepare(
        `INSERT INTO games (id, name, version, protocol, passworded, players, spectators, last_seen)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
        ON CONFLICT (id) DO UPDATE SET players = ?6, spectators = ?7, last_seen = ?8`,
      ).bind(
        info.code,
        info.name,
        info.version,
        info.protocol,
        info.passworded ? 1 : 0,
        players,
        spectators,
        now,
      ),
      this.env.DB.prepare('DELETE FROM games WHERE last_seen < ?').bind(now - 86400),
    ]);
  }
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }
    if (pathname === '/servers' && req.method === 'GET') {
      return list(env);
    }
    if (pathname === '/announce' && req.method === 'POST') {
      return announce(req, env);
    }
    if (pathname === '/host') {
      return host(req, env, new URL(req.url));
    }
    if (pathname.startsWith('/join/')) {
      return join(req, env, pathname.slice(6));
    }
    if (pathname === '/') {
      return json({
        name: 'GnuHL server list',
        endpoints: [
          'GET /servers',
          'POST /announce',
          'GET /host (WebSocket)',
          'GET /join/<code> (WebSocket)',
        ],
      });
    }
    return json({ error: 'Not found' }, 404);
  },
};
