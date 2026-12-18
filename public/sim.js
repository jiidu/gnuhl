// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// Shared game logic: runs both on the server (Node) and in the browser.
// Coordinates: x = 0..W (width), z = 0..L (length). The top end is z = 0.
// Team 0 (orange) attacks the top goal, team 1 (blue) attacks the bottom goal.
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Sim = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const W = 150, L = 300, R = 24, MID = 75;
  const POST_L = MID - 9, POST_R = MID + 9;
  // dir = direction from the goal towards centre ice
  const GOALS = [
    { z: 30, back: 19, dir: 1 },
    { z: L - 30, back: L - 19, dir: -1 },
  ];

  const K = {
    ACC: 135, MAXV: 64, MAXV_PUCK: 57, FRIC: 2.0, TURN: 8, STOP_BRAKE: 3.2, CROSS_BOOST: 1.3,
    CHARGE_TAP: 0.16, CHARGE_MAX: 1.2,
    SPRINT_ACC: 1.5, SPRINT_MAX: 1.3, STAM_DRAIN: 0.42, STAM_REGEN: 0.09, STAM_MIN: 0.15,
    STICK_MIN: 5, STICK_MAX: 12, BLADE_V: 135, SWEEP_DEKE: 12,
    PUCK_FRIC: 0.5, PUCK_BOUNCE: 0.65, PLAYER_BOUNCE: 0.35,
    STICK: 7, REACH: 7, DEFLECT_R: 9, PICK_V: 140,
    WRIST_V: 170, SLAP_HOLD: 0.2, SLAP_MIN: 195, SLAP_MAX: 300,
    PASS_V: 140, STEAL: 1.8, SAUCER_HOLD: 0.18, SAUCER_V: 122,
    CHECK_CD: 1.0, CHECK_T: 0.22, CHECK_RANGE: 13, STUN: 1.1,
    DEKE_T: 0.35, DEKE_CD: 0.55,
    WIN_GOALS: 3, GOAL_PAUSE: 8, GOALIE_V: 44, DEFLECT_MIN: 75,
    BOT_SPEED: 1.0, BOT_THINK: 0.18, BOT_STEAL: 0.65, SAVE_EASY: 120, SAVE_FAR: 0.42,
  };

  const EMPTY = { mx: 0, mz: 0, ax: 0, az: 0, sprint: false, shoot: false, pass: false, check: false, deke: false, deflect: false };

  function newPlayer(i, team) {
    return {
      i, team, x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: team === 0 ? -1 : 1,
      stun: 0, checkCd: 0, checkT: 0, dekeCd: 0, dekeT: 0, side: 1, windup: -1, passWind: -1,
      deflect: false, prev: {}, name: '', bot: true, charge: -1, skate: 0, lean: 0, swingT: 0, swingCd: 0, stamina: 1, sprinting: false, helmet: true, ai: { wind: -1, passHold: 0, ownSince: -1 }, aimed: false, sweep: 0, sox: 0, soz: team === 0 ? -7 : 7,
    };
  }

  // Bots get a fine animal name for the game: an alliterative adjective and an animal, at most 14 characters
  const BOT_NAMES = ['Grumpy Gnu', 'Gentle Gnu', 'Tiny Tux', 'Turbo Tux', 'Proud Puffin', 'Puffy Puffin', 'Wild Walrus',
    'Wise Walrus', 'Mighty Moose', 'Merry Moose', 'Bold Bison', 'Big Bison', 'Lucky Lynx', 'Lazy Lynx', 'Odd Otter',
    'Brave Bear', 'Burly Bear', 'Busy Beaver', 'Fancy Fox', 'Fast Fox', 'Wily Wolf', 'Silly Seal', 'Swift Seal',
    'Happy Hare', 'Hasty Hare', 'Old Owl', 'Royal Reindeer', 'Noble Narwhal', 'Polite Penguin', 'Pesky Penguin',
    'Young Yak', 'Bad Badger', 'Eager Ermine', 'Odd Orca', 'Mean Musk Ox', 'Wild Wolverine'];
  function botNames(n) {
    const pool = BOT_NAMES.slice(), out = [];
    for (let k = 0; k < n; k++) out.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
    return out;
  }

  function createState() {
    const s = {
      t: 0, clock: 0, phase: 'faceoff', phaseT: 1.2, score: [0, 0], events: [],
      players: [0, 1, 2, 3].map(i => newPlayer(i, i < 2 ? 0 : 1)),
      goalies: [{ team: 1, goal: 0, x: MID, z: GOALS[0].z + 4 }, { team: 0, goal: 1, x: MID, z: GOALS[1].z - 4 }],
      puck: { x: MID, z: L / 2, vx: 0, vz: 0, owner: -1, shooter: -1, shotT: 9, block: 0, deflected: false, isPass: false, kind: '', checked: [false, false], touches: [] },
    };
    botNames(4).forEach((n, i) => { s.players[i].botName = n; });
    faceoff(s);
    return s;
  }

  function faceoff(s) {
    const c = L / 2, pos = [[MID - 23, c + 16], [MID + 23, c + 16], [MID - 23, c - 16], [MID + 23, c - 16]];
    s.players.forEach((p, i) => {
      p.helmet = true; // helmets go back on at every stoppage
      p.x = pos[i][0]; p.z = pos[i][1]; p.vx = p.vz = 0;
      p.fx = 0; p.fz = p.team === 0 ? -1 : 1; p.stun = 0; p.windup = -1; p.checkT = 0; p.deflect = false;
      p.ai.wind = -1;
    });
    s.goalies[0].x = MID; s.goalies[0].z = GOALS[0].z + 4; s.goalies[1].x = MID; s.goalies[1].z = GOALS[1].z - 4;
    for (const g of s.goalies) { g.pose = 0; g.poseT = 0; g.hold = 0; }
    Object.assign(s.puck, { x: MID, z: L / 2, vx: 0, vz: 0, owner: -1, shooter: -1, shotT: 9, block: 0, deflected: false, isPass: false, kind: '', checked: [false, false], touches: [], frozen: 0, air: 0, airT: 0, saucerAssist: false, shotH: 0, hz0: 0, hdist: 1 });
    // countdown: an online room holds every faceoff for 3-2-1 (s.countdown seconds); locally the browser counts
    s.phase = 'faceoff'; s.phaseT = s.countdown || 1.2;
  }

  function ev(s, e) { s.events.push(e); }
  const hyp = Math.hypot;
  function teammate(s, p) { return s.players[p.team * 2 + (p.i % 2 === 0 ? 1 : 0)]; }

  // The stick blade is a point relative to the player (sox, soz).
  function stickPt(p) {
    const ext = p.deflect ? 2 : 0;
    return { x: p.x + p.sox + p.fx * ext, z: p.z + p.soz + p.fz * ext };
  }

  function segDist(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return hyp(px - (ax + dx * t), pz - (az + dz * t));
  }

  function damp(e, k, dt) { const f = Math.exp(-k * dt); e.vx *= f; e.vz *= f; }

  // Boards with rounded corners. Returns true on contact.
  function boards(e, r, b) {
    let cz = null;
    if (e.z < R) cz = R; else if (e.z > L - R) cz = L - R;
    if (cz !== null && (e.x < R || e.x > W - R)) {
      const cx = e.x < R ? R : W - R;
      const dx = e.x - cx, dz = e.z - cz, d = hyp(dx, dz), lim = R - r;
      if (d > lim) {
        const nx = dx / d, nz = dz / d;
        e.x = cx + nx * lim; e.z = cz + nz * lim;
        const vn = e.vx * nx + e.vz * nz;
        if (vn > 0) { e.vx -= (1 + b) * vn * nx; e.vz -= (1 + b) * vn * nz; }
        return true;
      }
      return false;
    }
    let hit = false;
    if (e.x < r) { e.x = r; if (e.vx < 0) e.vx = -e.vx * b; hit = true; }
    if (e.x > W - r) { e.x = W - r; if (e.vx > 0) e.vx = -e.vx * b; hit = true; }
    if (e.z < r) { e.z = r; if (e.vz < 0) e.vz = -e.vz * b; hit = true; }
    if (e.z > L - r) { e.z = L - r; if (e.vz > 0) e.vz = -e.vz * b; hit = true; }
    return hit;
  }

  // Goal frames are obstacles (except the goal mouth, which the goal check handles).
  function nets(e, r, b, mouthOpen) {
    for (const g of GOALS) {
      let z0 = Math.min(g.z, g.back) - r, z1 = Math.max(g.z, g.back) + r;
      // The goal mouth stays open for the puck: no collision band in front of the goal line
      if (mouthOpen && e.x > POST_L + 0.8 && e.x < POST_R - 0.8) { if (g.dir === 1) z1 = g.z; else z0 = g.z; }
      const x0 = POST_L - r, x1 = POST_R + r;
      if (e.x > x0 && e.x < x1 && e.z > z0 && e.z < z1) {
        const pl = e.x - x0, pr = x1 - e.x, pt = e.z - z0, pb = z1 - e.z;
        const m = Math.min(pl, pr, pt, pb);
        if (m === pl) { e.x = x0; if (e.vx > 0) e.vx = -e.vx * b; }
        else if (m === pr) { e.x = x1; if (e.vx < 0) e.vx = -e.vx * b; }
        else if (m === pt) { e.z = z0; if (e.vz > 0) e.vz = -e.vz * b; }
        else { e.z = z1; if (e.vz < 0) e.vz = -e.vz * b; }
      }
    }
  }

  function touch(s, i) {
    const pk = s.puck;
    pk.shotH = 0;
    if (pk.touches.length && s.players[pk.touches[0]].team !== s.players[i].team) pk.saucerAssist = false;
    pk.touches = [i].concat(pk.touches.filter(x => x !== i)).slice(0, 3);
  }

  function release(s, p, vx, vz, kind) {
    const pk = s.puck;
    pk.owner = -1; pk.vx = vx; pk.vz = vz; pk.shooter = p.i; pk.shotT = 0;
    pk.block = 0.25; pk.deflected = false; pk.isPass = kind === 'pass'; pk.kind = kind;
    pk.checked = [false, false];
    ev(s, { t: kind, p: p.i });
  }

  // Shot: aimed at the goal target (mouse reticle for humans, a corner for bots) or at a teammate's
  // blade for a tip-in. Height h (0..1) makes the puck rise towards the crossbar.
  function shoot(s, p, charge) {
    const g = GOALS[p.team], m = teammate(s, p);
    const slap = charge >= K.SLAP_HOLD;
    const cRaw = Math.min(1, (charge - K.SLAP_HOLD) / 0.8);
    const sp = slap ? K.SLAP_MIN + (K.SLAP_MAX - K.SLAP_MIN) * Math.sqrt(cRaw) : K.WRIST_V;
    let tx, tz, h = 0;
    const tipReady = m.deflect && m.stun <= 0 && Math.abs(m.z - g.z) < Math.abs(p.z - g.z) - 15;
    const ms = stickPt(m), mdx = ms.x - p.x, mdz = ms.z - p.z, mdl = hyp(mdx, mdz) || 1;
    const towardsMate = (p.fx * mdx + p.fz * mdz) / mdl;
    if (tipReady && towardsMate > (p.bot ? 0.55 : 0.8)) { tx = mdx; tz = mdz; }
    else if (p.aimed && p.aimLen > K.STICK_MAX) {
      // Human: the puck goes where the mouse points
      tx = p.x + p.aimX - s.puck.x; tz = p.z + p.aimZ - s.puck.z;
    } else if (p.bot) {
      // Bots shoot for the side the goalie leaves open, or anywhere on the net when he is square
      const gk = s.goalies[p.team], off = gk.x - MID;
      const side = Math.abs(off) > 1.5 && Math.random() < 0.4 ? -Math.sign(off) : (Math.random() < 0.5 ? -1 : 1);
      tx = MID + side * Math.random() * 8 - p.x; tz = g.z - p.z;
    } else { tx = p.fx; tz = p.fz; }
    // Height comes from the charge: past the halfway mark the slapshot starts to rise
    const c01 = slap ? Math.min(1, (charge - K.SLAP_HOLD) / 0.8) : 0;
    h = c01 > 0.5 ? (c01 - 0.5) * 2 : 0;
    const tl = hyp(tx, tz) || 1;
    let dx = tx / tl, dz = tz / tl;
    const a = (slap ? 0.015 + 0.01 * Math.min(1, charge) : 0.012) * (Math.random() * 2 - 1);
    const c = Math.cos(a), sn = Math.sin(a);
    const rx = dx * c - dz * sn, rz = dx * sn + dz * c;
    release(s, p, rx * sp + p.vx * 0.15, rz * sp + p.vz * 0.15, slap ? 'slap' : 'wrist');
    const pk = s.puck;
    pk.shotH = h; pk.hz0 = pk.z; pk.hdist = 55; pk.power = c01;
    // A human's hard shot often slips past a defending bot's stick (decided once per shot)
    pk.slipBots = !p.bot && Math.random() < 0.6;
  }

  // Pass along the ice, or a saucer pass that flies over the opponents' sticks and lands in front of the teammate.
  function pass(s, p, saucer) {
    const m = teammate(s, p);
    const v = saucer ? K.SAUCER_V : K.PASS_V;
    const tx = m.x + m.vx * 0.35 - p.x, tz = m.z + m.vz * 0.35 - p.z, d = hyp(tx, tz) || 1;
    release(s, p, (tx / d) * v, (tz / d) * v, saucer ? 'saucer' : 'pass');
    if (saucer) { const ft = Math.max(0.25, Math.min(1.1, (d / v) * 0.85)); s.puck.air = ft; s.puck.airT = ft; }
  }

  function loosePuck(s, vx, vz) {
    const pk = s.puck;
    pk.owner = -1; pk.vx = vx; pk.vz = vz; pk.shooter = -1; pk.block = 0; pk.isPass = false; pk.kind = '';
  }

  function hit(s, a, b) {
    a.checkT = 0;
    if (b.dekeT > 0) { ev(s, { t: 'evade', p: b.i }); return; }
    const k = a.checkPow ?? 0.5, big = k > 0.55;
    b.stun = 0.6 + 1.7 * k; b.windup = -1; b.charge = -1;
    const knock = 80 + 120 * k;
    b.vx += a.fx * knock; b.vz += a.fz * knock;
    a.vx *= 0.5; a.vz *= 0.5;
    if (s.puck.owner === b.i) loosePuck(s, b.vx * 0.6 + a.fx * 40, b.vz * 0.6 + a.fz * 40);
    const helmet = b.helmet && Math.random() < 0.35 + 0.6 * k;
    if (helmet) b.helmet = false;
    ev(s, { t: 'hit', a: a.i, b: b.i, big, k, helmet, fx: a.fx, fz: a.fz });
  }

  // A deke fakes the opponents: nearby bots lunge and the goalie slides to the side the puck came
  // from (forehand-backhand or backhand-forehand), leaving the other side open for a moment.
  function fake(s, p) {
    const pk = s.puck, dir = Math.sign(p.bladeVX || p.side || 1);
    const fx = pk.x - dir * 10, fz = pk.z;
    let bots = 0, goalie = false;
    for (const o of s.players) {
      if (o.team === p.team || o.stun > 0 || !o.bot) continue;
      if (hyp(o.x - p.x, o.z - p.z) < 26 && !(o.ai.immune > 0)) { o.ai.fooled = 0.55; o.ai.immune = 1.6; o.ai.fakeX = fx; o.ai.fakeZ = fz; bots++; }
    }
    const g = s.goalies[p.team], G = GOALS[p.team];
    if (Math.abs(p.z - G.z) < 60 && Math.abs(p.x - MID) < 45 && !(g.fakeCd > 0) && Math.random() < 0.75) {
      g.fakeCd = 1.2;
      g.fakeT = 0.45; g.fakeX = Math.max(MID - 10, Math.min(MID + 10, MID + (fx - MID) * 0.8));
      g.pose = g.fakeX < g.x ? 1 : 2; g.poseT = 0.45; goalie = true;
    }
    ev(s, { t: 'deke', p: p.i, bots, goalie });
  }

  // Body check with power k (0..1): longer charge = harder hit and longer knockdown.
  function bodyCheck(s, p, k) {
    p.checkCd = K.CHECK_CD; p.checkT = 0.22 + 0.12 * k; p.checkPow = k;
    const boost = 55 + 85 * k;
    p.vx += p.fx * boost; p.vz += p.fz * boost;
    ev(s, { t: 'lunge', p: p.i, k });
  }
  // Quick tap: stick swing / poke check
  function swing(s, p) {
    if (p.swingCd > 0) return;
    p.swingT = 0.25; p.swingCd = 0.4;
    const pk = s.puck, st = stickPt(p);
    const bx = st.x + p.fx * 3, bz = st.z + p.fz * 3, d = hyp(pk.x - bx, pk.z - bz);
    if (d < 10) {
      if (pk.owner >= 0 && s.players[pk.owner].team !== p.team) {
        const c = s.players[pk.owner];
        if (Math.random() < (c.dekeT > 0 ? 0.15 : 0.55)) {
          loosePuck(s, p.fx * 70 + (Math.random() - 0.5) * 40, p.fz * 70 + (Math.random() - 0.5) * 40);
          touch(s, p.i); c.windup = -1; ev(s, { t: 'poke', p: p.i });
        }
      } else if (pk.owner < 0) {
        pk.vx += p.fx * 110; pk.vz += p.fz * 110; touch(s, p.i);
      }
    }
    ev(s, { t: 'swing', p: p.i });
  }

  function movePlayers(s, inputs, dt, actions) {
    const pk = s.puck;
    for (const p of s.players) {
      const inp = inputs[p.i] || EMPTY;
      p.checkCd = Math.max(0, p.checkCd - dt); p.dekeCd = Math.max(0, p.dekeCd - dt);
      p.dekeT = Math.max(0, p.dekeT - dt); p.checkT = Math.max(0, p.checkT - dt);
      p.swingT = Math.max(0, (p.swingT || 0) - dt); p.swingCd = Math.max(0, (p.swingCd || 0) - dt);
      p.callPassT = Math.max(0, (p.callPassT || 0) - dt);
      p.skate = 0; p.lean = 0;
      if (p.stun > 0) {
        p.stun -= dt; damp(p, 3, dt); p.deflect = false; p.windup = -1; p.aimed = false; p.charge = -1;
        p.sprinting = false; p.stamina = Math.min(1, p.stamina + K.STAM_REGEN * dt);
      } else {
        let mx = +inp.mx || 0, mz = +inp.mz || 0;
        // Loading a slapshot: no strides, the player just glides on his momentum
        if (p.windup >= K.SLAP_HOLD && pk.owner === p.i) { mx = 0; mz = 0; }
        const ml = hyp(mx, mz);
        if (ml > 1) { mx /= ml; mz /= ml; }
        const has = pk.owner === p.i;
        let max = has ? K.MAXV_PUCK : K.MAXV;
        if (p.windup >= 0 && p.windup < K.SLAP_HOLD) max *= 0.85; // a loaded slapshot keeps its glide speed
        if (p.deflect) max *= 0.8;
        if (p.charge >= 0) max *= 0.8;
        if (p.bot) max *= K.BOT_SPEED;
        // Sprint (Shift): faster and quicker off the mark while stamina lasts; it comes back slowly
        if (!inp.sprint) p.exhausted = false;
        p.sprinting = !!inp.sprint && !p.exhausted && ml > 0.1 && p.stamina > (p.sprinting ? 0 : K.STAM_MIN);
        if (p.sprinting && p.stamina <= K.STAM_DRAIN * dt) p.exhausted = true; // out of gas: release Shift to sprint again
        if (p.sprinting) { max *= K.SPRINT_MAX; p.stamina = Math.max(0, p.stamina - K.STAM_DRAIN * dt); }
        else p.stamina = Math.min(1, p.stamina + K.STAM_REGEN * dt);
        const ax = +inp.ax || 0, az = +inp.az || 0, al = hyp(ax, az);
        p.aimed = al > 0.01;
        p.aimX = ax; p.aimZ = az; p.aimLen = al;

        // Skating: stride, glide, crossovers in turns and hockey stops
        const sp0 = hyp(p.vx, p.vz);
        if (ml > 0.1) {
          const il = hyp(mx, mz), ix = mx / il, iz = mz / il;
          let acc = K.ACC * (p.sprinting ? K.SPRINT_ACC : 1) * (p.bot ? K.BOT_SPEED : 1);
          if (sp0 > 30) {
            const vx = p.vx / sp0, vz = p.vz / sp0, dot = vx * ix + vz * iz, cross = vx * iz - vz * ix;
            if (sp0 > 40 && dot < -0.45) { p.skate = 4; damp(p, K.STOP_BRAKE, dt); acc *= 0.4; }
            else if (Math.abs(cross) > 0.45) { p.skate = 2; p.lean = ix > 0.2 ? 1 : ix < -0.2 ? -1 : (cross > 0 ? 1 : -1); acc *= K.CROSS_BOOST; }
            else p.skate = 1;
          } else p.skate = 1;
          p.vx += mx * acc * dt; p.vz += mz * acc * dt;
        } else damp(p, p.windup >= K.SLAP_HOLD ? K.FRIC * 0.35 : K.FRIC, dt); // a loaded slapshot glides a little further

        let moved = 0;
        if (p.aimed) {
          // Mouse: the blade moves towards the pointer, at most a stick length away
          const len = Math.max(K.STICK_MIN, Math.min(K.STICK_MAX, al));
          const tx = (ax / al) * len, tz = (az / al) * len;
          const dx = tx - p.sox, dz = tz - p.soz, d = hyp(dx, dz), st = K.BLADE_V * dt;
          const osx = p.sox;
          if (d > st) { p.sox += (dx / d) * st; p.soz += (dz / d) * st; moved = st; } else { p.sox = tx; p.soz = tz; moved = d; }
          p.bladeVX = (p.sox - osx) / dt;
          const ol = hyp(p.sox, p.soz) || 1; p.fx = p.sox / ol; p.fz = p.soz / ol;
        } else {
          if (ml > 0.1) {
            const dl = hyp(mx, mz), k = Math.min(1, K.TURN * dt);
            p.fx += (mx / dl - p.fx) * k; p.fz += (mz / dl - p.fz) * k;
            const fl = hyp(p.fx, p.fz) || 1; p.fx /= fl; p.fz /= fl;
          }
          p.sox = p.fx * K.STICK - p.fz * p.side * 3; p.soz = p.fz * K.STICK + p.fx * p.side * 3;
        }
        // A fast stick sweep while carrying the puck = deke
        p.sweep = p.sweep * Math.exp(-6 * dt) + moved;
        if (has && p.aimed && actions && p.sweep > K.SWEEP_DEKE && p.dekeCd <= 0) {
          p.dekeT = K.DEKE_T; p.dekeCd = K.DEKE_CD; p.sweep = 0;
          fake(s, p);
        }
        damp(p, 0.3, dt);
        const sp = hyp(p.vx, p.vz);
        if (sp > max) { const f = Math.max(max / sp, Math.exp(-4 * dt)); p.vx *= f; p.vz *= f; }

        if (actions) {
          const teamHas = pk.owner >= 0 && pk.owner !== p.i && s.players[pk.owner].team === p.team;
          const teamShot = pk.owner < 0 && pk.shooter >= 0 && pk.shooter !== p.i && s.players[pk.shooter].team === p.team && pk.shotT < 1.2 && pk.kind !== 'pass' && pk.kind !== 'saucer';
          const calling = !p.bot && (teamHas || teamShot);
          const defending = !has && !calling;

          if (inp.deke && !p.prev.deke && p.dekeCd <= 0 && has) {
            p.side *= -1; p.dekeT = K.DEKE_T; p.dekeCd = K.DEKE_CD;
            p.vx += p.fx * 30; p.vz += p.fz * 30;
            ev(s, { t: 'deke', p: p.i });
          }
          if (has) {
            // Left: tap = wrist shot, hold = slapshot. Right: tap = pass, hold = saucer pass.
            if (inp.shoot && !p.prev.shoot) p.windup = 0;
            else if (inp.shoot && p.windup >= 0) p.windup += dt;
            else if (!inp.shoot && p.windup >= 0) { shoot(s, p, p.windup); p.windup = -1; }
            if (inp.pass && !p.prev.pass) p.passWind = 0;
            else if (inp.pass && p.passWind >= 0) p.passWind += dt;
            else if (!inp.pass && p.passWind >= 0 && pk.owner === p.i) { pass(s, p, p.passWind >= K.SAUCER_HOLD); p.passWind = -1; }
          } else { p.windup = -1; p.passWind = -1; }

          if (p.bot) {
            if (inp.check && !p.prev.check && p.checkCd <= 0 && !has) bodyCheck(s, p, 0.2 + Math.random() * 0.35);
            p.deflect = !!inp.deflect && !has;
            p.callShot = p.deflect && teamHas; // bots in the slot ask for the shot too
            p.charge = -1;
          } else if (calling) {
            // Teammate has the puck: left = call for a pass, right = call for a shot and set up the tip-in
            if (teamHas && inp.shoot && !p.prev.shoot) { p.callPassT = 1.3; ev(s, { t: 'call', p: p.i, k: 'pass' }); }
            if (teamHas && inp.pass && !p.prev.pass) ev(s, { t: 'call', p: p.i, k: 'shot' });
            p.deflect = !!inp.pass; p.callShot = !!inp.pass; p.charge = -1;
          } else if (defending) {
            // Defending: hold left = charge a body check (tap = stick swing), hold right = stick on the ice
            if (inp.shoot && !p.prev.shoot) p.charge = 0;
            else if (inp.shoot && p.charge >= 0) p.charge = Math.min(K.CHARGE_MAX, p.charge + dt);
            else if (!inp.shoot && p.charge >= 0) {
              if (p.charge < K.CHARGE_TAP) swing(s, p);
              else if (p.checkCd <= 0) bodyCheck(s, p, (p.charge - K.CHARGE_TAP) / (K.CHARGE_MAX - K.CHARGE_TAP));
              p.charge = -1;
            }
            p.deflect = !!inp.pass; p.callShot = false; p.callPassT = 0;
          } else { p.charge = -1; p.deflect = false; p.callShot = false; }
          if (has) { p.callPassT = 0; p.callShot = false; p.charge = -1; }
        }
      }
      p.prev = { shoot: !!inp.shoot, pass: !!inp.pass, check: !!inp.check, deke: !!inp.deke };
      p.x += p.vx * dt; p.z += p.vz * dt;
      boards(p, 5, K.PLAYER_BOUNCE);
      nets(p, 5, K.PLAYER_BOUNCE);
      for (const g of s.goalies) {
        const dx = p.x - g.x, dz = p.z - g.z, d = hyp(dx, dz);
        if (d < 11 && d > 0) { p.x = g.x + (dx / d) * 11; p.z = g.z + (dz / d) * 11; }
      }
    }
    // Player collisions and body checks
    const ps = s.players;
    for (let a = 0; a < ps.length; a++) {
      for (let b = a + 1; b < ps.length; b++) {
        const A = ps[a], B = ps[b];
        const dx = B.x - A.x, dz = B.z - A.z, d = hyp(dx, dz);
        if (d > 0 && d < 10) {
          const nx = dx / d, nz = dz / d, o = (10 - d) / 2;
          A.x -= nx * o; A.z -= nz * o; B.x += nx * o; B.z += nz * o;
          const rv = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
          if (rv < 0) { const j = -rv * 0.6; A.vx -= nx * j; A.vz -= nz * j; B.vx += nx * j; B.vz += nz * j; }
        }
      }
    }
    if (actions) {
      for (const A of ps) {
        if (A.checkT <= 0) continue;
        for (const B of ps) {
          if (B.team === A.team || B.stun > 0) continue;
          const dx = B.x - A.x, dz = B.z - A.z, d = hyp(dx, dz);
          if (d < K.CHECK_RANGE && d > 0 && (A.fx * dx + A.fz * dz) / d > 0.2) { hit(s, A, B); break; }
        }
      }
    }
  }

  function goal(s, team) {
    const pk = s.puck;
    s.score[team]++; s.lastGoal = team;
    const own = pk.touches.filter(i => s.players[i].team === team);
    ev(s, {
      t: 'goal', team, scorer: own[0] ?? -1, assist: own[1] ?? -1,
      deflected: pk.deflected && pk.shotT < 1.2, kind: pk.kind, saucer: !!pk.saucerAssist,
    });
    const g = GOALS[team];
    pk.vx = pk.vz = 0; pk.owner = -1;
    pk.x = Math.max(POST_L + 2, Math.min(POST_R - 2, pk.x)); pk.z = (g.z + g.back) / 2;
    s.phase = 'goal'; s.phaseT = K.GOAL_PAUSE;
  }

  function updatePuck(s, dt) {
    const pk = s.puck;
    pk.shotT += dt;
    if (pk.owner >= 0) {
      const p = s.players[pk.owner];
      const sp = stickPt(p);
      pk.x = sp.x; pk.z = sp.z; pk.vx = p.vx; pk.vz = p.vz;
      boards(pk, 1.5, 0);
      if (p.dekeT <= 0) {
        for (const o of s.players) {
          if (o.team === p.team || o.stun > 0 || (o.ai && o.ai.fooled > 0)) continue;
          const os = stickPt(o);
          if (hyp(os.x - pk.x, os.z - pk.z) < K.REACH + 1 && Math.random() < K.STEAL * (o.bot ? K.BOT_STEAL : 1) * dt) {
            pk.owner = o.i; p.windup = -1; touch(s, o.i); ev(s, { t: 'steal', p: o.i }); break;
          }
        }
      }
      return;
    }
    if (pk.frozen > 0) { pk.frozen -= dt; return; }
    const px = pk.x, pz = pk.z;
    pk.x += pk.vx * dt; pk.z += pk.vz * dt;
    const flying = pk.air > 0;
    if (flying) { pk.air -= dt; if (pk.air <= 0) { pk.air = 0; damp(pk, 1.2, 0.1); } } // the saucer lands
    else damp(pk, hyp(pk.vx, pk.vz) > 120 && pk.shotT < 1 ? K.PUCK_FRIC * 0.4 : K.PUCK_FRIC, dt);
    for (let gi = 0; gi < 2; gi++) {
      const g = GOALS[gi];
      const crossed = gi === 0 ? (pz >= g.z && pk.z < g.z) : (pz <= g.z && pk.z > g.z);
      if (crossed) {
        const xAt = px + (pk.x - px) * ((g.z - pz) / (pk.z - pz));
        if (xAt > POST_L + 0.8 && xAt < POST_R - 0.8) { goal(s, gi); return; }
      }
    }
    const vin = hyp(pk.vx, pk.vz);
    const onBoards = boards(pk, 1.5, K.PUCK_BOUNCE);
    if (onBoards) pk.shotH = 0;
    if (onBoards && vin > 110) ev(s, { t: 'boards', x: pk.x, z: pk.z });
    const bvx = pk.vx, bvz = pk.vz;
    nets(pk, 1.5, K.PUCK_BOUNCE, true);
    if ((bvx !== pk.vx || bvz !== pk.vz) && vin > 80) {
      const nearPost = GOALS.some(g => Math.abs(pk.z - g.z) < 4) && (Math.abs(pk.x - POST_L) < 3 || Math.abs(pk.x - POST_R) < 3);
      ev(s, { t: nearPost ? 'post' : 'boards', x: pk.x, z: pk.z });
    }

    const spd = hyp(pk.vx, pk.vz);
    if (pk.air > 0.08) return; // a saucer in the air is out of reach
    let best = -1, bd = 1e9;
    for (const p of s.players) {
      if (p.stun > 0) continue;
      if (p.i === pk.shooter && pk.shotT < pk.block) continue;
      if (p.bot && pk.slipBots && pk.shotT < 0.8 && hyp(pk.vx, pk.vz) > 110 && !(pk.shooter >= 0 && s.players[pk.shooter].team === p.team)) continue;
      const st = stickPt(p);
      let d = segDist(st.x, st.z, px, pz, pk.x, pk.z);
      const r = p.deflect ? K.DEFLECT_R : K.REACH;
      // skating over a slow loose puck also picks it up
      if (spd < 120) d = Math.min(d, segDist(p.x, p.z, px, pz, pk.x, pk.z) - 1);
      if (d < r && d < bd) { bd = d; best = p.i; }
    }
    if (best >= 0) {
      const p = s.players[best];
      const shooter = pk.shooter >= 0 ? s.players[pk.shooter] : null;
      const friendlyPass = pk.isPass && shooter && shooter.team === p.team && spd < K.PASS_V + 60;
      if (p.deflect && spd > K.DEFLECT_MIN && pk.shooter !== best) {
        const g = GOALS[p.team];
        const tx = MID + (Math.random() * 2 - 1) * 7 - pk.x, tz = g.z - pk.z, tl = hyp(tx, tz) || 1;
        const ns = spd * 0.85;
        pk.vx = (tx / tl) * ns; pk.vz = (tz / tl) * ns;
        pk.deflected = true; pk.shooter = best; pk.shotT = 0; pk.block = 0.25; pk.isPass = false;
        pk.checked = [false, false];
        touch(s, best);
        pk.shotH = Math.random() * 0.8; pk.hz0 = pk.z; pk.hdist = 30;
        ev(s, { t: 'deflect', p: best });
      } else if (spd < K.PICK_V || friendlyPass) {
        const saucerCatch = pk.kind === 'saucer' && shooter && shooter.team === p.team && shooter.i !== p.i;
        pk.owner = best; pk.isPass = false; touch(s, best);
        if (saucerCatch) pk.saucerAssist = true;
      } else {
        pk.vx = pk.vx * 0.35 + (Math.random() - 0.5) * 80; pk.vz = pk.vz * 0.35 + (Math.random() - 0.5) * 80;
        pk.shooter = best; pk.shotT = 0; pk.block = 0.15; pk.isPass = false; touch(s, best);
      }
    }
  }

  // Goalie: tracks the puck and reacts to shots with the glove (left), blocker (right) or butterfly.
  // pose: 0 = stance, 1 = glove, 2 = blocker, 3 = butterfly
  function updateGoalies(s, dt) {
    const pk = s.puck;
    for (const g of s.goalies) {
      const G = GOALS[g.goal];
      g.poseT = Math.max(0, (g.poseT || 0) - dt);
      if (g.poseT <= 0) g.pose = 0;
      // Puck caught in the glove: hold it briefly, then toss it aside
      if (g.hold > 0) {
        g.hold -= dt;
        pk.x = g.x - 8; pk.z = g.z; pk.vx = pk.vz = 0; pk.owner = -1; pk.frozen = 0.05;
        if (g.hold <= 0) { pk.vx = -110; pk.vz = G.dir * 60; pk.frozen = 0; pk.checked[g.goal] = true; }
        continue;
      }
      let tx = MID + Math.max(-9, Math.min(9, (pk.x - MID) * 0.25));
      let speedK = 1;
      g.fakeT = Math.max(0, (g.fakeT || 0) - dt); g.fakeCd = Math.max(0, (g.fakeCd || 0) - dt);
      if (g.fakeT > 0) { tx = g.fakeX; speedK = 1.6; g.wasFaked = 0.25; } else g.wasFaked = Math.max(0, (g.wasFaked || 0) - dt);
      const toward = G.dir === 1 ? pk.vz < 0 : pk.vz > 0;
      const spd = hyp(pk.vx, pk.vz);
      // Read the shot: where will the puck cross the goalie's line
      if (s.phase === 'play' && pk.owner < 0 && toward && spd > 75 && Math.abs(pk.z - g.z) < 60 && !pk.frozen) {
        const tHit = (g.z - pk.z) / pk.vz;
        const xHit = pk.x + pk.vx * tHit;
        if (tHit > 0 && Math.abs(xHit - MID) < 17) {
          tx = Math.max(MID - 10, Math.min(MID + 10, xHit));
          speedK = 1.4;
          if (g.fakeT > 0) tx = g.fakeX; // still sliding the wrong way
          if (g.fakeT <= 0 && (!g.pose || g.poseT < 0.1)) {
            const dx = xHit - g.x;
            g.pose = Math.abs(dx) < 3 ? 3 : dx < 0 ? 1 : 2;
            g.poseT = 0.5;
          }
        }
      }
      const dzp = Math.abs(pk.z - G.z);
      const out = dzp < 90 ? 4 + Math.min(4, (90 - dzp) / 22) : 3;
      const tz = G.z + G.dir * out;
      const mx = tx - g.x, mz = tz - g.z, md = hyp(mx, mz), step = K.GOALIE_V * speedK * dt;
      if (md > step) { g.x += (mx / md) * step; g.z += (mz / md) * step; } else { g.x = tx; g.z = tz; }
      if (s.phase !== 'play' || pk.owner >= 0) continue;

      // Save area: body plus the extended glove or blocker
      const d = hyp(pk.x - g.x, pk.z - g.z);
      let reachD = d;
      if (g.pose === 1) reachD = Math.min(d, hyp(pk.x - (g.x - 8), pk.z - g.z) + 2);
      if (g.pose === 2) reachD = Math.min(d, hyp(pk.x - (g.x + 8), pk.z - g.z) + 2);
      if (g.pose === 3) reachD = Math.min(d, Math.abs(pk.z - g.z) < 3 && Math.abs(pk.x - g.x) < 9 ? 0 : d);
      if (toward && reachD < 8 && !pk.checked[g.goal]) {
        pk.checked[g.goal] = true;
        // Save chance: faster shots are harder, a fully charged slapshot even more so; height vs the
        // goalie's move and distance from his body (corners) decide the rest.
        let ch = spd < 85 ? 0.9 : 0.85 - ((spd - 85) / 215) * 0.5;
        if (pk.kind === 'slap' && (pk.power || 0) > 0.85) ch -= 0.1;
        // Long shots: the goalie sees them coming, and the further out, the more time he has for the corners
        const far = Math.max(0, Math.abs(pk.hz0 - G.z) - 40);
        if (pk.shooter >= 0 && !s.players[pk.shooter].bot) ch -= 0.15 * Math.max(0, 1 - far / 40); // human shooters get the edge up close
        if (g.fakeT > 0 || g.wasFaked > 0) ch -= 0.22;                        // faked out: the goalie went the wrong way
        ch += far / 40 * K.SAVE_FAR;
        if (pk.deflected && pk.shotT < 0.3) ch -= 0.28;
        const hgt = pk.shotH || 0;
        if (hgt > 0.5) ch -= g.pose === 3 ? 0.15 : g.pose === 2 ? 0.12 : 0.04;   // top shelf
        if (hgt < 0.3 && g.pose === 1) ch -= 0.12;                               // low on the glove side
        const corner = Math.min(1, Math.max(0, Math.abs(pk.x - MID) - 3) / 5);
        ch -= 0.28 * corner * Math.max(0.4, 1 - far / 90);                     // corners: close to the post
        if (Math.abs(pk.x - g.x) < 2.5) ch += 0.12;                              // right at him
        if (Math.random() < Math.min(0.9, ch)) {                                // every shot on target has a chance
          const how = g.pose || 3;
          pk.shooter = -1; pk.isPass = false; pk.deflected = false; pk.shotH = 0;
          if (how === 1 && spd < 330) {
            g.hold = 0.6; g.pose = 1; g.poseT = 0.7; // glove catch
          } else {
            pk.vz = G.dir * (Math.abs(pk.vz) * 0.3 + 20);
            pk.vx = pk.vx * 0.3 + (how === 2 ? 1 : how === 1 ? -1 : (Math.random() < 0.5 ? -1 : 1)) * (30 + Math.random() * 40);
          }
          ev(s, { t: 'save', goal: g.goal, how, shooter: pk.shooter, spd: Math.round(spd) });
        }
      }
      if (d < 7 && spd < 50 && !g.hold) {
        pk.vx = (pk.x < MID ? -1 : 1) * 125; pk.vz = G.dir * 70; pk.checked[g.goal] = true; pk.shooter = -1;
      }
      if (d > 20) pk.checked[g.goal] = false;
    }
  }

  function step(s, inputs, dt) {
    s.t += dt;
    if (s.phase === 'faceoff') {
      s.phaseT -= dt;
      for (const p of s.players) {
        const inp = inputs[p.i] || EMPTY;
        p.prev = { shoot: !!inp.shoot, pass: !!inp.pass, check: !!inp.check, deke: !!inp.deke };
      }
      updateGoalies(s, dt);
      if (s.phaseT <= 0) s.phase = 'play';
      return;
    }
    if (s.phase === 'goal' || s.phase === 'over') {
      s.phaseT -= dt;
      movePlayers(s, inputs, dt, false);
      updateGoalies(s, dt);
      if (s.phaseT <= 0) {
        // First to WIN_GOALS wins: after the goal (and its replay) the game is over
        const winner = s.score.findIndex(x => x >= K.WIN_GOALS);
        if (s.phase === 'goal' && winner >= 0) {
          s.phase = 'over'; s.phaseT = s.overTime || 9; s.winner = winner; // overTime: an online room's break between games
          ev(s, { t: 'over', score: s.score.slice(), winner });
          return;
        }
        if (s.phase === 'over') { s.score = [0, 0]; s.clock = 0; s.winner = -1; s.players.forEach(q => { q.stamina = 1; }); }
        faceoff(s);
      }
      return;
    }
    s.clock += dt; // elapsed time, shown on the scoreboard
    movePlayers(s, inputs, dt, true);
    updatePuck(s, dt);
    updateGoalies(s, dt);
  }

  // ---------- Bots ----------
  // Bots make a decision every BOT_THINK seconds (±40 %) and hold it in between: human-like
  // reaction time. While winding up a shot or holding a pass they act every frame.
  function botInput(s, i) {
    const ai = s.players[i].ai, me = s.players[i];
    if (ai.immune > 0) ai.immune -= 1 / 60;
    // A human teammate called for the puck: always give it, at once. Saucer it if someone is in the lane.
    const mate = teammate(s, me);
    if (s.phase === 'play' && s.puck.owner === i && me.stun <= 0 && !mate.bot && mate.callPassT > 0 && mate.stun <= 0 && !(ai.passHold > 0)) {
      let lane = false;
      const lx = mate.x - me.x, lz = mate.z - me.z, L2 = lx * lx + lz * lz || 1;
      for (const o of s.players) {
        if (o.team === me.team) continue;
        const t = Math.max(0, Math.min(1, ((o.x - me.x) * lx + (o.z - me.z) * lz) / L2));
        if (hyp(me.x + lx * t - o.x, me.z + lz * t - o.z) < 9) lane = true;
      }
      me.windup = -1; ai.wind = -1; ai.cool = 0; mate.callPassT = 0;
      ai.passHold = lane ? K.SAUCER_HOLD + 0.08 : 0.05;
    }
    if (ai.fooled > 0) {
      ai.fooled -= 1 / 60;
      const dx = ai.fakeX - me.x, dz = ai.fakeZ - me.z, d = hyp(dx, dz) || 1;
      return { mx: dx / d, mz: dz / d, sprint: false, deflect: false, shoot: false, pass: false, check: false, deke: false };
    }
    if (ai.cool > 0 && !(ai.wind >= 0) && !(ai.passHold > 0) && ai.last) {
      ai.cool -= 1 / 60;
      const l = ai.last;
      return { mx: l.mx, mz: l.mz, sprint: l.sprint, deflect: l.deflect, shoot: false, pass: false, check: false, deke: false };
    }
    const inp = botDecide(s, i);
    ai.cool = K.BOT_THINK * (0.6 + Math.random() * 0.8); ai.last = inp;
    return inp;
  }
  // Is the line from the bot's puck to (tx, tz) free of opposing skaters?
  function laneOpen(s, p, tx, tz) {
    const sx = s.puck.x, sz = s.puck.z, lx = tx - sx, lz = tz - sz, L2 = lx * lx + lz * lz || 1;
    for (const o of s.players) {
      if (o.team === p.team || o.stun > 0) continue;
      const t = ((o.x - sx) * lx + (o.z - sz) * lz) / L2;
      if (t <= 0 || t >= 1) continue;
      if (hyp(sx + lx * t - o.x, sz + lz * t - o.z) < 7) return false;
    }
    return true;
  }
  function botDecide(s, i) {
    const p = s.players[i], pk = s.puck;
    const inp = { mx: 0, mz: 0, shoot: false, pass: false, check: false, deke: false, deflect: false };
    if (p.stun > 0) return inp;
    if (s.phase === 'goal' || s.phase === 'over') {
      // Celebrations: the team that scored (or won) mobs together, the others coast away slowly
      const cel = s.phase === 'goal' ? s.lastGoal : s.winner;
      if (cel === p.team) {
        const mate = teammate(s, p), hub = s.phase === 'over' ? { x: MID, z: L / 2 } : mate;
        const dx = hub.x + (p.i % 2 ? 7 : -7) - p.x, dz = hub.z + 3 - p.z, d = hyp(dx, dz);
        if (d > 4) { const f = Math.min(1, d / 20); inp.mx = (dx / d) * f; inp.mz = (dz / d) * f; }
      } else {
        const dz = (p.team === 0 ? 1 : -1), tx = p.x < MID ? 18 : W - 18;
        inp.mx = Math.sign(tx - p.x) * 0.25; inp.mz = dz * 0.15;
      }
      return inp;
    }
    if (s.phase !== 'play') return inp;
    const ai = p.ai;
    const G = GOALS[p.team], D = GOALS[1 - p.team];
    const mate = teammate(s, p);
    const go = (tx, tz, arrive) => {
      const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz);
      if (d > 2) { const f = Math.min(1, d / (arrive || 8)); inp.mx = (dx / d) * f; inp.mz = (dz / d) * f; }
    };

    if (pk.owner === i) {
      if (ai.passHold > 0) { ai.passHold -= 1 / 60; inp.pass = ai.passHold > 0; return inp; }
      if (ai.wind >= 0) {
        ai.wind -= 1 / 60;
        if (mate.callShot) { const ms = stickPt(mate); go(ms.x, ms.z, 1); } else go(MID, G.z, 1);
        inp.shoot = ai.wind > 0; if (!inp.shoot) ai.wind = -1;
        return inp;
      }
      const dGoal = Math.abs(p.z - G.z), ax = Math.abs(p.x - MID);
      const facingGoal = (p.fz * (G.z - p.z)) > 0 && (p.z - G.z) * G.dir > 10;
      let blocker = null;
      for (const o of s.players) {
        if (o.team === p.team || o.stun > 0) continue;
        const dx = o.x - p.x, dz = o.z - p.z, d = hyp(dx, dz);
        if (d < 22 && (dx * p.fx + dz * p.fz) / d > 0.5) blocker = o;
      }
      const mateAhead = Math.abs(mate.z - G.z) < dGoal - 20 && mate.stun <= 0;
      // Answer a human teammate's call
      if (!mate.bot && mate.stun <= 0) {
        if (mate.callShot && Math.abs(mate.z - G.z) < dGoal - 12 && dGoal < 160 && Math.random() < 0.12) {
          ai.wind = 0.22 + Math.random() * 0.25; inp.shoot = true; const ms = stickPt(mate); go(ms.x, ms.z, 1); return inp;
        }
      }
      // Shoot when there is a chance: in front of the goal, not from a bad angle, and nobody in the
      // lane. The longer the bot has carried the puck in the zone, the readier it is to let one go.
      if (ai.ownSince < 0) ai.ownSince = s.t;
      const front = (p.z - G.z) * G.dir, held = s.t - ai.ownSince;
      const angleOk = front > 6 && ax < 12 + front * 0.75;
      const open = laneOpen(s, p, MID, G.z);
      if (angleOk && dGoal < 62) {
        const chance = open ? 0.5 : (held > 2 ? 0.12 : 0.03);
        if (Math.random() < chance) { inp.shoot = true; ai.wind = 0.03; go(MID, G.z, 1); return inp; }
      } else if (angleOk && dGoal < 125) {
        const chance = open ? (mate.deflect ? 0.2 : 0.09) + (held > 2.5 ? 0.1 : 0) : (held > 4 ? 0.06 : 0.01);
        // Mostly a quick wrist shot; now and then a slapshot, more often when the teammate waits for a tip
        if (Math.random() < chance) { ai.wind = Math.random() < (mate.deflect ? 0.5 : 0.25) ? 0.45 + Math.random() * 0.4 : 0.03; inp.shoot = true; go(MID, G.z, 1); return inp; }
      }
      if (blocker) {
        if (p.dekeCd <= 0 && Math.random() < 0.12) inp.deke = true;
        else if (mateAhead && Math.random() < 0.05) { inp.pass = true; ai.passHold = 0.3; } // saucer over the blocker
      } else if (mateAhead && !mate.deflect && dGoal > 90 && Math.random() < 0.012) inp.pass = true;
      let tx = MID + (p.x < MID ? -11 : 11), tz = G.z + G.dir * 42;
      if (blocker) tx += blocker.x < p.x ? 24 : -24;
      go(tx, tz, 4);
      // Open ice ahead on the way up: sprint the puck into the zone
      inp.sprint = !blocker && dGoal > 110 && p.stamina > 0.5;
      return inp;
    }

    ai.ownSince = -1;
    const carrier = pk.owner >= 0 ? s.players[pk.owner] : null;
    inp.sprint = p.stamina > 0.75 && !carrier && hyp(p.x - pk.x, p.z - pk.z) > 35;
    if (!carrier && pk.shooter === mate.i && pk.shotT < 1.0 && pk.kind !== 'pass' && Math.abs(p.z - G.z) < 35) {
      inp.deflect = true; // teammate shot: stay set for the tip-in
      return inp;
    }
    if (carrier && carrier.team === p.team) {
      if (Math.abs(carrier.z - G.z) < 160) {
        const fx = MID + (p.i % 2 ? 6 : -6), fz = G.z + G.dir * 15;
        go(fx, fz, 6);
        inp.deflect = hyp(p.x - fx, p.z - fz) < 16;
      } else {
        go(carrier.x < MID ? MID + 38 : MID - 38, carrier.z - G.dir * 35, 8);
      }
    } else if (carrier) {
      const meD = hyp(p.x - carrier.x, p.z - carrier.z), mateD = hyp(mate.x - carrier.x, mate.z - carrier.z);
      if (meD <= mateD || mate.stun > 0) {
        go(carrier.x + carrier.vx * 0.15, carrier.z + carrier.vz * 0.15, 2);
        if (meD < 13 && p.checkCd <= 0 && Math.random() < 0.2) inp.check = true;
        inp.sprint = meD > 28 && p.stamina > 0.4;                  // chase the carrier down
      } else {
        const hx = MID + (carrier.x - MID) * 0.4, hz = D.z + D.dir * 35;
        go(hx, hz, 8);
        inp.sprint = hyp(p.x - hx, p.z - hz) > 70 && p.stamina > 0.55; // hurry back on defence
      }
    } else {
      const meD = hyp(p.x - pk.x, p.z - pk.z), mateD = hyp(mate.x - pk.x, mate.z - pk.z);
      if (meD <= mateD || mate.stun > 0) go(pk.x + pk.vx * 0.2, pk.z + pk.vz * 0.2, 1);
      else go(MID + (pk.x < MID ? 26 : -26), (pk.z + D.z) / 2, 8);
    }
    return inp;
  }

  // ---------- State sent over the network ----------
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  function snapshot(s) {
    const pk = s.puck;
    return {
      c: r1(s.clock), ph: s.phase, sc: s.score.slice(), ft: s.phase === 'faceoff' ? r1(s.phaseT) : 0, // ft: faceoff time left, for the 3-2-1
      ot: s.phase === 'over' ? r1(s.phaseT) : 0,     // ot: time left until the next online game
      cel: s.phase === 'goal' ? s.lastGoal ?? -1 : s.phase === 'over' ? s.winner ?? -1 : -1, // team that is celebrating
      pk: [r1(pk.x), r1(pk.z), pk.owner, pk.air > 0 ? r1(Math.sin(Math.PI * (1 - pk.air / pk.airT)) * 7) : pk.owner < 0 && pk.shotH > 0 ? r1(pk.shotH * 13 * Math.min(1, Math.abs(pk.z - pk.hz0) / pk.hdist)) : 0],
      p: s.players.map(p => [r1(p.x), r1(p.z), r2(p.fx), r2(p.fz), p.stun > 0 ? 1 : 0, p.side,
        p.windup >= 0 ? r2(p.windup) : -1, p.deflect ? 1 : 0, r1(hyp(p.vx, p.vz)), p.checkT > 0 ? 1 : 0, p.dekeT > 0 ? 1 : 0,
        r1(p.sox), r1(p.soz), p.callShot ? 2 : p.callPassT > 0 ? 1 : 0, p.skate, p.lean, p.charge >= 0 ? r2(p.charge / K.CHARGE_MAX) : -1, p.swingT > 0 ? 1 : 0, r2(p.stamina), p.sprinting ? 1 : 0, p.helmet ? 1 : 0]),
      g: s.goalies.map(g => [r1(g.x), r1(g.z), g.pose || 0]),
      n: s.players.map(p => (p.bot ? p.botName || '' : p.name)),
    };
  }

  const LAYOUT = {
    blue: [L / 2 - 40, L / 2 + 40], center: L / 2,
    circleX: [MID - 38, MID + 38], circleZ: [GOALS[0].z + 38, GOALS[1].z - 38], circleR: 26,
    neutralZ: [L / 2 - 22, L / 2 + 22],
  };
  // Network protocol version: browser and server must match. Bump it when the messages or
  // the snapshot format change.
  const PROTOCOL = 2; // 2: a spectator is moved into a freed player slot ('slot' message)
  // Game version (semantic versioning). Kept in step with package.json by scripts/bump-version.js.
  const VERSION = '0.4.6';
  // Rules a server may override in its config (numbers only); see server.config.example.json
  const RULE_KEYS = ['WIN_GOALS', 'GOAL_PAUSE', 'ACC', 'MAXV', 'MAXV_PUCK', 'WRIST_V', 'SLAP_MIN', 'SLAP_MAX', 'PASS_V', 'SAUCER_V',
    'CHECK_CD', 'STUN', 'SPRINT_MAX', 'STAM_DRAIN', 'STAM_REGEN', 'GOALIE_V', 'BOT_SPEED', 'BOT_THINK', 'BOT_STEAL', 'STEAL', 'SAVE_FAR'];
  function applyRules(rules) {
    const applied = {};
    for (const k of RULE_KEYS) if (rules && Number.isFinite(rules[k])) { K[k] = rules[k]; applied[k] = rules[k]; }
    return applied;
  }
  return { createState, step, botInput, snapshot, faceoff, K, GOALS, W, L, R, MID, POST_L, POST_R, EMPTY, LAYOUT, PROTOCOL, VERSION, RULE_KEYS, applyRules };
});
