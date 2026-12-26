# GnuHL server list

A Cloudflare Worker with a D1 database and a Durable Object. Game servers that have `publicUrl`
in their `server.config.json` announce themselves here once a minute, and the game's MULTIPLAYER
screen shows the list. It is also the meeting point for games hosted in a player's browser (HOST).

- `POST /announce` with `{"url": "wss://gnuhl.example.com"}`: the Worker reads that server's
  `/status` and lists it. Only `wss://` addresses on a domain are accepted, because the game on
  an HTTPS page can only connect to those.
- `GET /servers`: the servers that have announced themselves in the last 2.5 minutes, and the
  hosted games whose host is connected.
- `GET /host` (WebSocket): a browser hosts a game and gets a six-character code. While the host
  stays connected, the game is listed and the Worker passes it the players who want to join.
- `GET /join/<code>` (WebSocket): a browser asks to join a hosted game. The Worker only passes the
  WebRTC setup messages (offer, answer, ICE candidates) between it and the host; after that the
  game runs directly between the browsers. One Durable Object (`Game`) per hosted game does this.

## Deploying

```bash
cd master
npx wrangler login
npx wrangler d1 create gnuhl-servers        # put the database_id it prints into wrangler.toml
npx wrangler d1 execute gnuhl-servers --remote --file schema.sql
npx wrangler deploy
```

The deploy prints the Worker's address. It is set as `SERVER_LIST` in `public/client/net/peer.js` and
`serverList` in `server.js`.

To try it locally: `npx wrangler d1 execute gnuhl-servers --local --file schema.sql`, then
`npx wrangler dev`.
