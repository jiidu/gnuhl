// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// What the player sees and hears when something happens in the game.
import { applause, cheer, ooh } from './audio/crowd-sounds.js';
import { SFX, fanfare } from './audio/effects.js';
import { growl, grunt, shout } from './audio/growls.js';
import { esc, pick } from './dom.js';
import { crowdMood } from './graphics/crowd.js';
import { decals, face, flyers, shakeScreen, sparks } from './graphics/effects.js';
import { banner, pname, toast } from './hud.js';
import { game } from './state.js';
import { countStats } from './stats.js';
import { TEAMS, tName } from './teams.js';

export function handleEvent(e) {
  if (game.mode === 'attract' && e.t !== 'goal') {
    return;
  }
  if (SFX[e.t] && game.mode !== 'attract') {
    SFX[e.t]();
  }
  if (game.mode !== 'attract') {
    countStats(e);
    crowdReact(e);
  }
  const mine = e.p === game.mySlot || e.a === game.mySlot || e.b === game.mySlot;
  switch (e.t) {
    case 'goal': {
      game.replay = { goalT: game.time, startAt: game.time + 1.3, frames: null };
      setTimeout(
        () => shout(pick(['OH BABY!', 'WHAT A GOAL!', 'SCORE!', 'YEAH BABY!', 'TOP SHELF!'])),
        350,
      );
      const how = e.how || '';
      const tag =
        e.deflected || /tip/.test(how)
          ? 'TIP-IN FROM THE SLOT'
          : /dangle/.test(how)
            ? 'DANGLED THE GOALIE'
            : /onetimer/.test(how)
              ? 'ONE-TIMER'
              : /screen/.test(how)
                ? 'THROUGH THE SCREEN'
                : e.kind === 'slap'
                  ? 'CANNON SLAPSHOT'
                  : e.kind === 'wrist'
                    ? 'WRIST SHOT'
                    : '';
      banner(
        '<b>GOAL!</b><span>' +
          esc(e.scorer >= 0 ? pname(e.scorer) : 'OWN GOAL') +
          '</span>' +
          (tag ? '<span class="y">' + tag + '</span>' : '') +
          (e.saucer ? '<span class="y">OFF A SAUCER PASS</span>' : '') +
          (e.assist >= 0 ? '<span class="g">ASSIST: ' + esc(pname(e.assist)) + '</span>' : ''),
      );
      break;
    }
    case 'deflect':
      toast(pick(['TIP-IN!', 'DEFLECTED!']));
      break;
    case 'post':
      toast(pick(['POST!', 'IRON!', 'PING!']));
      growl('hah', 0.8);
      break;
    case 'call':
      if (e.k === 'pass') {
        shout(pick(['HEY! PASS!', 'OVER HERE!', 'GIVE IT!']), true);
      } else {
        shout(pick(['SHOOT!', 'PUT IT ON NET!', 'FIRE AWAY!']), true);
      }
      break;
    case 'saucer':
      if (mine) {
        toast(pick(['SAUCER!', 'FLYING SAUCER!']));
      }
      break;
    case 'save':
      if (Math.random() < 0.4) {
        growl('hah', 0.8);
      }
      toast(
        e.how === 1
          ? pick(['GLOVE SAVE!', 'SNAGGED!'])
          : e.how === 2
            ? pick(['BLOCKER!', 'DENIED!'])
            : pick(['PAD SAVE!', 'THE WALL!', 'NOT TODAY!']),
      );
      break;
    case 'hit': {
      toast(
        e.b === game.mySlot
          ? pick(['GET UP!', 'FLATTENED!', 'OUCH!'])
          : pick(['CRUSHED!', 'INTO THE BOARDS!', 'BONE CRUSHER!', 'TIMBER!']),
      );
      const vp = game.lastView && game.lastView.p[e.b];
      if (vp) {
        sparks.push({ x: vp[0], z: vp[1], t: 0.45, seed: Math.random() });
        if (e.big) {
          for (let k = 0; k < 10 + Math.round((e.k ?? 0.6) * 14); k++) {
            decals.push({
              x: vp[0] + (Math.random() - 0.5) * 12,
              z: vp[1] + (Math.random() - 0.5) * 8,
              w: 1 + ((Math.random() * 3) | 0),
              c: Math.random() < 0.5 ? '#a80020' : '#d82800',
            });
          }
          for (let k = 0; k < 3; k++) {
            decals.push({
              x: vp[0] + (Math.random() - 0.5) * 4,
              z: vp[1] + k * 0.9,
              w: 4,
              c: '#a80020',
            });
          }
          const k2 = e.k ?? 0.6;
          const nT = (Math.random() < 0.3 + 0.5 * k2 ? 1 : 0) + (Math.random() < 0.25 * k2 ? 1 : 0);
          for (let k = 0; k < nT; k++) {
            decals.push({
              x: vp[0] + (Math.random() - 0.5) * 14,
              z: vp[1] + (Math.random() - 0.5) * 8,
              tooth: true,
            });
          }
          face[e.b].teeth += nT;
          face[e.b].bruise = true;
          decals.push({ x: vp[0], z: vp[1] + 2, w: 6, c: '#a80020', big: true });
          while (decals.length > 400) {
            decals.shift();
          }
        }
      }
      if (e.helmet && vp) {
        // the helmet flies off in the direction of the hit, spinning, and lands on the ice
        flyers.push({
          x: vp[0],
          z: vp[1],
          vx: (e.fx || 0) * 45 + (Math.random() - 0.5) * 30,
          vz: (e.fz || 0) * 45 + (Math.random() - 0.5) * 30,
          h: 26,
          vh: 60 + Math.random() * 30,
          team: e.b < 2 ? 0 : 1,
          spin: Math.random() * 6,
        });
        toast(pick(['HELMET OFF!', 'LID GONE!', 'BUCKET OFF!']));
      }
      shakeScreen(0.15 + 0.3 * (e.k ?? 0.5));
      grunt(e.big ? 1 : 0.6);
      if (e.big) {
        setTimeout(() => growl('ugh', 0.9), 120);
      }
      break;
    }
    case 'deke':
      if (mine) {
        toast(
          e.goalie
            ? pick(['FAKED OUT!', 'WRONG WAY, GOALIE!', 'SOLD HIM!'])
            : e.bots
              ? pick(['DANGLE!', 'SILKY MITTS!', 'ANKLES BROKEN!'])
              : 'DEKE!',
        );
      }
      break;
    case 'evade':
      if (mine) {
        toast('DODGED!');
      }
      break;
    case 'spin':
      toast(pick(['SPIN-O-RAMA!', 'SPIN MOVE!', 'WHAT A SPIN!']));
      break;
    case 'steal':
      if (mine) {
        toast('STOLEN!');
      }
      break;
    case 'over':
      banner(
        '<b>' +
          esc(tName(e.winner).toUpperCase()) +
          ' WIN!</b><span>FINAL: ' +
          TEAMS[0].team.abbr +
          ' ' +
          e.score[0] +
          ' – ' +
          e.score[1] +
          ' ' +
          TEAMS[1].team.abbr +
          '</span>',
        6,
      );
      fanfare();
      setTimeout(() => {
        cheer(1);
        applause(1, 5);
      }, 200);
      setTimeout(() => growl('roar'), 600);
      game.overInfo = { score: e.score.slice(), winner: e.winner };
      game.statsAt = game.time + 6.5;
      break;
  }
}

function crowdReact(e) {
  switch (e.t) {
    case 'goal':
      crowdMood.cheer = 5;
      break;
    case 'over':
      crowdMood.cheer = 9;
      break;
    case 'hit':
      if (e.big) {
        ooh(0.6 + 0.6 * (e.k ?? 0.5));
        crowdMood.ooh = 0.8;
        setTimeout(() => cheer(0.25), 300);
      }
      break;
    case 'post':
      ooh(1);
      crowdMood.ooh = 0.9;
      break;
    case 'save':
      applause(e.spd > 170 ? 0.7 : 0.35);
      break;
    case 'deke':
      if (e.goalie) {
        cheer(0.25);
      }
      break;
    case 'spin':
      cheer(0.3);
      break;
  }
}
