// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// What the player sees and hears when something happens in the game.
import { applause, cheer, ooh } from './audio/crowd-sounds.js';
import { playEventSound, playFanfare } from './audio/effects.js';
import { growl } from './audio/growls.js';
import { escapeHtml, pickOne } from './dom.js';
import { exciteCrowd } from './graphics/crowd.js';
import { addBlood, addHelmet, addSparks, shakeScreen } from './graphics/effects.js';
import { banner, playerName, toast } from './hud.js';
import { planStatsScreen } from './menus/stats-screen.js';
import { planReplay } from './replay.js';
import { game, isSpectacle } from './state.js';
import { countStats } from './stats.js';
import { finishStoryGame, story } from './story.js';
import { TEAMS, teamName, teamOf } from './teams.js';

const DEFAULT_HIT_POWER = 0.5;

// How the goalie saved it (event.how)
const SAVE_SHOUTS = {
  1: ['GLOVE SAVE!', 'SNAGGED!'],
  2: ['BLOCKER!', 'DENIED!'],
};
const PAD_SAVE_SHOUTS = ['PAD SAVE!', 'THE WALL!', 'NOT TODAY!'];

const toastOneOf = (shouts) => toast(pickOne(shouts));

// ---- Goals ----

// What kind of goal it was. event.how lists what beat the goalie, see saveChance in the simulation.
function describeGoal(event) {
  const how = event.how ?? '';
  if (event.deflected || how.includes('tip')) {
    return 'TIP-IN FROM THE SLOT';
  }
  if (how.includes('dangle')) {
    return 'DANGLED THE GOALIE';
  }
  if (how.includes('onetimer')) {
    return 'ONE-TIMER';
  }
  if (how.includes('screen')) {
    return 'THROUGH THE SCREEN';
  }
  const shots = { slap: 'CANNON SLAPSHOT', wrist: 'WRIST SHOT' };
  return shots[event.kind] || '';
}

function announceGoal(event) {
  const scorer = event.scorer >= 0 ? playerName(event.scorer) : 'OWN GOAL';
  const lines = [`<b>GOAL!</b><span>${escapeHtml(scorer)}</span>`];
  const description = describeGoal(event);
  if (description) {
    lines.push(`<span class="y">${description}</span>`);
  }
  if (event.saucer) {
    lines.push('<span class="y">OFF A SAUCER PASS</span>');
  }
  if (event.assist >= 0) {
    lines.push(`<span class="g">ASSIST: ${escapeHtml(playerName(event.assist))}</span>`);
  }
  banner(lines.join(''));
}

function onGoal(event) {
  planReplay();
  setTimeout(() => growl('roar'), 350);
  announceGoal(event);
}

// ---- Body checks ----

function onHit(event) {
  toastOneOf(
    event.b === game.mySlot
      ? ['GET UP!', 'FLATTENED!', 'OUCH!']
      : ['CRUSHED!', 'INTO THE BOARDS!', 'BONE CRUSHER!', 'TIMBER!'],
  );
  const victim = game.view && game.view.p[event.b];
  if (victim) {
    const [x, z] = victim;
    addSparks(x, z);
    if (event.big) {
      addBlood(x, z, event.b, event.k);
    }
    if (event.helmet) {
      addHelmet(x, z, { x: event.fx, z: event.fz }, teamOf(event.b));
      toastOneOf(['HELMET OFF!', 'LID GONE!', 'BUCKET OFF!']);
    }
  }
  shakeScreen(0.15 + 0.3 * (event.k ?? DEFAULT_HIT_POWER));
  growl('grunt', event.big ? 1 : 0.6);
  if (event.big) {
    setTimeout(() => growl('ugh', 0.9), 120);
  }
}

// ---- The end of a game ----

function onGameOver(event) {
  const [home, away] = TEAMS.map(({ team }) => team.abbr);
  banner(
    `<b>${escapeHtml(teamName(event.winner).toUpperCase())} WIN!</b>` +
      `<span>FINAL: ${home} ${event.score[0]} – ${event.score[1]} ${away}</span>`,
    6,
  );
  playFanfare();
  setTimeout(() => {
    cheer(1);
    applause(1, 5);
  }, 200);
  setTimeout(() => growl('roar'), 600);
  if (story.isPlaying) {
    finishStoryGame(event.winner === teamOf(game.mySlot));
  }
  planStatsScreen(event.score, event.winner);
}

// ---- Everything else ----

function describeDeke(event) {
  if (event.goalie) {
    return pickOne(['FAKED OUT!', 'WRONG WAY, GOALIE!', 'SOLD HIM!']);
  }
  if (event.bots) {
    return pickOne(['DANGLE!', 'SILKY MITTS!', 'ANKLES BROKEN!']);
  }
  return 'DEKE!';
}

function onSave(event) {
  if (Math.random() < 0.4) {
    growl('hah', 0.8);
  }
  toastOneOf(SAVE_SHOUTS[event.how] ?? PAD_SAVE_SHOUTS);
}

const REACTIONS = {
  goal: onGoal,
  hit: onHit,
  over: onGameOver,
  save: onSave,
  deflect: () => toastOneOf(['TIP-IN!', 'DEFLECTED!']),
  post() {
    toastOneOf(['POST!', 'IRON!', 'PING!']);
    growl('hah', 0.8);
  },
  spin: () => toastOneOf(['SPIN-O-RAMA!', 'SPIN MOVE!', 'WHAT A SPIN!']),
};

// Only for what the player did, or what was done to the player
const OWN_REACTIONS = {
  saucer: () => toastOneOf(['SAUCER!', 'FLYING SAUCER!']),
  deke: (event) => toast(describeDeke(event)),
  evade: () => toast('DODGED!'),
  steal: () => toast('STOLEN!'),
};

const CROWD_REACTIONS = {
  goal: () => exciteCrowd({ cheer: 5 }),
  over: () => exciteCrowd({ cheer: 9 }),
  hit(event) {
    if (event.big) {
      ooh(0.6 + 0.6 * (event.k ?? DEFAULT_HIT_POWER));
      exciteCrowd({ ooh: 0.8 });
      setTimeout(() => cheer(0.25), 300);
    }
  },
  post() {
    ooh(1);
    exciteCrowd({ ooh: 0.9 });
  },
  save: (event) => applause(event.spd > 170 ? 0.7 : 0.35),
  deke(event) {
    if (event.goalie) {
      cheer(0.25);
    }
  },
  spin: () => cheer(0.3),
};

export function handleEvent(event) {
  if (isSpectacle()) {
    // Behind the title screen only a goal is worth showing
    if (event.t === 'goal') {
      onGoal(event);
    }
    return;
  }
  playEventSound(event.t);
  countStats(event);
  CROWD_REACTIONS[event.t]?.(event);
  REACTIONS[event.t]?.(event);
  if ([event.p, event.a, event.b].includes(game.mySlot)) {
    OWN_REACTIONS[event.t]?.(event);
  }
}
