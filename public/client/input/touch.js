// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Touch controls.
import * as Sim from '../../sim.js';
import { unlockAudio } from '../audio/context.js';
import { $ } from '../dom.js';
import { screen, toggleMenu } from '../menus/screens.js';
import { MID } from '../rink-size.js';
import { game } from '../state.js';
import { latch } from './input.js';

// The same one button as the mouse, on a touch screen held sideways:
//   left thumb, anywhere on the left half: a thumbstick for skating
//   right thumb, anywhere on the right half: moves the stick (and aims) the way the finger goes
//   A: the button. With the puck: a short tap = pass, a little longer = shot, a long hold =
//      slapshot. Without it: a dash (into a man: a body check), or a call for a pass.
//   Gestures with the right thumb, with the puck:
//      a quick flick = a shot (a saucer pass if flicked at a teammate) in the flick's direction
//      pull back away from the goal, then flick = a slapshot
//   II: pause
const touchEl = $('touch');

const touch = {
  skate: null, // the left thumb: { id, x0, y0, x, y }
  stick: null, // the right thumb: the same, plus recent positions for flicks
  buttonHeld: false, // A is down
  slapLoading: false, // pulled back for a slapshot
  flicked: false, // this flick has already fired
  pressLeft: 0, // seconds left of a timed press made by a flick
  aimLeft: 0, // seconds left of the aim a flick set
  aimX: 0,
  aimZ: 0,
};

const BLADE_PER_PX = 0.3; // rink units of blade offset per screen pixel of drag

const SHOT_PRESS = 0.22; // a flick presses the button this long: a shot, not a pass

const FLICK_SPEED = 0.9; // screen pixels per millisecond

const FLICK_LENGTH = 26; // screen pixels within the last 90 ms

function showThumb(ringId, knobId, thumb) {
  const ring = $(ringId);
  const knob = $(knobId);
  ring.hidden = knob.hidden = !thumb;
  if (!thumb) {
    return;
  }
  ring.style.left = thumb.x0 + 'px';
  ring.style.top = thumb.y0 + 'px';
  let dx = thumb.x - thumb.x0;
  let dy = thumb.y - thumb.y0;
  const d = Math.hypot(dx, dy);
  const maxR = 48;
  if (d > maxR) {
    dx *= maxR / d;
    dy *= maxR / d;
  }
  knob.style.left = thumb.x0 + dx + 'px';
  knob.style.top = thumb.y0 + dy + 'px';
}

// On screen, team 0 attacks upwards and team 1 downwards
const goalDirY = () => (game.mySlot >= 2 ? 1 : -1);

const iHavePuck = () =>
  !!(game.lastView && game.mySlot >= 0 && game.lastView.pk[2] === game.mySlot);

function aimFor(dx, dy, seconds) {
  const d = Math.hypot(dx, dy) || 1;
  touch.aimX = (dx / d) * 30;
  touch.aimZ = (dy / d) * 30;
  touch.aimLeft = seconds;
}

function flickShot(dx, dy) {
  aimFor(dx, dy, SHOT_PRESS + 0.15);
  if (touch.slapLoading) {
    touch.slapLoading = false;
  } // letting go of the loaded slapshot fires it
  else {
    touch.pressLeft = SHOT_PRESS;
  } // a press long enough to be a shot
}

function touchEnd(e) {
  if (touch.buttonHeld && touch.buttonId === e.pointerId) {
    touch.buttonHeld = false;
    $('t-a').classList.remove('on');
    return;
  }
  if (touch.skate && touch.skate.id === e.pointerId) {
    touch.skate = null;
  }
  if (touch.stick && touch.stick.id === e.pointerId) {
    // Let go with a slapshot loaded and no flick: it goes at the middle of the goal
    if (touch.slapLoading) {
      const me = game.lastView && game.lastView.p[game.mySlot];
      const goal = Sim.GOALS[game.mySlot >= 2 ? 1 : 0];
      if (me) {
        aimFor(MID - me[0], goal.z - me[1], 0.25);
      }
      touch.slapLoading = false;
    }
    touch.stick = null;
  }
}

