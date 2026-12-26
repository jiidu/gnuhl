// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Touch controls: the same one button as the mouse, on a touch screen held sideways.
//   left thumb, anywhere on the left half: a thumbstick for skating
//   right thumb, anywhere on the right half: moves the stick (and aims) the way the finger goes
//   A: the button. With the puck: a short tap = pass, a little longer = shot, a long hold =
//      slapshot. Without it: a dash (into a man: a body check), or a call for a pass.
//   Gestures with the right thumb, with the puck:
//      a quick flick = a shot (a saucer pass if flicked at a teammate) in the flick's direction
//      pull back away from the goal, then flick = a slapshot
//   II: pause
import * as Sim from '../../sim.js';
import { unlockAudio } from '../audio/context.js';
import { isTouchScreen } from '../canvas.js';
import { $ } from '../dom.js';
import { screen, toggleMenu } from '../menus/screens.js';
import { isReplayPlaying } from '../replay.js';
import { game, isSpectacle } from '../state.js';
import { teamOf } from '../teams.js';
import { capturePointer, ownPlayer, tapButton } from './input.js';

const BLADE_PER_PIXEL = 0.3; // rink units of blade offset per screen pixel of drag
const SHOT_PRESS_SECONDS = 0.22; // a flick presses the button this long: a shot, not a pass
const AIM_LENGTH = 30; // rink units, long enough for the simulation to take it as an aim

// Distances are in screen pixels
const KNOB_REACH = 48; // how far the drawn knob follows the thumb
const SKATE_DEAD_ZONE = 8;
const FULL_SPEED_DRAG = 44;
const STICK_DEAD_ZONE = 6;
const PULL_BACK_LENGTH = 28;

const FLICK_WINDOW_MS = 90; // the speed of a finger is measured over this long
const FLICK_SPEED = 0.9; // pixels per millisecond
const FLICK_LENGTH = 26;
const FLICK_OVER_SPEED = 0.3; // slower than this and the finger can flick again

const touchLayer = $('touch');

const touch = {
  skate: null, // the left thumb, see newThumb
  stick: null, // the right thumb
  buttonPointer: null, // the pointer that holds A down
  slapLoading: false, // pulled back for a slapshot
  flicked: false, // this flick has already fired
  pressLeft: 0, // seconds left of a timed press made by a flick
  aimLeft: 0, // seconds left of the aim a flick set
  aimX: 0,
  aimZ: 0,
};

function newThumb(e) {
  return {
    id: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    x: e.clientX,
    y: e.clientY,
    recent: [{ time: e.timeStamp, x: e.clientX, y: e.clientY }],
  };
}

function dragOf(thumb) {
  const x = thumb.x - thumb.startX;
  const y = thumb.y - thumb.startY;
  return { x, y, length: Math.hypot(x, y) };
}

const hasPuck = () => !!ownPlayer() && game.view.pk[2] === game.mySlot;

// How directly a movement on the screen goes towards the goal the player attacks: 1 = straight at
// it, -1 = straight away. Team 0 attacks upwards and team 1 downwards.
function towardsGoal(y, length) {
  const goalDirection = teamOf(game.mySlot) === 0 ? -1 : 1;
  return (y * goalDirection) / (length || 1);
}

// ---- Gestures ----

function aimAt(x, y, seconds) {
  const length = Math.hypot(x, y) || 1;
  touch.aimX = (x / length) * AIM_LENGTH;
  touch.aimZ = (y / length) * AIM_LENGTH;
  touch.aimLeft = seconds;
}

function flickShot(x, y) {
  aimAt(x, y, SHOT_PRESS_SECONDS + 0.15);
  if (touch.slapLoading) {
    touch.slapLoading = false; // letting go of the loaded slapshot fires it
  } else {
    touch.pressLeft = SHOT_PRESS_SECONDS;
  }
}

// The finger's movement within the last moments
function measureFinger(thumb, time) {
  thumb.recent.push({ time, x: thumb.x, y: thumb.y });
  while (thumb.recent.length > 2 && time - thumb.recent[0].time > FLICK_WINDOW_MS) {
    thumb.recent.shift();
  }
  const [first] = thumb.recent;
  const x = thumb.x - first.x;
  const y = thumb.y - first.y;
  const length = Math.hypot(x, y);
  return { x, y, length, speed: length / Math.max(1, time - first.time) };
}

function readStickGestures(thumb, time) {
  const movement = measureFinger(thumb, time);
  const drag = dragOf(thumb);
  const pulledBack = drag.length > PULL_BACK_LENGTH && towardsGoal(drag.y, drag.length) < -0.5;
  if (hasPuck() && !touch.slapLoading && pulledBack) {
    touch.slapLoading = true;
    touch.flicked = false;
  }
  const isFlick = movement.speed > FLICK_SPEED && movement.length > FLICK_LENGTH;
  if (isFlick && !touch.flicked) {
    touch.flicked = true;
    if (hasPuck()) {
      flickShot(movement.x, movement.y);
    } else if (towardsGoal(movement.y, movement.length) > 0.25) {
      tapButton(); // without the puck: a dash, or a call for a pass
    }
  } else if (movement.speed < FLICK_OVER_SPEED) {
    touch.flicked = false;
  }
}

