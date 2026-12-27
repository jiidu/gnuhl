// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The rows that change what a player looks like, the same for the own player and the teammate. See
// character.js for what a row is.
import { CHARACTER_CHOICES, MAX_NUMBER, TEAMS_OWN, TONE_COUNT } from '../../look.js';
import { nextIndex, nextOf } from './choices.js';
import { characterOf } from '../graphics/sprites.js';
import { STICKS, TAPES } from '../own-player.js';

// look(): the look as it is now. otherNumber(): the number that the other one of the two has.
// slot: his place in the home team. change(changes): saves them.
export function createLookRows({ look, otherNumber, slot, change }) {
  const character = () => characterOf(0, look());
  const tone = () => look().tone ?? character().usualTone(slot);

  function changeCharacter(direction) {
    // The colours of another character are different ones
    change({ character: nextOf(CHARACTER_CHOICES, look().character, direction), tone: null });
  }

  function changeNumber(direction) {
    const step = (number) => 1 + nextIndex(number - 1, direction, MAX_NUMBER);
    const number = step(look().number);
    change({ number: number === otherNumber() ? step(number) : number });
  }

  return {
    character: {
      label: () => 'CHARACTER',
      text: () => (look().character === TEAMS_OWN ? "TEAM'S OWN" : character().name),
      change: changeCharacter,
    },
    tone: {
      label: () => character().toneLabel,
      text: () => character().tones[tone()].name,
      change: (direction) => change({ tone: nextIndex(tone(), direction, TONE_COUNT) }),
    },
    stick: {
      label: () => 'STICK',
      text: () => STICKS[look().stick].name,
      change: (direction) => change({ stick: nextIndex(look().stick, direction, STICKS.length) }),
    },
    tape: {
      label: () => 'TAPE',
      text: () => TAPES[look().tape].name,
      change: (direction) => change({ tape: nextIndex(look().tape, direction, TAPES.length) }),
    },
    number: {
      label: () => 'NUMBER',
      text: () => String(look().number),
      change: changeNumber,
      type: (text) => change({ number: Number(text) }), // the number can also be typed
    },
  };
}
