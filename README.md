<p align="center"><img src="docs/logo.png" width="180" alt="GnuHL"></p>

# GnuHL

<h2 align="center"><a href="https://jiidu.github.io/gnuhl/">▶ Play now: jiidu.github.io/gnuhl</a></h2>

> [!IMPORTANT]
> **GnuHL is made for a computer with a keyboard and a mouse.** Phones and tablets are not
> supported: there are no touch controls, so the game cannot be played on a touch screen.
> A gamepad works on a computer as well.

**Open source hockey.** Slow, heavy, violent 2-on-2 hockey in the browser with NES/16-bit pixel art.
First to three goals wins. The game is about the feel: beautiful goals, dekes, saucer passes, tip-ins,
big saves and bone-crushing hits, not speed or competition. Goalies are AI-controlled and empty
player slots are filled with bots. The players are gnus in six fur colours; "Players: humans" on the
title screen switches to human players.

<p align="center"><img src="docs/title.png" width="45%" alt="Title screen"> <img src="docs/gameplay.png" width="45%" alt="Gameplay: gnus on the ice in GnuTV"></p>

> Early prototype. Single player against bots works; online multiplayer is in the code but untested.

## Running

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm start
```

Open **http://localhost:3000**.

- **Single player**: pick your team (home, dark jerseys) and the opponent (away, white jerseys)
  from 32 teams, then face off: you and a bot teammate against two bots.
- **GnuTV**: watch a game between two random teams where every player is a bot.
- **Multiplayer**: coming soon. The online code is in place and can be tested with
  `http://<your-IP>:3000/?online=1&room=CODE` (players on the same room code play together;
  bots fill the empty slots).

Teams use real city names with made-up nicknames and their colours only, no logos. GnuHL is
not affiliated with any league or team.

`npm run build` makes a single-file version, `dist/gnuhl.html`, that works on its own without a
server (bots only). It is also what the included GitHub Pages workflow publishes.

## Controls

Keyboard skates, the mouse handles the stick. The mouse buttons depend on the situation:

| Situation | Left button | Right button |
|---|---|---|
| You have the puck (the shot goes where the mouse points) | tap = wrist shot, hold = slapshot (past half charge the puck rises) | tap = pass, hold = saucer pass over sticks |
| Teammate has the puck | call for a pass ("PASS!") | hold = call for a shot and hold the stick for a tip-in ("SHOOT!") |
| Defending / loose puck | hold = charge a body check, release to hit (longer charge = harder hit, longer knockdown); tap = stick swing / poke check | hold = stick on the ice |

- **Sprint:** hold Shift for a short burst of speed. It uses stamina (bar above the scoreboard),
  which comes back slowly; when you run out, release Shift before sprinting again.
- **Skate:** WASD / arrow keys. Turning hard at speed does crossovers (tighter turns),
  reversing hard does a hockey stop with a snow spray.
- **Aiming:** the shot goes where the mouse points. Shot height comes from the charge: wrist shots
  stay low, a slapshot charged past halfway starts to rise and a full charge goes top shelf. High
  shots beat a butterfly, low shots beat the glove, corners beat everyone. While you load a slapshot you stop
  striding and glide on your momentum. Point your stick at a
  teammate calling for a shot and the shot goes to his blade instead.
- **Loose pucks:** skate over a slow loose puck or touch it with your stick to take it.
- **Stick:** move the mouse; the blade follows the pointer and the puck follows the blade.
  A quick sweep while carrying the puck is a deke that dodges checks and steals. Forehand to
  backhand (or back) right in front of a bot or the goalie fakes them: bots lunge the wrong way
  for a moment and the goalie may bite and slide to the wrong side, leaving the far side open.
  Each defender bites at most once in a while, so the same deke twice in a row will not work.
- **Click or Enter** skips a goal replay, but only after it has played for a full second.
- **Gamepad:** LB sprints, left stick skates, right stick moves the stick, RT = left button, RB = right button.
- **Space** does the same as the right mouse button, if you prefer a key. The right button never opens
  the browser's menu in the game.
- **Esc:** menu.

**Calls and tip-ins:** a bot teammate always passes at once when you call for the puck, lifting a
saucer pass if an opponent is in the lane; human teammates see the bubble over
your head. A shot called for is aimed at your blade and deflects towards the goal, which is
much harder for the goalie to stop.

