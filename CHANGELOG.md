# Changelog

GnuHL uses [semantic versioning](https://semver.org): the last number grows with fixes and small
changes (0.1.0 → 0.1.1 → 0.1.2), the middle one with bigger new features (0.1.x → 0.2.0).
Raise it with `npm run version:patch` (or `version:minor`) and add a line here.

## 0.4.22

- The link to more games by me goes to the new page, Jiidu's Workshop.

## 0.4.21

- **My players**: also your bot teammate has a character, colours, a stick, a number and a name of
  your choice.
- **His tactics**: tell the teammate how often to pass, shoot and hit, and choose a set play or make
  your own: where he goes in the attacking zone and what he does with the puck. In single player and
  the story, also in the middle of a game from the pause menu.
- The arrow keys work on the team select screen also after you have used the arrows of another screen.

## 0.4.20

- The title screen has a link to more games by me.

## 0.4.19

- The others see your customized player in multiplayer: character, colours, stick, tape and number.
  A server must be updated for this; an older one still works, but does not pass the looks on.
- New, more exciting theme music for the menus and stoppages: a pulsing bass and a heartbeat that
  build up to a horn tune.

## 0.4.18

- **Story**: win the Golden Horn. Eight games against better and better teams. Your progress is
  remembered in the browser.
- **Penguins**: a new character. They play for the teams with a bird or wings in their name or logo,
  such as Pittsburgh, which is now the **Tux**.
- **My player**: choose your character, its skin, fur or feathers, the stick, the tape on the blade,
  the number and the name. In multiplayer the look only shows on your own screen for now.
- The button is now always a dash when you do not have the puck; it no longer calls for a pass.
- Your bot teammate decides itself when to pass. It passes more often and before a defender is on
  it, and sometimes waits until you are in front of the net for a tip.
- Your bot teammate plays harder for you: it hits more, races for loose pucks and dashes back after
  a carrier who got away.
- The blade no longer turns yellow for a tip.

## 0.4.17

- The goalie clears a slow puck at his feet also after he has caught one with the glove. Before,
  he left such pucks alone until the next faceoff.

## 0.4.16

- The code is easier to read and to change: `game.js` and `sim.js` are split into small ES modules,
  repeated code is shared, names and numbers are explained, and Prettier formats everything. The
  game itself plays, looks and sounds the same.
- Joining a hosted game no longer fails now and then with "The host closed the game" on a slow
  connection or computer.
- The server no longer crashes on a malformed message.
- The stats of a finished game no longer pop up in the menu after quitting during the celebration.
- The server rules `STUN` and `SAVE_FAR` are gone: they never had any effect.

## 0.4.15

- **Dash instead of sprint**: stamina and the stamina meter are gone. Without the puck, a press of
  the button is a dash: a quick burst of speed the way you skate, with the stick out for a poke
  check. One dash a second. When a teammate has the puck, the press calls for a pass instead.
- **A dash that runs into an opponent is a body check.** A head-on crash still is one too; other
  bumps are not.
- Bots dash into a carrier when they go for the hit, and now and then to a loose puck.

## 0.4.14

- Fixed: the game did not run at all in 0.4.13. Rewriting the touch controls had also removed
  the function that turns the mouse position into a spot on the rink, so the game stopped on its
  very first frame.
- A new automated check starts game.js in a stand-in browser and runs two seconds of frames, so a
  mistake like this fails `npm test` before it reaches the game.

## 0.4.13

- **One button for everything** (the left mouse button, A on a touch screen, RT on a gamepad).
  There is no pass button any more. With the puck, and always aimed by you:
  - a short tap: a pass along the ice
  - a little longer: a shot, or a saucer pass when you aim it at a teammate
  - a long charge: a slapshot
  The meter above you turns white (pass), yellow (shot) and red (slapshot). Without the puck: a
  tap is a poke check (or a call for a pass), holding it sprints.
- The right mouse button and the B touch button are gone. In front of the goal you attack your
  stick is down for a tip-in by itself, and your bot teammate shoots for it.
- **Body checks need intent**: sprint into an opponent, or crash into him head-on. Skating into a
  man without sprinting is only a bump. Bots that go for the hit sprint into the carrier.
- A teammate's pass is always caught, never tipped, also by a human in front of the net.
- A one-timer now measures how far across the ice the pass moved the puck to the receiver's
  blade, so the wider catch of 0.4.12 no longer weakens it. A faked goalie stays out of position
  a little longer, enough for a shot that takes a moment to release.
- The touch controls and the body check were rewritten into small, named steps that are easier
  to read.

## 0.4.12

- **The same simple buttons for everyone**: move, left button, right button, plus Esc for pause.
  The E and Space keys are gone, and Shift was already gone.
- **Sprint is back, on the left button**: without the puck, hold the left button to skate
  faster. It uses stamina, which comes back slowly; the stamina meter is back too. A tap still
  pokes at the puck or calls for a pass. On a touch screen, hold A. On a gamepad, hold RT.
- **Passes stick**: a teammate catches a pass that comes anywhere near him (stick or body, 15
  instead of 10), and he gets it ahead of an opponent. A bot with its stick down in front of the
  net catches a pass instead of tipping it at the goal, and saucer passes count as passes. An
  opponent cuts a pass off only from the old distance. Passes to a moving bot teammate: 85 %
  caught (78 % in 0.4.11, 55 % in 0.4.8); the rest are cut off by an opponent in the lane.
- Bots sprint after loose pucks, on the breakout, back on defence and after a carrier who is far
  away.

## 0.4.11

- **Touch controls (work in progress).** On a phone or a tablet, held sideways:
  - left thumb anywhere on the left half: a thumbstick for skating
  - right thumb on the right half: moves the stick the way the finger goes
  - a quick flick towards the opponents' goal: a wrist shot in the flick's direction
  - pull the finger back (away from the goal) to load a slapshot, then flick towards the goal
  - **A** = left mouse button (poke check, call for a pass), **B** = right mouse button (pass,
    hold for a saucer, stick on the ice), **II** = pause
  The game goes full screen and sideways when it starts, where the browser allows it, and asks you
  to turn the phone if it is upright. Menus scroll and shrink to fit a small screen, and small
  screens get a scale that fills them.
- The phone notice now says that mobile play is a work in progress and not the best experience
  yet, and lets you play.
- Bots turn sharper: they cut harder in crossovers, stop quicker and turn their body faster.
- Bots do tricks against a defender in front of them: a spin-o-rama (a full turn on the puck,
  out of reach of checks and sticks), a toe drag (deke and cut away) or stickhandling the puck
  side to side while they look for a gap.

## 0.4.10

- A simpler game: **no more sprint** and no stamina meter.
- **Body checks happen by skating into a man.** There is no check button any more: skate hard into
  an opponent, and the faster you come in, the harder the hit. The puck carrier can't hit. On
  defence, the left button is a stick swing (poke check).
- **The puck sticks to the blade from further away**: a slow loose puck or a teammate's pass is
  taken about half a metre further out than before (10 instead of 7). Passes and set plays connect
  much more easily. Hard shots are still blocked only from the old distance.
- E and Space both do the same as the right mouse button. The game uses no Shift key, so Firefox's
  Shift + right click menu can't open.
- Bots decide each time they come in: take the body, or stay with the carrier at his speed and go
  for the puck with the stick.

## 0.4.9

- Firefox no longer opens its right-click menu in the middle of play. Firefox always opens it for
  Shift + right click, whatever a page does, so **sprint moved from Shift to Space**, and the
  keyboard key for the right mouse button moved from Space to **E**.
- Goals need skill now. A plain shot the goalie sees goes in about 1 time in 20, a long one even
  less. A goal comes from one of four things, and they stack:
  - a **dangle**: deke the goalie and shoot where he left (about 6 in 10 go in)
  - a **tip-in** off a teammate's shot
  - a **one-timer**: shoot right as a pass arrives; the further across the ice the pass came, the
    better. Hold the left button as the pass arrives to load a one-timer slapshot.
  - a **screen**: a teammate standing in front of the goalie, in the shot's path. The shot goes
    through him unless his stick is down for a tip.
  A goalie who never got a look at the puck still gets a last scramble at the goal line.
  The goal banner says how it went in: DANGLED THE GOALIE, ONE-TIMER, THROUGH THE SCREEN, TIP-IN.
- A slower game: skating, passes and shots are all a little slower (top speed 64 → 54).
- Bots play like a team. Two bots in the attacking zone run set plays: the cross-ice one-timer,
  the point shot with a man in front, the give-and-go, the pass-out from behind the goal line and
  the drive to the net with a deke. They pass under pressure, one-time passes at once, and dangle the
  goalie in close.
- A bot teammate supports a human: when you carry the puck into the zone it waits at the blue line
  for your pass. Go to the net and hold the right button: it shoots for your stick. Take the puck
  below the goal line and it comes into the slot for the pass-out.
- Bots win the puck back: they poke-check, both chase a carrier deep in their own zone, and a bot
  no longer leaves the puck to a human teammate who happens to be a little closer. A bot teammate
  wins the puck about three times as often as before.
- Bots skate to a spot and stop there instead of circling around it.
- A calmer theme: soft pad chords, a round bass, a light beat and a short tune every other line,
  in place of the brass, power chords and toms.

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
