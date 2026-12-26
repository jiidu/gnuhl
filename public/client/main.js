// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The browser game starts here: sets up every part and runs the frame loop.
import * as Sim from '../sim.js';
import { growl } from './audio/growls.js';
import { music } from './audio/instruments.js';
import { initMusic, menuMusic, scheduleMusic } from './audio/music.js';
import { $ } from './dom.js';
import { handleEvent } from './events.js';
import { initCrowd } from './graphics/crowd.js';
import { decals } from './graphics/effects.js';
import { render } from './graphics/render.js';
import { initRink } from './graphics/rink.js';
import { updateHud } from './hud.js';
import { consume, initInput, readInput } from './input/input.js';
import { initTouch, syncTouch } from './input/touch.js';
import { countBeat, initIntro, intro, netCountdown } from './intro.js';
import { initScreens, screen, show } from './menus/screens.js';
import { initServerList } from './menus/server-list.js';
import { initTeamSelect } from './menus/team-select.js';
import { initTitle, params } from './menus/title.js';
import { counted, netGame, startLocal } from './modes.js';
import { host, hostFrame } from './net/host.js';
import { interp, lerpSnap } from './net/snapshots.js';
import { frameHistory, initReplay, replayView } from './replay.js';
import { game } from './state.js';
import { initStats } from './stats.js';
import { applyTeams, teamSel } from './teams.js';

let last = performance.now();
let lastSend = 0; // when the last input went to the server
let pingTimer = 0; // seconds until the next ping

const perf = [];

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  game.time += dt;
  const inp = readInput();
  let v = null;
  if (game.mode === 'local' || game.mode === 'attract' || game.mode === 'tv') {
    if (!game.paused && !game.hold) {
      game.acc += dt;
      while (game.acc >= 1 / 60) {
        const ins = game.state.players.map((p) =>
          game.mode === 'local' && p.i === game.mySlot
            ? consume(inp)
            : Sim.botInput(game.state, p.i),
        );
        game.prevSnap = game.curSnap || Sim.snapshot(game.state);
        Sim.step(game.state, ins, 1 / 60);
        game.curSnap = Sim.snapshot(game.state);
        for (const e of game.state.events) {
          handleEvent(e);
        }
        game.state.events.length = 0;
        game.acc -= 1 / 60;
      }
    }
    // Every faceoff, also after a goal, waits for 3-2-1 PUCK OFF (once the replay and any menu are gone)
    if (counted()) {
      if (game.state.phase !== 'faceoff') {
        game.foDone = false;
      } else if (!game.foDone) {
        game.hold = true;
        game.acc = 0;
        if (!screen && !game.replay && intro.step < 0) {
          game.foDone = true;
          intro.step = 0;
          intro.t = 0;
          countBeat();
        }
      }
    }
    if (!game.curSnap) {
      game.curSnap = Sim.snapshot(game.state);
    }
    v = game.prevSnap
      ? lerpSnap(game.prevSnap, game.curSnap, Math.min(1, game.acc * 60))
      : game.curSnap;
  } else if (game.mode === 'host') {
    v = hostFrame(inp);
  } else if (game.mode === 'online') {
    if (game.ws && game.ws.readyState === 1) {
      if (now - lastSend > 15) {
        game.ws.send(JSON.stringify({ t: 'in', i: consume(inp) }));
        lastSend = now;
      }
      if ((pingTimer -= dt) <= 0) {
        game.ws.send(JSON.stringify({ t: 'ping', ts: performance.now() }));
        pingTimer = 2;
      }
    }
    v = interp() || Sim.snapshot(game.state);
  }
  game.lastView = v;
  if (netGame() && v) {
    netCountdown(v);
  }
  const rv = replayView();
  if (!rv && !game.paused) {
    frameHistory.push({ t: game.time, v });
    while (frameHistory.length && frameHistory[0].t < game.time - 6) {
      frameHistory.shift();
    }
  }
  menuMusic();
  scheduleMusic();
  const tR = performance.now();
  render(rv || v, dt, game.time, !!rv);
  perf.push(performance.now() - tR);
  if (perf.length > 600) {
    perf.shift();
  }
  updateHud(v, dt);
  syncTouch(dt);
  requestAnimationFrame(frame);
}

initCrowd();
initRink();
initInput();
initTouch();
initIntro();
initServerList();
initScreens();
initTitle();
initStats();
initMusic();
initTeamSelect();
initReplay();

// Random teams behind the title screen, then the chosen defaults
applyTeams(teamSel[0], teamSel[1]);

show('menu');

if (params.get('online') === '1' && params.get('room')) {
  $('btn-online').click();
}

requestAnimationFrame(frame);

// Debug hook for the browser console and automated tests
window.__gnuhl = {
  growl: (k) => growl(k),
  perf: () => {
    const a = perf.slice().sort((x, y) => x - y);
    return {
      avg: a.reduce((s, x) => s + x, 0) / a.length,
      p95: a[Math.floor(a.length * 0.95)],
      max: a[a.length - 1],
    };
  },
  get mode() {
    return game.mode;
  },
  get state() {
    return game.state;
  },
  get decals() {
    return decals.length;
  },
  get music() {
    return music.playing;
  },
  get slot() {
    return game.mySlot;
  },
  get hosting() {
    return host.room
      ? {
          code: host.code,
          peers: host.peers.size,
          players: host.room.state.players.map((p) => (p.bot ? '' : p.name)),
        }
      : null;
  },
  startLocal,
};
