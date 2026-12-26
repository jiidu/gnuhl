// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// What each player on the ice looks like: the own player and, online, the other people.
import { cleanLook } from '../look.js';
import { ownLook } from './own-player.js';
import { game } from './state.js';

const NOBODY = [null, null, null, null];

let othersLooks = NOBODY; // by slot, from the room

// The look of a customized player, or null for a bot and for a player without one
export const lookOf = (slot) => (slot === game.mySlot ? ownLook : othersLooks[slot]);

// looks: by slot, from the server or a host, so anything may come
export function useLooks(looks) {
  othersLooks = NOBODY.map((nobody, slot) => (looks?.[slot] ? cleanLook(looks[slot]) : nobody));
}

export function forgetLooks() {
  othersLooks = NOBODY;
}