**Feel:** slow, heavy, violent. Big hits shake the screen, leave blood and teeth on the ice and
knock teeth out of the victim's mouth for the rest of the game; any hit can knock the helmet
off (harder hits more often): it flies off spinning and lies on the ice, and the mullet shows
until the next stoppage, when everyone puts their helmet back on. Ice shavings fly in tight turns
and hockey stops. Slapshots crack and boom, tip-ins click, posts ping. Goals get slow-motion
replays with the classic big R in the corner; the game itself never slows down.

**Music** plays in the menus, on the pause screen, in goal replays and in every stoppage
(faceoffs, goals, game over), and fades out when the puck drops.

**Game night:** before the puck drops, an intro shows who plays whom and the controls, then counts
down 3-2-1 over the frozen rink; on PUCK OFF! the game is live at once. A goal lights the red lamp behind the net and blows the goal horn while the
scorers celebrate with their arms up and the camera turns to them. At the end a fanfare plays, the winners celebrate, and a stats screen
shows the final score, three stars, team stats and player stats before going back to the menu.

**Arena:** the stands are full of fans at the right size, mostly in the home team's colours, who stand
up, wave scarves and throw their arms up for goals and big hits (pre-drawn frames, so it costs next to
nothing to draw). The crowd murmurs, swells when the puck is near a net, cheers goals, goes "ooh" on
big hits and posts and applauds saves. Skates make a soft crunch on every push and stop.

**Voices:** players grunt, bark and roar with low, bit-crushed synthesized growls.

**Scoring:** human players get the edge: their hard shots often slip past a defending bot's
stick and goalies stop them less often. From the slot a wrist shot goes in about every other
time and a slapshot most of the time; a big slapshot from the blue line goes in now and then.
Tip-ins are the hardest for a goalie to stop.

**Bots** react with a human-like delay (about 0.2 s), steal and check less eagerly than a human
and aim less precisely, so they are beatable but not pushovers. The overall tempo is deliberately slow and heavy.

**Goalies** react to shots with the glove, the blocker or the butterfly; glove saves freeze
the puck for a moment.

## Project layout

```
public/
  index.html          Page, menus and HUD styles
  game.js             Browser: 320×224 pixel renderer, mouse controls, HUD, sound, replays, networking
  sim.js              Game logic: physics, stick, actions, goalies, bots (same code on server and browser)
  img/                Logo emblem and icon
server.js             Node server: serves the page, runs rooms over WebSocket (/ws), config, limits, admin console, /status
scripts/build.js      Builds the single-file version into dist/gnuhl.html
scripts/bump-version.js  Raises the version number in package.json and sim.js
test/sim.test.js      Automated checks (npm test)
test/balance/         Gameplay measurements: shooting %, dekes, bot strength (npm run balance)
docs/                 Screenshots for this README
.github/              CI, GitHub Pages deployment, issue templates
Dockerfile, docker-compose.yml, Caddyfile, server.config.example.json   Hosting your own server
LICENSE, ADDITIONAL-TERMS.md, NOTICE                                   GPLv3+ with section 7 terms
```

| Command | What it does |
|---|---|
| `npm start` | Game and server at http://localhost:3000 |
| `npm test` | Automated checks of the game logic |
| `npm run balance` | Prints gameplay balance numbers |
| `npm run build` | Single-file version into `dist/` |
| `npm run version:patch` | Raises the version (0.1.0 → 0.1.1); also `version:minor`. See [CHANGELOG.md](CHANGELOG.md) |

**GitHub Pages:** `.github/workflows/pages.yml` publishes the single-file version on every push
to `main`. Turn it on once under *Settings → Pages → Source: GitHub Actions*.

**Contributing:** see [CONTRIBUTING.md](CONTRIBUTING.md).

**Camera:** always follows the puck; when your own player is off-screen a yellow arrow at the
edge points towards him.

**Smoothness:** the simulation runs at a fixed 60 Hz and the renderer interpolates between steps,
so motion is smooth on 75/120/144 Hz screens too. All noise-based sounds share one buffer.

**Network model:** the server is authoritative and simulates the game 60 times per second.
Browsers only send their inputs and receive snapshots 30 times per second; other players are
shown 100 ms behind, smoothly interpolated. This also prevents cheating.

