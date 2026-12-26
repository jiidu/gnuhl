// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Game stats counted from events, and the screen that shows them after a game.
import * as Sim from '../sim.js';
import { $, esc } from './dom.js';
import { decals, face, marks } from './graphics/effects.js';
import { pname, setText } from './hud.js';
import { clearNetCountdown, intro } from './intro.js';
import { screen, show } from './menus/screens.js';
import { counted, netGame } from './modes.js';
import { closeNet } from './net/online.js';
import { endReplay } from './replay.js';
import { game } from './state.js';
import { NUMS, TEAMS, applyTeams, tName } from './teams.js';

export const blankStats = () => ({
  p: [0, 1, 2, 3].map(() => ({ g: 0, a: 0, sh: 0, hit: 0, st: 0, dk: 0, ps: 0 })),
  sv: [0, 0],
  sog: [0, 0],
});

export function countStats(e) {
  const P = game.stats.p;
  switch (e.t) {
    case 'wrist':
    case 'slap':
      if (P[e.p]) {
        P[e.p].sh++;
      }
      break;
    case 'pass':
    case 'saucer':
      if (P[e.p]) {
        P[e.p].ps++;
      }
      break;
    case 'hit':
      if (P[e.a]) {
        P[e.a].hit++;
      }
      break;
    case 'steal':
      if (P[e.p]) {
        P[e.p].st++;
      }
      break;
    case 'deke':
    case 'spin':
      if (P[e.p]) {
        P[e.p].dk++;
      }
      break;
    case 'goal':
      if (P[e.scorer]) {
        P[e.scorer].g++;
      }
      if (P[e.assist]) {
        P[e.assist].a++;
      }
      game.stats.sog[e.team]++;
      break;
    // the goalie in net k plays for the other team; a save is a shot on goal for the shooting team
    case 'save':
      game.stats.sv[1 - e.goal]++;
      game.stats.sog[e.goal]++;
      break;
  }
}

// End of game: after the celebration, show the final score, three stars and stats
export function showStats() {
  game.statsAt = -1;
  const info = game.overInfo || { score: game.lastView ? game.lastView.sc : [0, 0], winner: 0 };
  $('fs-home').textContent = TEAMS[0].team.abbr;
  $('fs-away').textContent = TEAMS[1].team.abbr;
  $('fs-a').textContent = info.score[0];
  $('fs-b').textContent = info.score[1];
  $('fs-st-home').style.background = `linear-gradient(${TEAMS[0].J} 0 50%, ${TEAMS[0].W} 50%)`;
  $('fs-st-away').style.background = `linear-gradient(${TEAMS[1].J} 0 50%, ${TEAMS[1].W} 50%)`;
  $('fs-winner').textContent = tName(info.winner).toUpperCase() + ' WIN!';
  // Three stars: goals and assists count most, then hits and steals; a busy goalie can earn one too
  const P = game.stats.p;
  const cands = P.map((q, i) => ({
    name: '#' + NUMS[i] + ' ' + pname(i),
    team: i < 2 ? 0 : 1,
    sc: q.g * 3 + q.a * 2 + q.hit * 0.6 + q.st * 0.4 + q.sh * 0.15 + (i < 2) * 0.01,
    why: [
      q.g && q.g + (q.g > 1 ? ' GOALS' : ' GOAL'),
      q.a && q.a + (q.a > 1 ? ' ASSISTS' : ' ASSIST'),
      !q.g && !q.a && q.hit && q.hit + (q.hit > 1 ? ' HITS' : ' HIT'),
    ]
      .filter(Boolean)
      .join(' · '),
  }));
  for (const t of [0, 1]) {
    cands.push({
      name: 'GOALIE',
      team: t,
      sc: game.stats.sv[t] * 0.45 - info.score[1 - t] * 0.5,
      why: game.stats.sv[t] + (game.stats.sv[t] === 1 ? ' SAVE' : ' SAVES'),
    });
  }
  cands.sort((a, b) => b.sc - a.sc);
  $('stars').innerHTML = cands
    .slice(0, 3)
    .map(
      (c, k) =>
        `<li><span class="s">${'★'.repeat(k + 1)}</span>${esc(c.name)} · ${esc(TEAMS[c.team].team.abbr)}<span class="why">${c.why}</span></li>`,
    )
    .join('');
  // Just three numbers side by side
  const hits = (t) => P[t * 2].hit + P[t * 2 + 1].hit;
  const rows = [
    ['SHOTS', game.stats.sog[0], game.stats.sog[1]],
    ['HITS', hits(0), hits(1)],
    ['SAVES', game.stats.sv[0], game.stats.sv[1]],
  ];
  $('team-stats').innerHTML = rows
    .map(
      ([k, a, b]) =>
        `<tr><td class="n${a > b ? ' lead' : ''}">${a}</td><td class="k">${k}</td><td class="n${b > a ? ' lead' : ''}">${b}</td></tr>`,
    )
    .join('');
  if (counted()) {
    game.paused = true;
  }
  // Online: the room's break decides when the next game starts; the button leaves for the menu
  game.statsAuto = netGame() ? 0 : 30;
  $('btn-stats-ok').textContent = netGame() ? 'BACK TO MENU' : 'CONTINUE';
  $('stats-auto').textContent = '';
  show('stats');
}

export function statsDone() {
  if (!netGame()) {
    return leaveStats();
  }
  game.statsAuto = 0;
  game.overInfo = null;
  game.stats = blankStats();
  show('');
}

// The break after an online game: count down to the next one, and close the stats when it starts
export function netBreak(v) {
  if (screen !== 'stats' || !netGame()) {
    return;
  }
  if (v.ph === 'over') {
    setText($('stats-auto'), 'ot', v.ot > 0 ? 'NEXT GAME IN ' + Math.ceil(v.ot) : '');
  } else {
    statsDone();
  }
}

export function leaveStats() {
  game.statsAuto = 0;
  game.overInfo = null;
  game.stats = blankStats();
  intro.step = -1;
  intro.cd.innerHTML = '';
  clearNetCountdown();
  game.hold = false;
  game.foDone = false;
  if (game.mode === 'tv' && game.tvBack) {
    applyTeams(game.tvBack[0], game.tvBack[1]);
    game.tvBack = null;
  } // GnuTV does not change the player's own teams
  if (game.replay) {
    endReplay();
  }
  closeNet();
  game.mode = 'attract';
  game.mySlot = -1;
  game.paused = false;
  game.state = Sim.createState();
  game.prevSnap = game.curSnap = null;
  decals.length = 0;
  marks.length = 0;
  face.forEach((f) => {
    f.teeth = 0;
    f.bruise = false;
  });
  show('menu');
}

export function initStats() {
  $('btn-stats-ok').addEventListener('click', () => (netGame() ? leaveStats() : statsDone()));
}