// Let go with a slapshot loaded and no flick: it goes at the middle of the goal
function releaseSlapshot() {
  const me = ownPlayer();
  if (me) {
    const goal = Sim.GOALS[teamOf(game.mySlot)];
    aimAt(Sim.MID - me[Sim.PLAYER.X], goal.z - me[Sim.PLAYER.Z], 0.25);
  }
  touch.slapLoading = false;
}

// ---- Fingers ----

function handleFingerDown(e) {
  e.preventDefault();
  unlockAudio();
  const button = e.target.closest?.('.tbtn');
  if (button?.id === 't-pause') {
    toggleMenu();
    return;
  }
  if (button?.id === 't-a') {
    touch.buttonPointer = e.pointerId;
    tapButton();
    button.classList.add('on');
  } else if (e.clientX < innerWidth / 2) {
    if (touch.skate) {
      return;
    }
    touch.skate = newThumb(e);
  } else {
    if (touch.stick) {
      return;
    }
    touch.stick = newThumb(e);
    touch.flicked = false;
  }
  capturePointer(touchLayer, e);
}

function handleFingerMove(e) {
  const thumb = [touch.skate, touch.stick].find((candidate) => candidate?.id === e.pointerId);
  if (!thumb) {
    return;
  }
  e.preventDefault();
  thumb.x = e.clientX;
  thumb.y = e.clientY;
  if (thumb === touch.stick) {
    readStickGestures(thumb, e.timeStamp);
  }
}

function handleFingerUp(e) {
  if (touch.buttonPointer === e.pointerId) {
    touch.buttonPointer = null;
    $('t-a').classList.remove('on');
  } else if (touch.skate?.id === e.pointerId) {
    touch.skate = null;
  } else if (touch.stick?.id === e.pointerId) {
    if (touch.slapLoading) {
      releaseSlapshot();
    }
    touch.stick = null;
  }
}

// ---- Every frame ----

function drawThumb(ring, knob, thumb) {
  ring.hidden = !thumb;
  knob.hidden = !thumb;
  if (!thumb) {
    return;
  }
  const drag = dragOf(thumb);
  const share = drag.length > KNOB_REACH ? KNOB_REACH / drag.length : 1;
  ring.style.left = thumb.startX + 'px';
  ring.style.top = thumb.startY + 'px';
  knob.style.left = thumb.startX + drag.x * share + 'px';
  knob.style.top = thumb.startY + drag.y * share + 'px';
}

// The touch layer is shown only in play, on touch screens
export function updateTouch(dt) {
  const isInUse = isTouchScreen() && !screen && !isSpectacle() && !isReplayPlaying();
  touchLayer.hidden = !isInUse;
  if (!isInUse) {
    touch.skate = null;
    touch.stick = null;
    touch.buttonPointer = null;
    touch.slapLoading = false;
    touch.pressLeft = 0;
  }
  touch.aimLeft = Math.max(0, touch.aimLeft - dt);
  touch.pressLeft = Math.max(0, touch.pressLeft - dt);
  drawThumb($('t-ring'), $('t-knob'), touch.skate);
  drawThumb($('t-sring'), $('t-sknob'), touch.stick);
  $('t-sknob').classList.toggle('load', touch.slapLoading);
}

export function addTouchInput(input) {
  if (touch.skate) {
    const drag = dragOf(touch.skate);
    if (drag.length > SKATE_DEAD_ZONE) {
      const push = Math.min(1, drag.length / FULL_SPEED_DRAG);
      input.mx = (drag.x / drag.length) * push;
      input.mz = (drag.y / drag.length) * push;
    }
  }
  if (touch.aimLeft > 0) {
    input.ax = touch.aimX;
    input.az = touch.aimZ;
  } else if (touch.stick) {
    const drag = dragOf(touch.stick);
    if (drag.length > STICK_DEAD_ZONE) {
      input.ax = drag.x * BLADE_PER_PIXEL;
      input.az = drag.y * BLADE_PER_PIXEL;
    }
  }
  if (touch.buttonPointer !== null || touch.slapLoading || touch.pressLeft > 0) {
    input.shoot = true;
  }
}

export function initTouch() {
  touchLayer.addEventListener('pointerdown', handleFingerDown);
  touchLayer.addEventListener('pointermove', handleFingerMove);
  touchLayer.addEventListener('pointerup', handleFingerUp);
  touchLayer.addEventListener('pointercancel', handleFingerUp);
  touchLayer.addEventListener('contextmenu', (e) => e.preventDefault());
}