// The touch layer is shown only in play, on touch screens
export function syncTouch(dt) {
  const on =
    document.body.classList.contains('touch') &&
    !screen &&
    game.mode !== 'attract' &&
    !(game.replay && game.replay.frames);
  if (touchEl.hidden === on) {
    touchEl.hidden = !on;
  }
  if (!on) {
    touch.skate = touch.stick = null;
    touch.slapLoading = touch.buttonHeld = false;
    touch.pressLeft = 0;
  }
  touch.aimLeft = Math.max(0, touch.aimLeft - dt);
  touch.pressLeft = Math.max(0, touch.pressLeft - dt);
  showThumb('t-ring', 't-knob', touch.skate);
  showThumb('t-sring', 't-sknob', touch.stick);
  $('t-sknob').classList.toggle('load', touch.slapLoading);
}

export function touchInput(inp) {
  if (touch.skate) {
    const dx = touch.skate.x - touch.skate.x0;
    const dy = touch.skate.y - touch.skate.y0;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      const push = Math.min(1, d / 44);
      inp.mx = (dx / d) * push;
      inp.mz = (dy / d) * push;
    }
  }
  if (touch.aimLeft > 0) {
    inp.ax = touch.aimX;
    inp.az = touch.aimZ;
  } else if (touch.stick) {
    const dx = touch.stick.x - touch.stick.x0;
    const dy = touch.stick.y - touch.stick.y0;
    if (Math.hypot(dx, dy) > 6) {
      inp.ax = dx * BLADE_PER_PX;
      inp.az = dy * BLADE_PER_PX;
    }
  }
  if (touch.buttonHeld || touch.slapLoading || touch.pressLeft > 0) {
    inp.shoot = true;
  }
}

export function initTouch() {
  touchEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlockAudio();
    const finger = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      recent: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }],
    };
    const button = e.target.closest && e.target.closest('.tbtn');
    if (button && button.id === 't-pause') {
      toggleMenu();
      return;
    }
    if (button && button.id === 't-a') {
      touch.buttonHeld = true;
      touch.buttonId = e.pointerId;
      latch.add('shoot');
      button.classList.add('on');
    } else if (e.clientX < innerWidth / 2) {
      if (touch.skate) {
        return;
      }
      touch.skate = finger;
    } else {
      if (touch.stick) {
        return;
      }
      touch.stick = finger;
      touch.flicked = false;
    }
    try {
      touchEl.setPointerCapture(e.pointerId);
    } catch (_) {}
  });

  touchEl.addEventListener('pointermove', (e) => {
    const finger = [touch.skate, touch.stick].find((f) => f && f.id === e.pointerId);
    if (!finger) {
      return;
    }
    e.preventDefault();
    finger.x = e.clientX;
    finger.y = e.clientY;
    if (finger !== touch.stick) {
      return;
    }

    // Speed over the last 90 ms
    finger.recent.push({ t: e.timeStamp, x: finger.x, y: finger.y });
    while (finger.recent.length > 2 && e.timeStamp - finger.recent[0].t > 90) {
      finger.recent.shift();
    }
    const first = finger.recent[0];
    const ms = Math.max(1, e.timeStamp - first.t);
    const vx = (finger.x - first.x) / ms;
    const vy = (finger.y - first.y) / ms;
    const speed = Math.hypot(vx, vy);
    const towardsGoal = (vy * goalDirY()) / (speed || 1);

    // Pulled back away from the goal with the puck: load a slapshot
    const ox = finger.x - finger.x0;
    const oy = finger.y - finger.y0;
    const pulled = Math.hypot(ox, oy);
    if (iHavePuck() && !touch.slapLoading && pulled > 28 && (oy * goalDirY()) / pulled < -0.5) {
      touch.slapLoading = true;
      touch.flicked = false;
    }
    // A flick: fast and long enough. With the puck it is a shot (or a slapshot when loaded); a
    // flick without the puck is a tap of the button (poke check, call for a pass).
    const isFlick =
      speed > FLICK_SPEED && Math.hypot(finger.x - first.x, finger.y - first.y) > FLICK_LENGTH;
    if (isFlick && !touch.flicked) {
      touch.flicked = true;
      if (iHavePuck()) {
        flickShot(vx, vy);
      } else if (towardsGoal > 0.25) {
        latch.add('shoot');
      }
    } else if (speed < 0.3) {
      touch.flicked = false;
    }
  });

  touchEl.addEventListener('pointerup', touchEnd);

  touchEl.addEventListener('pointercancel', touchEnd);

  touchEl.addEventListener('contextmenu', (e) => e.preventDefault());
}
