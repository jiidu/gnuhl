// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Keyboard, mouse and gamepad. Keyboard: skating only (and Esc). Mouse: moving it moves the stick
// and aims; the left button is the one button for everything (with the puck: pass, shot or slapshot;
// without it: a dash, or a call for a pass). The same button is RT on a gamepad and A on a touch screen.
import { unlockAudio } from '../audio/context.js';
import { VH, VW, cv, fit } from '../canvas.js';
import { SC, ZY, camX, zTop } from '../graphics/camera.js';
import { toggleMenu } from '../menus/screens.js';
import { game } from '../state.js';
import { touchInput } from './touch.js';

// Keyboard: skating only (and Esc). Mouse: moving it moves the stick and aims; the left button is the one
// button for everything (with the puck: pass / shot / slapshot; without it: dash, or call for a pass). The same on a gamepad (RT) and on a touch screen (A).
const keys = new Set();

export const latch = new Set();

export const mouse = { x: -1, y: -1, left: false, right: false, inside: false };

const toCanvas = (e) => {
  const r = cv.getBoundingClientRect();
  mouse.x = ((e.clientX - r.left) * VW) / r.width;
  mouse.y = ((e.clientY - r.top) * VH) / r.height;
};

const isMouse = (e) => e.pointerType !== 'touch' && e.pointerType !== 'pen';

// (the browser's right-click menu is blocked by a small script at the top of index.html. Firefox
// still opens it for Shift + right click whatever a page does, so the game has no Shift key.)

// Mouse position in rink coordinates (inverse projection)
function mouseWorld() {
  if (mouse.x < 0) {
    return null;
  }
  const z = zTop + (mouse.y - 20) / ZY;
  return { x: camX + (mouse.x - 160) / SC(z), z };
}

export function readInput() {
  const k = (c) => keys.has(c);
  const inp = {
    mx: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
    mz: (k('KeyS') || k('ArrowDown') ? 1 : 0) - (k('KeyW') || k('ArrowUp') ? 1 : 0),
    ax: 0,
    az: 0,
    shoot: mouse.left,
    deke: false,
  };
  const me = game.lastView && game.mySlot >= 0 ? game.lastView.p[game.mySlot] : null;
  const mw = mouseWorld();
  if (me && mw && mouse.inside) {
    inp.ax = mw.x - me[0];
    inp.az = mw.z - me[1];
  }
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) {
      continue;
    }
    const lx = gp.axes[0] || 0;
    const lz = gp.axes[1] || 0;
    const rx = gp.axes[2] || 0;
    const rz = gp.axes[3] || 0;
    if (Math.hypot(lx, lz) > 0.25) {
      inp.mx = lx;
      inp.mz = lz;
    }
    if (Math.hypot(rx, rz) > 0.3) {
      inp.ax = rx * 12;
      inp.az = rz * 12;
    }
    const b = (i) => gp.buttons[i] && gp.buttons[i].pressed;
    if (b(14)) {
      inp.mx = -1;
    }
    if (b(15)) {
      inp.mx = 1;
    }
    if (b(12)) {
      inp.mz = -1;
    }
    if (b(13)) {
      inp.mz = 1;
    }
    if (b(7) || b(2) || b(0)) {
      inp.shoot = true;
    } // RT, X or A: the button
    if (b(9) && !padStart) {
      toggleMenu();
    }
    padStart = b(9);
  }
  touchInput(inp);
  return inp;
}

let padStart = false;

export function consume(inp) {
  const o = Object.assign({}, inp);
  for (const b of latch) {
    o[b] = true;
  }
  latch.clear();
  return o;
}

export function initInput() {
  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') {
      if (e.code === 'Enter') {
        e.target.dispatchEvent(new Event('submit-enter'));
      }
      return;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'Escape') {
      toggleMenu();
      return;
    }
    keys.add(e.code);
  });

  addEventListener('keyup', (e) => keys.delete(e.code));

  addEventListener('blur', () => {
    keys.clear();
    mouse.left = false;
  });

  cv.addEventListener('pointermove', (e) => {
    if (!isMouse(e)) {
      return;
    }
    toCanvas(e);
    mouse.inside = true;
  });

  cv.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });

  cv.addEventListener('pointerdown', (e) => {
    unlockAudio();
    if (!isMouse(e)) {
      if (!document.body.classList.contains('touch')) {
        document.body.classList.add('touch');
        fit();
      }
      return;
    }
    toCanvas(e);
    if (e.button === 0) {
      mouse.left = true;
      latch.add('shoot');
    }
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
    e.preventDefault();
  });

  cv.addEventListener('pointerup', (e) => {
    if (isMouse(e) && e.button === 0) {
      mouse.left = false;
    }
  });
}
