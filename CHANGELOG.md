# Changelog

GnuHL uses [semantic versioning](https://semver.org): the last number grows with fixes and small
changes (0.1.0 → 0.1.1 → 0.1.2), the middle one with bigger new features (0.1.x → 0.2.0).
Raise it with `npm run version:patch` (or `version:minor`) and add a line here.

## 0.4.8

- Goal replays have their own tense music: a pulsing low ostinato over a pedal D, a heartbeat
  kick, high strings creeping up by half steps and a riser into the top of every 4 bars. It fades
  in under the goal horn; the theme comes back after the replay.

## 0.4.7

- The intro with the matchup and the controls stays until you are ready: click, press Enter or
  Space, or press Start on a gamepad. It no longer goes away by itself after 9 seconds.
  GnuTV, with nothing to read, still starts by itself.

## 0.4.6

- Fixed a loud, constant drone with sound on: every note of the new theme also blew the goal
  horn, because the theme's horn section and the goal horn had the same function name.

## 0.4.5

- Long shots are harder to score: a human shooter's edge now holds only up close, and from far
  out the goalie has time to cover the corners. A blue-line slapshot with a defender in front
  went from about 21 % to 4 %. Every shot on target still has at least a 10 % chance.
- Bots sprint more: with the puck into open ice, after an opposing carrier and back on defence.
- After an online game, the stats screen is a 10-second break: BACK TO MENU leaves, otherwise the
  next game starts for everyone at the same moment.
- Every player's name shows above their head in quiet white, your own and the bots' too.
- Bots get animal names for each game, such as Grumpy Gnu, Turbo Tux or Noble Narwhal.
- The goalie's outstretched glove is smaller.
- New theme music: an original big-game theme with low brass horns, power chords, toms and a
  string pulse, in place of the old rock loop.

## 0.4.4

- The MULTIPLAYER screen is laid out in two boxes: JOIN A GAME (the list, refresh, and the room and
  password fields only when the picked game needs them) and HOST A GAME (its own optional password).
  Your name is at the top, BACK at the bottom.
- A player who has not typed a name gets an animal name, such as Gnu 10, Tux 23 or Penguin 58,
  instead of Guest. The server gives one too for an empty or banned name.

## 0.4.3

- Online and hosted games count 3-2-1 PUCK OFF! at every faceoff too: the room holds the faceoff
  and tells every player how long is left, so everyone sees the same countdown.
- A hosted game goes on when the host's tab is in the background (it no longer freezes for the others).
- Bots shoot when they have a chance: in front of the net, from a fair angle and with an open lane,
  instead of circling with the puck. They aim more often for the side the goalie leaves open.
  In bot-vs-bot games, shots went from about 3 to 10 a minute and goals from about 1.2 to 2.2.

## 0.4.2

- HOST on the MULTIPLAYER screen starts a game in your browser tab: it shows up in the list, and
  friends join it directly over WebRTC. Nothing to install and no ports to open. The game ends
  when the host closes the tab. A password is optional.
- The room logic (slots, bots, spectators, inputs, snapshots) moved into `public/room.js`, shared
  by `server.js` and the hosting browser.
- The server list Worker is also the meeting point for hosted games (a Durable Object per game).
- In online and hosted games, the stats screen after a game leads to the next game instead of the menu.
- The README has a "Playing with friends" guide for hosting and joining, and updated notes on
  running a server from home and on what hosted games cannot do yet.

## 0.4.1

- When a player leaves an online game, the spectator who has waited longest takes their place
  instead of a bot. Network protocol 2: browser and server must both be 0.4.1 or newer.
- `scripts/tunnel-server.sh` runs a server from home behind a Cloudflare quick tunnel and puts it
  on the server list.
- The README explains how rooms fill with players, bots and spectators, and what we learned when
  hosting a test server from home.

## 0.4.0

- Server list: MULTIPLAYER on the title screen shows the game servers that are online, with
  players, ping and a password lock, and joins one with a name and a room code.
- Game servers with `"publicUrl": "wss://..."` in `server.config.json` announce themselves to the
  list once a minute. The list is a Cloudflare Worker in `master/`.

## 0.3.0

- Every faceoff, also after a goal, starts with the 3-2-1 PUCK OFF! countdown. It waits until the
  goal replay is over.
- GnuTV on the title screen: watch a game between two random teams where every player is a bot.
  Esc opens the pause menu; your own team choice stays as it was.
- The README has a new gameplay screenshot and mentions the gnus and GnuTV.

## 0.2.0

- The players are gnus: horns through the helmet, a long face, a beard and a mane at the back.
  Each player and goalie has their own fur colour. Black eyes and missing teeth work as before.
- "Players: gnus / humans" on the title screen switches back to human players.

## 0.1.3

- Phones and tablets get a notice at the start: the game is made for a computer with a mouse and a
  keyboard, and there are no touch controls yet. "Continue anyway" closes it.
- The README links to the playable version on GitHub Pages and says the game needs a computer.

## 0.1.2

- The browser's right-click menu is blocked from the very first click, anywhere on the page.
- Space works as the right mouse button (pass, saucer pass, stick on the ice, call for a shot).

## 0.1.1

- Goal replays hide the scoreboard and other panels, so nothing is cut off by the black bars.
- Simpler end-of-game screen: final score, three stars and three key numbers.

## 0.1.0 – first public prototype

- 2-on-2 hockey against bots: mouse-controlled stick, wrist shots, slapshots, passes, saucer passes,
  tip-ins, dekes that fake bots and goalies, body checks, sprint with stamina.
- Goal lamp and horn, celebrations, goal replays, end-of-game fanfare, three stars and stats.
- 32 teams with real cities and made-up nicknames, intro with the controls and a 3-2-1 countdown.
- Arena crowd, crowd sounds, music in the menus and stoppages.
- Online server (authoritative, rooms, limits, admin console), Docker and Caddy setup.
