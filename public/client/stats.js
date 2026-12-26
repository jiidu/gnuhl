// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Game stats, counted from events, and the three stars of the game.
import { jerseyNumber, playerName } from './hud.js';
import { teamOf } from './teams.js';

const blankStats = () => ({
  players: [0, 1, 2, 3].map(() => ({ goals: 0, assists: 0, shots: 0, hits: 0, steals: 0 })),
  saves: [0, 0], // by team
  shotsOnGoal: [0, 0],
});

let stats = blankStats();

export function resetStats() {
  stats = blankStats();
}

function addToPlayer(slot, stat) {
  if (stats.players[slot]) {
    stats.players[slot][stat]++;
  }
}

export function countStats(event) {
  switch (event.t) {
    case 'wrist':
    case 'slap':
      addToPlayer(event.p, 'shots');
      break;
    case 'hit':
      addToPlayer(event.a, 'hits');
      break;
    case 'steal':
      addToPlayer(event.p, 'steals');
      break;
    case 'goal':
      addToPlayer(event.scorer, 'goals');
      addToPlayer(event.assist, 'assists');
      stats.shotsOnGoal[event.team]++;
      break;
    case 'save':
      // The goalie in net k plays for the other team; a save is a shot on goal for the shooters
      stats.saves[1 - event.goal]++;
      stats.shotsOnGoal[event.goal]++;
      break;
  }
}

// [label, home, away]
export function teamStats() {
  const hits = [0, 0];
  stats.players.forEach((player, slot) => {
    hits[teamOf(slot)] += player.hits;
  });
  return [
    ['SHOTS', ...stats.shotsOnGoal],
    ['HITS', ...hits],
    ['SAVES', ...stats.saves],
  ];
}

const countOf = (count, noun) => `${count} ${noun}${count === 1 ? '' : 'S'}`;

function playerCandidate(player, slot) {
  const { goals, assists, shots, hits, steals } = player;
  const reasons = [];
  if (goals) {
    reasons.push(countOf(goals, 'GOAL'));
  }
  if (assists) {
    reasons.push(countOf(assists, 'ASSIST'));
  }
  if (!goals && !assists && hits) {
    reasons.push(countOf(hits, 'HIT'));
  }
  const homeEdge = teamOf(slot) === 0 ? 0.01 : 0; // a tie goes to the home team
  return {
    name: `#${jerseyNumber(slot)} ${playerName(slot)}`,
    team: teamOf(slot),
    points: goals * 3 + assists * 2 + hits * 0.6 + steals * 0.4 + shots * 0.15 + homeEdge,
    why: reasons.join(' · '),
  };
}

function goalieCandidate(team, score) {
  const saves = stats.saves[team];
  const goalsAgainst = score[1 - team];
  return {
    name: 'GOALIE',
    team,
    points: saves * 0.45 - goalsAgainst * 0.5,
    why: countOf(saves, 'SAVE'),
  };
}

// Goals and assists count most, then hits and steals; a busy goalie can earn a star too
export function threeStars(score) {
  return [
    ...stats.players.map(playerCandidate),
    goalieCandidate(0, score),
    goalieCandidate(1, score),
  ]
    .sort((a, b) => b.points - a.points)
    .slice(0, 3);
}