**Tuning:** the feel of the game lives in the `Sim.K` constants at the top of `sim.js`:
skating speed, shot power, stick reach, check range, tip-in radius and so on.

## Running your own server

Anyone can host GnuHL. The server serves the game page and runs the rooms, so players only
need your address.

### Quick start (any computer with Node.js 18+)

```bash
npm install
cp server.config.example.json server.config.json   # optional, edit to taste
npm start
```

Players open `http://<your-address>:3000`. A room is created when the first player joins it
with a room code; empty slots are filled with bots.

### On the internet with HTTPS (Docker + Caddy)

Browsers require a secure WebSocket (`wss://`) when the page itself is served over HTTPS.
The included `docker-compose.yml` runs GnuHL behind [Caddy](https://caddyserver.com),
which gets and renews a free certificate automatically:

1. Point a domain (e.g. `gnuhl.example.com`) at your server and put it in `Caddyfile`.
2. `mkdir data && cp server.config.example.json data/server.config.json`, set `"trustProxy": true`.
3. `docker compose up -d`

### Configuration (`server.config.json`)

| Key | Default | Meaning |
|---|---|---|
| `name`, `motd` | | Server name and message shown to players when they join |
| `port` | 3000 | Port (also `PORT` environment variable) |
| `password` | "" | Password for the whole server; empty = open |
| `maxRooms` | 50 | Maximum number of rooms |
| `maxSpectatorsPerRoom` | 8 | Spectators allowed when all four player slots are taken |
| `maxConnectionsPerIp` | 6 | Connections allowed from one address |
| `messagesPerSecond` | 120 | Clients sending more are kicked (a normal client sends ~60) |
| `trustProxy` | false | Read the player address from `X-Forwarded-For` (set true behind Caddy/nginx) |
| `bannedWords` | [] | Nicknames containing these are replaced with a guest name |
| `rules` | {} | Gameplay overrides, e.g. `{ "WIN_GOALS": 5, "BOT_SPEED": 0.9 }`; allowed keys are `Sim.RULE_KEYS` in `sim.js` |
| `bansFile` | bans.json | Where bans are stored |

The server sends its rules to players when they join, so custom rule sets ("first to 5",
slower skating, harder bots) work without changing the client.

### Admin console

Type commands in the terminal running the server (in Docker: `docker attach` the container and
set `GNUHL_CONSOLE=1`):

`help`, `status`, `rooms`, `players`, `kick <#id|name> [reason]`, `ban <#id|name> [reason]`,
`bans`, `unban <ip>`, `say <text>`, `rules`, `quit`.

`GET /status` returns the server name, version, protocol, player and room counts as JSON, for
monitoring and for a future public server list.

### Versions

Browser and server check a protocol version (`Sim.PROTOCOL`) when connecting; a mismatching
client gets a clear message instead of a broken game.

## Cheating and fair play

Being open source does not make cheating easier, because **the server is authoritative**: it
runs the whole simulation and the browser only sends its inputs (movement, mouse position,
buttons). A modified client cannot teleport, skate faster, move the puck or change the score.
The server also clamps every input, limits message rates and connections per address, filters
nicknames and lets admins kick and ban.

What no game can fully stop is input automation (a program that aims or times tip-ins
perfectly). Planned answers: server-side match recordings for reviewing reports, statistical
flags for inhuman reaction times, and ranked play only on official servers, since a community
server's owner can always change their own server.

## Known limitations and next steps

- No client-side prediction yet, so online play feels great on a LAN but laggy on a high ping.
  Next step: predict your own skater locally and reconcile with the server.
- No offsides, penalties or fights yet. A game is first to three goals, then a new one starts.
- No public server list yet (the `/status` endpoint is ready for it) and no matchmaking.
- No touch controls yet, so no mobile play.

## License

GnuHL is free software: **GNU General Public License version 3 or later**, with additional
terms under section 7 (see `LICENSE`, `ADDITIONAL-TERMS.md` and `NOTICE`). In short:

- You may use, study, change and share GnuHL; forks and copies must stay under the same
  license, with their source code available to everyone you give the game to.
- Works based on GnuHL must keep the attribution **"Based on GnuHL by JP Hakoluoto"** in
  the legal notices they display (for example the main menu or an About screen) and in `NOTICE`.
- Modified versions must be marked as modified and must not pose as the original GnuHL.

Copyright © 2026 JP Hakoluoto.
