// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The browser game starts here: sets up every part and runs the frame loop.
import * as Sim from '../sim.js';
import { updateMurmur } from './audio/crowd-sounds.js';
import { growl } from './audio/growls.js';
import { initMusic, isMusicPlaying, scheduleMusic, updateMusic } from './audio/music.js';
import { initCanvas } from './canvas.js';
import { decals } from './graphics/effects.js';
import { render } from './graphics/render.js';
import { updateMessages, updateScoreboard, updateStatusLine } from './hud.js';
import { initInput, readInput, takeInput } from './input/input.js';
import { initTouch, updateTouch } from './input/touch.js';
import { holdFaceoff, initIntro, updateIntro, updateNetCountdown } from './intro.js';
import { lookOf } from './looks.js';
import { initCharacterScreen } from './menus/character.js';
import { initScreens, show } from './menus/screens.js';
import { initServerList } from './menus/server-list.js';
import { initStatsScreen, updateStatsScreen } from './menus/stats-screen.js';
import { initStoryScreen } from './menus/story-screen.js';
import { initTeamSelect } from './menus/team-select.js';
import { initTitle, openLinkedRoom } from './menus/title.js';
import { startLocal } from './modes.js';
import { advanceHostFrame, host } from './net/host.js';
import { sendInput } from './net/online.js';
import { receivedView } from './net/snapshots.js';
import { initReplay, recordFrame, replayView } from './replay.js';
import { advanceSimulation, simulationView } from './simulation.js';
import { game, isNetGame } from './state.js';
import { applyTeams, chosenTeams } from './teams.js';

const MAX_FRAME_SECONDS = 0.1; // after a pause in drawing the game goes on from where it was
const TIMINGS_KEPT = 600;

let lastFrameAt = performance.now();
const renderTimes = []; // milliseconds, for the debug hook

function stepLocalGame(input) {
  const inputs = game.state.players.map(({ i: slot }) =>
    slot === game.mySlot ? takeInput(input) : Sim.botInput(game.state, slot),
  );
  Sim.step(game.state, inputs, Sim.STEP_SECONDS);
  const { events } = game.state;
  game.state.events = [];
  return events;
}

// Moves the game on and returns the view to show
function advanceGame(input, now, dt) {
  if (game.mode === 'online') {
    sendInput(now, dt, () => takeInput(input));
    return receivedView() ?? Sim.snapshot(game.state);
  }
  if (game.mode === 'host') {
    advanceHostFrame(input);
  } else {
    if (!game.paused && !game.frozen) {
      advanceSimulation(dt, () => stepLocalGame(input));
    }
    holdFaceoff();
  }
  return simulationView();
}

function draw(view, dt, isReplay) {
  const startedAt = performance.now();
  render(view, dt, isReplay);
  renderTimes.push(performance.now() - startedAt);
  if (renderTimes.length > TIMINGS_KEPT) {
    renderTimes.shift();
  }
}

function frame(now) {
  const dt = Math.min(MAX_FRAME_SECONDS, (now - lastFrameAt) / 1000);
  lastFrameAt = now;
  game.time += dt;

  const view = advanceGame(readInput(), now, dt);
  game.view = view;
  if (isNetGame()) {
    updateNetCountdown(view);
  }
  const replay = replayView();
  if (!replay && !game.paused) {
    recordFrame(view);
  }
  updateMusic();
  scheduleMusic();
  draw(replay ?? view, dt, !!replay);

  updateScoreboard(view);
  updateMessages(dt);
  updateIntro(dt);
  updateStatsScreen(view, dt);
  updateMurmur(view);
  updateStatusLine();
  updateTouch(dt);
  requestAnimationFrame(frame);
}

initCanvas();
initInput();
initTouch();
initIntro();
initServerList();
initScreens();
initTitle();
initStatsScreen();
initMusic();
initTeamSelect();
initCharacterScreen();
initStoryScreen();
initReplay();

applyTeams(...chosenTeams);
show('menu');
openLinkedRoom();
requestAnimationFrame(frame);

function summarizeRenderTimes() {
  const sorted = renderTimes.slice().sort((a, b) => a - b);
  return {
    avg: sorted.reduce((sum, time) => sum + time, 0) / sorted.length,
    p95: sorted[Math.floor(sorted.length * 0.95)],
    max: sorted.at(-1),
  };
}

function describeHosting() {
  if (!host.room) {
    return null;
  }
  const players = host.room.state.players.map((player) => (player.bot ? '' : player.name));
  return { code: host.code, peers: host.peers.size, players };
}

// Debug hook for the browser console and automated tests
window.__gnuhl = {
  growl,
  startLocal,
  perf: summarizeRenderTimes,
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
    return isMusicPlaying();
  },
  get slot() {
    return game.mySlot;
  },
  get looks() {
    return [0, 1, 2, 3].map(lookOf);
  },
  get hosting() {
    return describeHosting();
  },
};
