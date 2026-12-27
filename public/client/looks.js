// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// What each player on the ice looks like: the own player, the bot teammate in a game
// against bots and, online, the other people.
import { cleanLook } from '../look.js';
import { lookOfTeammate, ownLook } from './own-player.js';
import { game, teammateSlot } from './state.js';

const NOBODY = [null, null, null, null];

let othersLooks = NOBODY; // by slot, from the room

// The look of a customized player, or null for the others
export function lookOf(slot) {
  if (slot === game.mySlot) {
    return ownLook;
  }
  const isOwnTeammate = game.mode === 'local' && slot === teammateSlot(game.mySlot);
  return isOwnTeammate ? lookOfTeammate() : othersLooks[slot];
}

// looks: by slot, from the server or a host, so anything may come
export function useLooks(looks) {
  othersLooks = NOBODY.map((nobody, slot) => (looks?.[slot] ? cleanLook(looks[slot]) : nobody));
}

export function forgetLooks() {
  othersLooks = NOBODY;
}
