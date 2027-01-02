# Contributing to GnuHL

Thanks for your interest! I make my projects in the hope that others will enjoy them and find them useful too, so contributions of all kinds are welcome and encouraged:

- **Ideas and feedback:** open an issue to suggest a feature, report a bug or tell me how you use the project.
- **Development:** fixes, new features, balance tweaks, tests and documentation. For larger changes, open an issue first so we can agree on the direction.
- **Media:** graphics, photos, music, sounds and videos. Only share work you made yourself or have the right to share, and mention its source and license.

Small contributions matter too, and you don't need to be an expert. If you're unsure about something, just ask.

## Getting started

```sh
npm install
npm start          # game + server at http://localhost:3000
npm test           # automated checks of the game logic
npm run format     # formats the code with Prettier (CI checks it)
npm run lint       # finds mistakes such as unused and misspelt names (CI checks it)
npm run balance    # gameplay measurements (shooting %, dekes, bot strength)
npm run build      # single-file version into dist/gnuhl.html
```

## What goes where

- `public/sim.js` is the game itself: physics, rules, goalies and bots. It runs both in the
  browser and on the server, so keep it free of browser- and Node-only APIs. The file only lists
  what the others may use; the code is in `public/sim/`: `rules.js` has the numbers behind the
  feel of the game, `state.js` what a game consists of, `game.js` the course of one step, and
  `bots/` the computer players (what a human can tell the teammate to do is in `bots/tactics.js`).
- `public/client/` is everything the player sees and hears. `main.js` starts the game and runs the
  frame loop, `state.js` is the state the parts share, and the rest is split by subject:
  `graphics/`, `audio/`, `input/`, `menus/` and `net/`. The teams are in `team-data.js` and the chapters and
  the difficulty of the story in `story.js`.
- `public/room.js` is one online game room: player places, bots, spectators and snapshots.
  The server and a browser that hosts a game (HOST) both run it.
- `server.js` is the online server. It runs `sim.js` and is the referee in online games.
- `master/` is the server list and the meeting point for hosted games, a Cloudflare Worker.

## Branches

- `main` is the released game: every push to it publishes the game on GitHub Pages.
- Work goes to `dev`. A pull request from `dev` to `main` releases it.
- Pull requests are merged with a merge commit (squash and rebase are turned off), so `dev`
  and `main` keep the same history. After a merge, `dev` is moved up to `main`.
- For a contribution from a fork, open the pull request against `dev`.

## Guidelines

- Keep the feel: slow, heavy, physical hockey. Big hits, nice goals, saucer passes and
  saves matter more than speed.
- The game is English-only for now.
- When you change gameplay numbers, run `npm run balance` before and after and mention the
  difference in your pull request.
- If you change the network messages, raise `PROTOCOL` in `public/sim/version.js`.
- Keep the code dependency-free in the browser. The only server dependency is `ws`.

## License of contributions

GnuHL is licensed under the GNU GPL version 3 or later with the additional terms in
`ADDITIONAL-TERMS.md`. By sending a contribution you agree that it is released under the
same terms.
