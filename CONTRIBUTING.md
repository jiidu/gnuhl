# Contributing to GnuHL

Thanks for wanting to help! Bug reports, ideas, balance tweaks and code are all welcome.

## Getting started

```sh
npm install
npm start          # game + server at http://localhost:3000
npm test           # automated checks of the game logic
npm run balance    # gameplay measurements (shooting %, dekes, bot strength)
npm run build      # single-file version into dist/gnuhl.html
```

## What goes where

- `public/sim.js` is the game itself: physics, rules, goalies and bots. It runs both in the
  browser and on the server, so keep it free of browser- and Node-only APIs.
- `public/game.js` is everything the player sees and hears: drawing, sound, menus and input.
- `server.js` is the online server. It runs `sim.js` and is the referee in online games.

## Guidelines

- Keep the feel: slow, heavy, physical hockey. Big hits, nice goals, saucer passes and
  saves matter more than speed.
- The game is English-only for now.
- When you change gameplay numbers, run `npm run balance` before and after and mention the
  difference in your pull request.
- If you change the network messages, raise `PROTOCOL` in `sim.js`.
- Keep the code dependency-free in the browser. The only server dependency is `ws`.

## License of contributions

GnuHL is licensed under the GNU GPL version 3 or later with the additional terms in
`ADDITIONAL-TERMS.md`. By sending a contribution you agree that it is released under the
same terms.
