// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Keyboard, mouse and gamepad. Keyboard: skating only (and Esc). Mouse: moving it moves the stick
// and aims; the left button is the one button for everything (with the puck: pass, shot or slapshot;
// without it: a dash, or a call for a pass). The same button is RT on a gamepad and A on a touch
// screen.
//
// (The browser's right-click menu is blocked by a small script at the top of index.html. Firefox
// still opens it for Shift + right click whatever a page does, so the game has no Shift key.)
import { PLAYER } from '../../sim.js';
import { unlockAudio } from '../audio/context.js';
import { VIEW_HEIGHT, VIEW_WIDTH, canvas, fitToWindow, isTouchScreen } from '../canvas.js';
import { screenToRink } from '../graphics/camera.js';
import { toggleMenu } from '../menus/screens.js';
import { game } from '../state.js';
import { addTouchInput } from './touch.js';

const SCROLL_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

const heldKeys = new Set();
const isHeld = (...codes) => codes.some((code) => heldKeys.has(code));

// The position is in canvas pixels
export const mouse = { x: -1, y: -1, isPressed: false, isInside: false };

export const ownPlayer = () => (game.view && game.mySlot >= 0 ? game.view.p[game.mySlot] : null);

// A tap can begin and end between two steps of the game, so it is kept until the next step
let wasTapped = false;

export function tapButton() {
  wasTapped = true;
}

export function takeInput(input) {
  const taken = wasTapped ? { ...input, shoot: true } : { ...input };
  wasTapped = false;
  return taken;
}

// ---- Gamepad: the standard mapping ----

const PAD = { A: 0, X: 2, RT: 7, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const MOVE_DEAD_ZONE = 0.25;
const AIM_DEAD_ZONE = 0.3;
const PAD_AIM_LENGTH = 12; // rink units: the stick fully out

let wasStartPressed = false;

function addGamepadInput(pad, input) {
  const [moveX = 0, moveZ = 0, aimX = 0, aimZ = 0] = pad.axes;
  if (Math.hypot(moveX, moveZ) > MOVE_DEAD_ZONE) {
    input.mx = moveX;
    input.mz = moveZ;
  }
  if (Math.hypot(aimX, aimZ) > AIM_DEAD_ZONE) {
    input.ax = aimX * PAD_AIM_LENGTH;
    input.az = aimZ * PAD_AIM_LENGTH;
  }
  const isPressed = (button) => !!pad.buttons[button]?.pressed;
  if (isPressed(PAD.LEFT)) {
    input.mx = -1;
  }
  if (isPressed(PAD.RIGHT)) {
    input.mx = 1;
  }
  if (isPressed(PAD.UP)) {
    input.mz = -1;
  }
  if (isPressed(PAD.DOWN)) {
    input.mz = 1;
  }
  if (isPressed(PAD.RT) || isPressed(PAD.X) || isPressed(PAD.A)) {
    input.shoot = true;
  }
  if (isPressed(PAD.START) && !wasStartPressed) {
    toggleMenu();
  }
  wasStartPressed = isPressed(PAD.START);
}

// ---- Everything together ----

// mx, mz: where to skate. ax, az: where the stick points, from the player. shoot: the one button.
export function readInput() {
  const input = {
    mx: Number(isHeld('KeyD', 'ArrowRight')) - Number(isHeld('KeyA', 'ArrowLeft')),
    mz: Number(isHeld('KeyS', 'ArrowDown')) - Number(isHeld('KeyW', 'ArrowUp')),
    ax: 0,
    az: 0,
    shoot: mouse.isPressed,
  };
  const me = ownPlayer();
  if (me && mouse.isInside && mouse.x >= 0) {
    const target = screenToRink(mouse.x, mouse.y);
    input.ax = target.x - me[PLAYER.X];
    input.az = target.z - me[PLAYER.Z];
  }
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (pad) {
      addGamepadInput(pad, input);
    }
  }
  addTouchInput(input);
  return input;
}

// ---- Listeners ----

function handleKeyDown(e) {
  if (e.target.tagName === 'INPUT') {
    if (e.code === 'Enter') {
      e.target.dispatchEvent(new Event('submit-enter'));
    }
    return;
  }
  if (SCROLL_KEYS.includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === 'Escape') {
    toggleMenu();
    return;
  }
  heldKeys.add(e.code);
}

const isMouse = (e) => e.pointerType !== 'touch' && e.pointerType !== 'pen';

function moveMouse(e) {
  const box = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - box.left) * VIEW_WIDTH) / box.width;
  mouse.y = ((e.clientY - box.top) * VIEW_HEIGHT) / box.height;
}

function handlePointerDown(e) {
  unlockAudio();
  if (!isMouse(e)) {
    if (!isTouchScreen()) {
      document.body.classList.add('touch');
      fitToWindow();
    }
    return;
  }
  moveMouse(e);
  if (e.button === 0) {
    mouse.isPressed = true;
    tapButton();
  }
  capturePointer(canvas, e);
  e.preventDefault();
}

// Keeps the pointer's events coming when it leaves the element
export function capturePointer(element, e) {
  try {
    element.setPointerCapture(e.pointerId);
  } catch {
    // The pointer is already gone: there is nothing to follow
  }
}

export function initInput() {
  addEventListener('keydown', handleKeyDown);
  addEventListener('keyup', (e) => heldKeys.delete(e.code));
  addEventListener('blur', () => {
    heldKeys.clear();
    mouse.isPressed = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (isMouse(e)) {
      moveMouse(e);
      mouse.isInside = true;
    }
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.isInside = false;
  });
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerup', (e) => {
    if (isMouse(e) && e.button === 0) {
      mouse.isPressed = false;
    }
  });
}
