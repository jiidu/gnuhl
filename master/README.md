# GnuHL server list

A Cloudflare Worker with a D1 database. Game servers that have `publicUrl` in their
`server.config.json` announce themselves here once a minute, and the game's MULTIPLAYER screen
shows the list.

- `POST /announce` with `{"url": "wss://gnuhl.example.com"}`: the Worker reads that server's
  `/status` and lists it. Only `wss://` addresses on a domain are accepted, because the game on
  an HTTPS page can only connect to those.
- `GET /servers`: the servers that have announced themselves in the last 2.5 minutes.

## Deploying

```bash
cd master
npx wrangler login
npx wrangler d1 create gnuhl-servers        # put the database_id it prints into wrangler.toml
npx wrangler d1 execute gnuhl-servers --remote --file schema.sql
npx wrangler deploy
```

The deploy prints the Worker's address. It is set as `SERVER_LIST` in `public/game.js` and
`serverList` in `server.js`.

To try it locally: `npx wrangler d1 execute gnuhl-servers --local --file schema.sql`, then
`npx wrangler dev`.
