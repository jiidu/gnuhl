<p align="center"><img src="docs/logo.png" width="180" alt="GnuHL"></p>

# GnuHL

<h2 align="center"><a href="https://jiidu.github.io/gnuhl/">▶ Play now: jiidu.github.io/gnuhl</a></h2>

> [!IMPORTANT]
> **GnuHL plays best on a computer with a keyboard and a mouse** (a gamepad works too).
> Touch controls for phones and tablets are a work in progress: you can play, but it is not the
> best experience yet.

**Open source hockey.** Slow, heavy, violent 2-on-2 hockey in the browser with NES/16-bit pixel art.
First to three goals wins. The game is about the feel: beautiful goals, dekes, saucer passes, tip-ins,
big saves and bone-crushing hits. The players are gnus in six fur colours ("Players: humans" on the
title screen switches to human players), and penguins play for the teams with a bird or wings in their
name or logo, like the Pittsburgh Tux. Goalies are AI-controlled and empty slots are filled with bots.

More games by me: [Jiidu's Workshop](https://jiidu.github.io/workshop/#games).

<p align="center"><img src="docs/gameplay.png" width="60%" alt="Gameplay: gnus on the ice in GnuTV"> <img src="docs/title.png" width="35%" alt="Title screen"></p>

> Early prototype. Single player, GnuTV and multiplayer work. Multiplayer has so far been tested
> between browsers on one computer, not yet between players on different networks.

## Running

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm start
```

Open **http://localhost:3000**.

- **Single player**: pick your team and the opponent from 32 teams; you and a bot teammate play two bots.
- **Story**: win the Golden Horn. Eight games against better and better teams; a lost game can be played
  again, and your progress is remembered in the browser.
- **GnuTV**: watch a game between two random teams where every player is a bot.
- **Multiplayer**: host a game for your friends in your browser tab, or join one from the list.
  See [Playing with friends](#playing-with-friends).

**My players** on the title screen has your own character and your bot teammate: gnu, human or penguin,
the colour of the skin, fur or feathers, the stick, the tape on its blade, the number and the name.
They are remembered in the browser. In multiplayer the others see your own character too.

**His tactics** on the same screen tells the teammate how to play in single player and in the story:

- how often he passes to you, shoots and hits
- a set play for the attacking zone: point shot, tip-in, screen, cross-ice, give and go, or free play
- or a play of your own: where he goes when you have the puck, when you take it deep and when he has
  passed it back (blue line, slot, far side, boards, back door, or the front of the net for a tip or a
  screen), and what he does with the puck (his own call, pass back, shoot, or drive the net)

You can also change them in the middle of a game: **Esc**, then **My players**.

`npm run build` makes a single-file version, `dist/gnuhl.html`, that works without a server (bots only).
Teams use real city names with made-up nicknames and their colours only. GnuHL is not affiliated
with any league or team.

## Playing with friends

Nothing to install and no ports to open: the game runs in the host's browser tab, and the others
connect to it directly (WebRTC).

**Host a game**

1. Open [jiidu.github.io/gnuhl](https://jiidu.github.io/gnuhl/) and choose **MULTIPLAYER**.
2. Type your name, and a password if you want to keep strangers out.
3. Press **HOST**. The game starts at once with bots in the empty places, and its code is shown at the top.
4. **Keep the tab open.** Closing it ends the game for everyone.

**Join a game**

1. Choose **MULTIPLAYER** and type your name.
2. Pick the game from the list (it shows the host's name and the code), type the password if it
   has one, and press **JOIN**.
3. You take a bot's place right away. The places fill home, away, home, away. A fifth player
   watches and takes the next place that frees up.

Everyone needs the same version of the game: reload the page if the list says OTHER VERSION.
If you cannot get in ("Could not connect to the host"), your network or the host's blocks direct
connections. This happens on some workplace and mobile networks. Try another network, or let
someone else host.

## Controls

| | |
|---|---|
| **WASD / arrows** | Skate. |
| **Mouse** | Move the stick and aim; the puck follows the blade. A quick sweep is a deke. |
| **Left button** | The one button. With the puck, aimed with the mouse: short tap = pass along the ice, a bit longer = shot (a saucer pass when aimed at a teammate), long = slapshot. Without it: a dash, once a second, with the stick out; a dash into an opponent (or a head-on crash) is a body check. |
| **Enter / click** | Skip a goal replay. |
| **Esc** | Menu. |
| **Gamepad** | Left stick skates, right stick moves the stick, RT = the button. |

**Touch screens** (work in progress): hold the phone sideways. Left thumb anywhere on the left half
skates. Right thumb on the right half moves the stick: flick towards the goal for a wrist shot, pull
back first and then flick for a slapshot. **A** = the button, **II** = pause.

**Scoring.** A plain shot the goalie sees is nearly always saved. Goals come from a dangle (deke the
goalie and shoot where he left), a tip-in, a one-timer off a cross-ice pass, or a shot through a
screen in front of him. Unless you give it other
[tactics](#running), your bot teammate decides itself when to pass: get open and it finds you. It goes to the blue line when you carry the puck in: pass it back and go to
the net, where your stick is down for the tip by itself. It often waits for you to get there.

## Features

- **Hits** shake the screen, knock out teeth, give black eyes and send helmets flying.
- **Goals** light the lamp, blow the horn and get a slow-motion replay. Every faceoff starts with 3-2-1 PUCK OFF!
- **Goalies** save with the glove, the blocker or the butterfly. **Bots** react with a human-like delay.
- **Arena**: a cheering crowd in the home team's colours, synthesized sound effects, growls and music.
- **Stats**: three stars and team stats at the end of every game.

## Project

```
public/sim.js     Game logic (same code in the browser and on the server); its parts are in public/sim/
public/client/    Browser: graphics, sound, input, menus, replays, networking (starts from main.js)
server.js         Node server: serves the page and runs online rooms over WebSocket
public/room.js    A game room: slots, bots, spectators (shared by server.js and the HOST browser)
master/           Server list and meeting point for HOST games: a Cloudflare Worker
test/             Automated checks and balance measurements
```

| Command | What it does |
|---|---|
| `npm start` | Game and server at http://localhost:3000 |
| `npm test` | Automated checks of the game logic |
| `npm run balance` | Gameplay balance numbers |
| `npm run build` | Single-file version into `dist/` |
| `npm run version:patch` | Raises the version (also `version:minor`). See [CHANGELOG.md](CHANGELOG.md) |

The feel of the game lives in the `Sim.K` constants in `public/sim/rules.js`. GitHub Pages publishes the
single-file version on every push to `main`. See [CONTRIBUTING.md](CONTRIBUTING.md) to help out.

## Running your own server

HOST in the game is enough for playing with friends. A server is for a game that is always on.
The server serves the game page and runs the rooms, so players only need your address.

Each room has four player places, two per team, and AI goalies. Bots play the empty places. A player
who joins takes a bot's place at once, even in the middle of a game; the places fill home, away,
home, away. When a player leaves, the spectator who has waited longest takes the place, or a bot if
nobody is waiting. A full room takes up to eight spectators. An empty room stops and closes after a
minute. Players meet only in the same room (`PUBLIC` by default).

```bash
npm install
cp server.config.example.json server.config.json   # optional, edit to taste
npm start
```

For HTTPS on the internet, the included `docker-compose.yml` runs GnuHL behind
[Caddy](https://caddyserver.com): put your domain in `Caddyfile`, copy the config to
`data/server.config.json` with `"trustProxy": true`, and run `docker compose up -d`.

To show your server in the game's MULTIPLAYER list, set `"publicUrl": "wss://gnuhl.example.com"`
in `server.config.json`. The address must be `wss://` on a domain (the Docker + Caddy setup above),
because the game on an HTTPS page can only connect to secure servers. The list itself is a
Cloudflare Worker in `master/`.

**From home without a domain**, `scripts/tunnel-server.sh` runs a server on port 3100 behind a
[Cloudflare quick tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/)
and puts it on the list. Install `cloudflared` first (for example `brew install cloudflared`, or
see Cloudflare's downloads). Then:

```bash
NAME="Friday hockey" scripts/tunnel-server.sh   # Ctrl+C stops the server and the tunnel
```

The address changes on every start. Quick tunnels have no uptime guarantee: in our test the
address took several minutes to start working, so the server appeared on the list only after
that. Players on the same home network can always join at `http://<your-local-IP>:3100`.

After updating GnuHL, restart your server. Browsers and the server must run the same network
protocol, and a server with an older one shows as OTHER VERSION in the list.

`server.config.json` sets the server name and message, port, password, limits (rooms, spectators,
connections and messages per address), banned nickname words and gameplay `rules`
(for example `{ "WIN_GOALS": 5 }`; allowed keys are `RULE_KEYS` in `public/sim/rules.js`). See
`server.config.example.json`.

The server terminal has an admin console (`help`, `status`, `rooms`, `players`, `kick`, `ban`,
`bans`, `unban`, `say`, `rules`, `quit`; in Docker set `GNUHL_CONSOLE=1`). `GET /status` returns
the server's name, version and player counts as JSON.

## Known limitations

- No client-side prediction yet, so online play is laggy on a high ping.
- A hosted game ends when the host closes the tab, and the host runs the game, so the game is
  only as fair and as steady as the host's browser.
- No relay (TURN) for hosted games yet, so players on networks that block direct connections
  cannot join them.
- No offsides, penalties or fights yet.
- No matchmaking yet.
- Touch controls are new and still a work in progress.

## Contributing

Ideas, code and media are all welcome! I make my projects in the hope that others will enjoy them and find them useful too, so feel free to join in. See [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

## License

GnuHL is free software, copyright (C) 2026 [JP Hakoluoto](https://github.com/jiidu): **GNU General Public License version 3 or later**, with additional
terms under section 7 (see `LICENSE`, `ADDITIONAL-TERMS.md` and `NOTICE`). In short:

- You may use, study, change and share GnuHL; forks and copies must stay under the same
  license, with their source code available to everyone you give the game to.
- Works based on GnuHL must keep the attribution **"Based on GnuHL by JP Hakoluoto"** in
  the legal notices they display (for example the main menu or an About screen) and in `NOTICE`.
- Modified versions must be marked as modified and must not pose as the original GnuHL.

Copyright © 2026 JP Hakoluoto.
