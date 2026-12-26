// Copyright (C) 2026 JP Hakoluoto. GnuHL is free software: GNU GPL version 3 or later,
// with additional terms under section 7 (see LICENSE, ADDITIONAL-TERMS.md and NOTICE).
// Works based on GnuHL must keep the attribution "Based on GnuHL by JP Hakoluoto".
// Shared game logic: runs both on the server (Node) and in the browser.
// Coordinates: x = 0..W (width), z = 0..L (length). The top end is z = 0.
// Team 0 (orange) attacks the top goal, team 1 (blue) attacks the bottom goal.
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = m;
  } else {
    root.Sim = m;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const W = 150;
  const L = 300;
  const R = 24;
  const MID = 75;
  const POST_L = MID - 9;
  const POST_R = MID + 9;
  // dir = direction from the goal towards centre ice
  const GOALS = [
    { z: 30, back: 19, dir: 1 },
    { z: L - 30, back: L - 19, dir: -1 },
  ];

  const K = {
    ACC: 112,
    MAXV: 54,
    MAXV_PUCK: 48,
    FRIC: 2.0,
    TURN: 8,
    STOP_BRAKE: 3.2,
    CROSS_BOOST: 1.3,
    STICK_MIN: 5,
    STICK_MAX: 12,
    BLADE_V: 135,
    SWEEP_DEKE: 12,
    PUCK_FRIC: 0.5,
    PUCK_BOUNCE: 0.65,
    PLAYER_BOUNCE: 0.35,
    DASH_V: 100,
    DASH_T: 0.28,
    DASH_CD: 1.0,
    STICK: 7,
    REACH: 7,
    PICK_R: 10,
    FEED_R: 15,
    DEFLECT_R: 9,
    PICK_V: 140,
    PASS_TAP: 0.15,
    WRIST_V: 160,
    SLAP_HOLD: 0.42,
    SLAP_MIN: 185,
    SLAP_MAX: 275,
    PASS_V: 125,
    STEAL: 1.8,
    SAUCER_HOLD: 0.18,
    SAUCER_V: 112,
    CHECK_CD: 1.0,
    HIT_V: 44,
    HIT_SPAN: 45,
    STUN: 1.1,
    DEKE_T: 0.35,
    DEKE_CD: 0.55,
    WIN_GOALS: 3,
    GOAL_PAUSE: 8,
    GOALIE_V: 44,
    DEFLECT_MIN: 75,
    BOT_SPEED: 1.0,
    BOT_AGILE: 1.45,
    SPIN_T: 0.42,
    BOT_THINK: 0.18,
    BOT_STEAL: 0.4,
    SAVE_EASY: 120,
    SAVE_FAR: 0.42,
    // Scoring: a clean shot the goalie sees is nearly always saved. Goals come from a dangle (the goalie
    // faked), a tip-in, a one-timer off a lateral pass or a screen in front of him.
    SAVE_CLEAN: 0.95,
    DANGLE: 0.5,
    TIP: 0.48,
    ONE_T: 0.45,
    SCREEN: 0.32,
    ONE_T_WIN: 0.35,
  };

  const EMPTY = {
    mx: 0,
    mz: 0,
    ax: 0,
    az: 0,
    shoot: false,
    pass: false,
    deke: false,
    deflect: false,
  };

  function newPlayer(i, team) {
    return {
      i,
      team,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      fx: 0,
      fz: team === 0 ? -1 : 1,
      stun: 0,
      checkCd: 0,
      checkT: 0,
      dekeCd: 0,
      dekeT: 0,
      side: 1,
      windup: -1,
      passWind: -1,
      deflect: false,
      prev: {},
      name: '',
      bot: true,
      holdT: -1,
      skate: 0,
      lean: 0,
      swingT: 0,
      swingCd: 0,
      dashT: 0,
      dashCd: 0,
      helmet: true,
      ai: { wind: -1, passHold: 0, ownSince: -1 },
      recvT: -9,
      recvLat: 0,
      aimed: false,
      sweep: 0,
      sox: 0,
      soz: team === 0 ? -7 : 7,
    };
  }

  // Bots get a fine animal name for the game: an alliterative adjective and an animal, at most 14 characters
  const BOT_NAMES = [
    'Grumpy Gnu',
    'Gentle Gnu',
    'Tiny Tux',
    'Turbo Tux',
    'Proud Puffin',
    'Puffy Puffin',
    'Wild Walrus',
    'Wise Walrus',
    'Mighty Moose',
    'Merry Moose',
    'Bold Bison',
    'Big Bison',
    'Lucky Lynx',
    'Lazy Lynx',
    'Odd Otter',
    'Brave Bear',
    'Burly Bear',
    'Busy Beaver',
    'Fancy Fox',
    'Fast Fox',
    'Wily Wolf',
    'Silly Seal',
    'Swift Seal',
    'Happy Hare',
    'Hasty Hare',
    'Old Owl',
    'Royal Reindeer',
    'Noble Narwhal',
    'Polite Penguin',
    'Pesky Penguin',
    'Young Yak',
    'Bad Badger',
    'Eager Ermine',
    'Odd Orca',
    'Mean Musk Ox',
    'Wild Wolverine',
  ];
  function botNames(n) {
    const pool = BOT_NAMES.slice();
    const out = [];
    for (let k = 0; k < n; k++) {
      out.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
    }
    return out;
  }

  function createState() {
    const s = {
      t: 0,
      clock: 0,
      phase: 'faceoff',
      phaseT: 1.2,
      score: [0, 0],
      events: [],
      players: [0, 1, 2, 3].map((i) => newPlayer(i, i < 2 ? 0 : 1)),
      goalies: [
        { team: 1, goal: 0, x: MID, z: GOALS[0].z + 4 },
        { team: 0, goal: 1, x: MID, z: GOALS[1].z - 4 },
      ],
      puck: {
        x: MID,
        z: L / 2,
        vx: 0,
        vz: 0,
        owner: -1,
        shooter: -1,
        shotT: 9,
        block: 0,
        deflected: false,
        isPass: false,
        kind: '',
        checked: [false, false],
        touches: [],
      },
    };
    botNames(4).forEach((n, i) => {
      s.players[i].botName = n;
    });
    faceoff(s);
    return s;
  }

  function faceoff(s) {
    const c = L / 2;
    const pos = [
      [MID - 23, c + 16],
      [MID + 23, c + 16],
      [MID - 23, c - 16],
      [MID + 23, c - 16],
    ];
    s.players.forEach((p, i) => {
      p.helmet = true; // helmets go back on at every stoppage
      p.x = pos[i][0];
      p.z = pos[i][1];
      p.vx = p.vz = 0;
      p.fx = 0;
      p.fz = p.team === 0 ? -1 : 1;
      p.stun = 0;
      p.windup = -1;
      p.checkT = 0;
      p.deflect = false;
      p.spinT = 0;
      p.ai.wind = -1;
    });
    s.goalies[0].x = MID;
    s.goalies[0].z = GOALS[0].z + 4;
    s.goalies[1].x = MID;
    s.goalies[1].z = GOALS[1].z - 4;
    for (const g of s.goalies) {
      g.pose = 0;
      g.poseT = 0;
      g.hold = 0;
    }
    Object.assign(s.puck, {
      x: MID,
      z: L / 2,
      vx: 0,
      vz: 0,
      owner: -1,
      shooter: -1,
      shotT: 9,
      block: 0,
      deflected: false,
      isPass: false,
      kind: '',
      checked: [false, false],
      touches: [],
      frozen: 0,
      air: 0,
      airT: 0,
      saucerAssist: false,
      shotH: 0,
      hz0: 0,
      hdist: 1,
    });
    // countdown: an online room holds every faceoff for 3-2-1 (s.countdown seconds); locally the browser counts
    s.phase = 'faceoff';
    s.phaseT = s.countdown || 1.2;
  }

  function ev(s, e) {
    s.events.push(e);
  }
  const hyp = Math.hypot;
  function teammate(s, p) {
    return s.players[p.team * 2 + (p.i % 2 === 0 ? 1 : 0)];
  }

  // The stick blade is a point relative to the player (sox, soz).
  function stickPt(p) {
    const ext = p.deflect ? 2 : 0;
    return { x: p.x + p.sox + p.fx * ext, z: p.z + p.soz + p.fz * ext };
  }

  function segDist(px, pz, ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return hyp(px - (ax + dx * t), pz - (az + dz * t));
  }

  function damp(e, k, dt) {
    const f = Math.exp(-k * dt);
    e.vx *= f;
    e.vz *= f;
  }

  // Boards with rounded corners. Returns true on contact.
  function boards(e, r, b) {
    let cz = null;
    if (e.z < R) {
      cz = R;
    } else if (e.z > L - R) {
      cz = L - R;
    }
    if (cz !== null && (e.x < R || e.x > W - R)) {
      const cx = e.x < R ? R : W - R;
      const dx = e.x - cx;
      const dz = e.z - cz;
      const d = hyp(dx, dz);
      const lim = R - r;
      if (d > lim) {
        const nx = dx / d;
        const nz = dz / d;
        e.x = cx + nx * lim;
        e.z = cz + nz * lim;
        const vn = e.vx * nx + e.vz * nz;
        if (vn > 0) {
          e.vx -= (1 + b) * vn * nx;
          e.vz -= (1 + b) * vn * nz;
        }
        return true;
      }
      return false;
    }
    let hit = false;
    if (e.x < r) {
      e.x = r;
      if (e.vx < 0) {
        e.vx = -e.vx * b;
      }
      hit = true;
    }
    if (e.x > W - r) {
      e.x = W - r;
      if (e.vx > 0) {
        e.vx = -e.vx * b;
      }
      hit = true;
    }
    if (e.z < r) {
      e.z = r;
      if (e.vz < 0) {
        e.vz = -e.vz * b;
      }
      hit = true;
    }
    if (e.z > L - r) {
      e.z = L - r;
      if (e.vz > 0) {
        e.vz = -e.vz * b;
      }
      hit = true;
    }
    return hit;
  }

  // Goal frames are obstacles (except the goal mouth, which the goal check handles).
  function nets(e, r, b, mouthOpen) {
    for (const g of GOALS) {
      let z0 = Math.min(g.z, g.back) - r;
      let z1 = Math.max(g.z, g.back) + r;
      // The goal mouth stays open for the puck: no collision band in front of the goal line
      if (mouthOpen && e.x > POST_L + 0.8 && e.x < POST_R - 0.8) {
        if (g.dir === 1) {
          z1 = g.z;
        } else {
          z0 = g.z;
        }
      }
      const x0 = POST_L - r;
      const x1 = POST_R + r;
      if (e.x > x0 && e.x < x1 && e.z > z0 && e.z < z1) {
        const pl = e.x - x0;
        const pr = x1 - e.x;
        const pt = e.z - z0;
        const pb = z1 - e.z;
        const m = Math.min(pl, pr, pt, pb);
        if (m === pl) {
          e.x = x0;
          if (e.vx > 0) {
            e.vx = -e.vx * b;
          }
        } else if (m === pr) {
          e.x = x1;
          if (e.vx < 0) {
            e.vx = -e.vx * b;
          }
        } else if (m === pt) {
          e.z = z0;
          if (e.vz > 0) {
            e.vz = -e.vz * b;
          }
        } else {
          e.z = z1;
          if (e.vz < 0) {
            e.vz = -e.vz * b;
          }
        }
      }
    }
  }

  function touch(s, i) {
    const pk = s.puck;
    pk.shotH = 0;
    if (pk.touches.length && s.players[pk.touches[0]].team !== s.players[i].team) {
      pk.saucerAssist = false;
    }
    pk.touches = [i].concat(pk.touches.filter((x) => x !== i)).slice(0, 3);
  }

  function release(s, p, vx, vz, kind) {
    const pk = s.puck;
    pk.owner = -1;
    pk.vx = vx;
    pk.vz = vz;
    pk.shooter = p.i;
    pk.shotT = 0;
    pk.block = 0.25;
    pk.deflected = false;
    pk.isPass = kind === 'pass' || kind === 'saucer';
    pk.kind = kind;
    pk.checked = [false, false];
    pk.x0 = pk.x;
    pk.oneT = 0;
    pk.why = [];
    ev(s, { t: kind, p: p.i });
  }

  // Shot: aimed at the goal target (mouse reticle for humans, a corner for bots) or at a teammate's
  // blade for a tip-in. Height h (0..1) makes the puck rise towards the crossbar.
  function shoot(s, p, charge) {
    const g = GOALS[p.team];
    const m = teammate(s, p);
    const slap = charge >= K.SLAP_HOLD;
    const cRaw = Math.min(1, (charge - K.SLAP_HOLD) / 0.8);
    const sp = slap ? K.SLAP_MIN + (K.SLAP_MAX - K.SLAP_MIN) * Math.sqrt(cRaw) : K.WRIST_V;
    let tx;
    let tz;
    let h = 0;
    const tipReady = m.deflect && m.stun <= 0 && Math.abs(m.z - g.z) < Math.abs(p.z - g.z) - 15;
    const ms = stickPt(m);
    const mdx = ms.x - p.x;
    const mdz = ms.z - p.z;
    const mdl = hyp(mdx, mdz) || 1;
    const towardsMate = (p.fx * mdx + p.fz * mdz) / mdl;
    if (tipReady && towardsMate > (p.bot ? 0.55 : 0.8)) {
      tx = mdx;
      tz = mdz;
    } else if (p.aimed && p.aimLen > K.STICK_MAX) {
      // Human: the puck goes where the mouse points
      tx = p.x + p.aimX - s.puck.x;
      tz = p.z + p.aimZ - s.puck.z;
    } else if (p.bot) {
      // Bots shoot for the side the goalie leaves open (always when he bit on a deke), or anywhere
      // on the net when he is square
      const gk = s.goalies[p.team];
      const gx = gk.fakeT > 0 ? gk.fakeX : gk.x;
      const off = gx - MID;
      const faked = gk.fakeT > 0 || gk.wasFaked > 0;
      const side =
        Math.abs(off) > 1.5 && (faked || Math.random() < 0.6)
          ? -Math.sign(off)
          : Math.random() < 0.5
            ? -1
            : 1;
      tx = MID + side * (faked ? 6.5 : 3 + Math.random() * 5) - p.x;
      tz = g.z - p.z;
    } else {
      tx = p.fx;
      tz = p.fz;
    }
    // Height comes from the charge: past the halfway mark the slapshot starts to rise
    const c01 = slap ? Math.min(1, (charge - K.SLAP_HOLD) / 0.8) : 0;
    h = c01 > 0.5 ? (c01 - 0.5) * 2 : 0;
    const tl = hyp(tx, tz) || 1;
    let dx = tx / tl;
    let dz = tz / tl;
    const a = (slap ? 0.015 + 0.01 * Math.min(1, charge) : 0.012) * (Math.random() * 2 - 1);
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const rx = dx * c - dz * sn;
    const rz = dx * sn + dz * c;
    release(s, p, rx * sp + p.vx * 0.15, rz * sp + p.vz * 0.15, slap ? 'slap' : 'wrist');
    const pk = s.puck;
    pk.shotH = h;
    pk.hz0 = pk.z;
    pk.hx0 = pk.x;
    pk.hdist = 55;
    pk.power = c01;
    // One-timer: shot (or its wind-up started) right as a teammate's pass arrived. The further the
    // pass moved the puck across the ice, the further the goalie has to slide to get there.
    const started = s.t - Math.max(0, charge);
    pk.oneT =
      p.recvT >= 0 && started - p.recvT < K.ONE_T_WIN && s.t - p.recvT < K.ONE_T_WIN + 1.2
        ? Math.max(0, Math.min(1, (p.recvLat - 4) / 26))
        : 0;
    p.recvT = -9;
    // A human's hard shot often slips past a defending bot's stick (decided once per shot)
    pk.slipBots = !p.bot && Math.random() < 0.6;
  }

  // Pass along the ice, or a saucer pass that flies over the opponents' sticks and lands in front of the teammate.
  function pass(s, p, saucer) {
    const m = teammate(s, p);
    const v = saucer ? K.SAUCER_V : K.PASS_V;
    const tx = m.x + m.vx * 0.35 - p.x;
    const tz = m.z + m.vz * 0.35 - p.z;
    const d = hyp(tx, tz) || 1;
    release(s, p, (tx / d) * v, (tz / d) * v, saucer ? 'saucer' : 'pass');
    if (saucer) {
      const ft = Math.max(0.25, Math.min(1.1, (d / v) * 0.85));
      s.puck.air = ft;
      s.puck.airT = ft;
    }
  }

  // A human's one button, released with the puck after holding it for heldFor seconds. Everything
  // goes where he aims: the mouse (or the stick on a touch screen), or his facing if he is not aiming.
  //   short tap            -> a pass along the ice
  //   a little longer      -> a shot, or a saucer pass when aimed at a teammate
  //   long (SLAP_HOLD on)  -> a slapshot
  function release1(s, p, heldFor) {
    const aim = aimDirection(p);
    if (heldFor < K.PASS_TAP) {
      release(s, p, aim.x * K.PASS_V + p.vx * 0.15, aim.z * K.PASS_V + p.vz * 0.15, 'pass');
      return;
    }
    if (heldFor < K.SLAP_HOLD) {
      const along = aimedAtTeammate(s, p, aim);
      if (along > 0) {
        saucerTowards(s, p, aim, along);
        return;
      }
    }
    shoot(s, p, heldFor);
  }
  function aimDirection(p) {
    const dx = p.aimed ? p.aimX : p.fx;
    const dz = p.aimed ? p.aimZ : p.fz;
    const d = hyp(dx, dz) || 1;
    return { x: dx / d, z: dz / d };
  }
  // How far along the aim line the teammate's stick is, if the line passes close to it; 0 if not
  function aimedAtTeammate(s, p, aim) {
    const mate = teammate(s, p);
    if (mate.stun > 0) {
      return 0;
    }
    const blade = stickPt(mate);
    const rx = blade.x - s.puck.x;
    const rz = blade.z - s.puck.z;
    const along = rx * aim.x + rz * aim.z; // distance ahead along the aim
    const aside = Math.abs(rx * aim.z - rz * aim.x); // distance off the aim line
    return along > 12 && aside < 6 + along * 0.12 ? along : 0;
  }
  // A saucer pass: it flies over the sticks and lands just before the teammate
  function saucerTowards(s, p, aim, distance) {
    const v = K.SAUCER_V;
    release(s, p, aim.x * v + p.vx * 0.15, aim.z * v + p.vz * 0.15, 'saucer');
    const flight = Math.max(0.25, Math.min(1.1, (distance / v) * 0.85));
    s.puck.air = flight;
    s.puck.airT = flight;
  }

  function loosePuck(s, vx, vz) {
    const pk = s.puck;
    pk.owner = -1;
    pk.vx = vx;
    pk.vz = vz;
    pk.shooter = -1;
    pk.block = 0;
    pk.isPass = false;
    pk.kind = '';
  }

  // Body check: a skates into b along (nx, nz) with power k (0..1), which comes from the closing speed
  function hit(s, a, b, nx, nz, k) {
    a.checkCd = K.CHECK_CD;
    if (b.dekeT > 0) {
      ev(s, { t: 'evade', p: b.i });
      return;
    }
    const big = k > 0.55;
    a.checkT = 0.2;
    a.fx = nx;
    a.fz = nz;
    b.stun = 0.6 + 1.7 * k;
    b.windup = -1;
    b.holdT = -1;
    const knock = 60 + 120 * k;
    b.vx += nx * knock;
    b.vz += nz * knock;
    a.vx *= 0.5;
    a.vz *= 0.5;
    if (s.puck.owner === b.i) {
      loosePuck(s, b.vx * 0.6 + nx * 40, b.vz * 0.6 + nz * 40);
    }
    const helmet = b.helmet && Math.random() < 0.35 + 0.6 * k;
    if (helmet) {
      b.helmet = false;
    }
    ev(s, { t: 'hit', a: a.i, b: b.i, big, k, helmet, fx: nx, fz: nz });
  }

  // A deke fakes the opponents: nearby bots lunge and the goalie slides to the side the puck came
  // from (forehand-backhand or backhand-forehand), leaving the other side open for a moment.
  function fake(s, p) {
    const pk = s.puck;
    const dir = Math.sign(p.bladeVX || p.side || 1);
    const fx = pk.x - dir * 10;
    const fz = pk.z;
    let bots = 0;
    let goalie = false;
    for (const o of s.players) {
      if (o.team === p.team || o.stun > 0 || !o.bot) {
        continue;
      }
      if (hyp(o.x - p.x, o.z - p.z) < 26 && !(o.ai.immune > 0)) {
        o.ai.fooled = 0.55;
        o.ai.immune = 1.6;
        o.ai.fakeX = fx;
        o.ai.fakeZ = fz;
        bots++;
      }
    }
    const g = s.goalies[p.team];
    const G = GOALS[p.team];
    if (
      Math.abs(p.z - G.z) < 60 &&
      Math.abs(p.x - MID) < 45 &&
      !(g.fakeCd > 0) &&
      Math.random() < 0.75
    ) {
      g.fakeCd = 1.2;
      g.fakeT = 0.45;
      g.fakeX = Math.max(MID - 10, Math.min(MID + 10, MID + (fx - MID) * 0.8));
      g.pose = g.fakeX < g.x ? 1 : 2;
      g.poseT = 0.45;
      goalie = true;
    }
    ev(s, { t: 'deke', p: p.i, bots, goalie });
  }

  // Quick tap: stick swing / poke check
  function swing(s, p) {
    if (p.swingCd > 0) {
      return;
    }
    p.swingT = 0.25;
    p.swingCd = 0.4;
    const pk = s.puck;
    const st = stickPt(p);
    const bx = st.x + p.fx * 3;
    const bz = st.z + p.fz * 3;
    const d = hyp(pk.x - bx, pk.z - bz);
    if (d < 10) {
      if (pk.owner >= 0 && s.players[pk.owner].team !== p.team) {
        const c = s.players[pk.owner];
        if (Math.random() < (c.dekeT > 0 ? 0.15 : p.bot ? 0.35 : 0.55)) {
          loosePuck(
            s,
            p.fx * 70 + (Math.random() - 0.5) * 40,
            p.fz * 70 + (Math.random() - 0.5) * 40,
          );
          touch(s, p.i);
          c.windup = -1;
          ev(s, { t: 'poke', p: p.i });
        }
      } else if (pk.owner < 0) {
        pk.vx += p.fx * 110;
        pk.vz += p.fz * 110;
        touch(s, p.i);
      }
    }
    ev(s, { t: 'swing', p: p.i });
  }

  // A dash: a short burst of speed the way the player skates (or faces, standing still), at most
  // once every DASH_CD seconds. Running into an opponent during it is a body check.
  function dash(s, p, inp) {
    if (p.dashCd > 0 || p.stun > 0) {
      return;
    }
    const mx = +inp.mx || 0;
    const mz = +inp.mz || 0;
    const ml = hyp(mx, mz);
    const dx = ml > 0.1 ? mx / ml : p.fx;
    const dz = ml > 0.1 ? mz / ml : p.fz;
    p.vx = dx * K.DASH_V;
    p.vz = dz * K.DASH_V;
    p.dashT = K.DASH_T;
    p.dashCd = K.DASH_CD;
    p.checkT = K.DASH_T; // the client draws speed lines while checkT > 0
    ev(s, { t: 'lunge', p: p.i, k: 0.5 });
  }

  // Two opponents collide at closingSpeed; (nx, nz) points from A to B. The one skating in harder
  // is the hitter, and it is a body check only with intent: he is dashing into the man, or the
  // two crash head-on. The puck carrier never hits (he would lose the puck doing it).
  function tryBodyCheck(s, A, B, nx, nz, closingSpeed) {
    const aIn = A.vx * nx + A.vz * nz; // A's speed towards B
    const bIn = -(B.vx * nx + B.vz * nz); // B's speed towards A
    const aHits = aIn >= bIn;
    const hitter = aHits ? A : B;
    const victim = aHits ? B : A;
    const hitterIn = aHits ? aIn : bIn;
    const headOn = aIn > 15 && bIn > 15;
    if (!(hitter.dashT > 0) && !headOn) {
      return false;
    }
    if (hitterIn < K.HIT_V * 0.6) {
      return false;
    }
    if (s.puck.owner === hitter.i || hitter.checkCd > 0 || hitter.stun > 0 || victim.stun > 0) {
      return false;
    }
    const power = Math.min(1, (closingSpeed - K.HIT_V) / K.HIT_SPAN);
    hit(s, hitter, victim, aHits ? nx : -nx, aHits ? nz : -nz, power);
    return true;
  }

  function movePlayers(s, inputs, dt, actions) {
    const pk = s.puck;
    for (const p of s.players) {
      const inp = inputs[p.i] || EMPTY;
      p.checkCd = Math.max(0, p.checkCd - dt);
      p.dekeCd = Math.max(0, p.dekeCd - dt);
      p.dekeT = Math.max(0, p.dekeT - dt);
      p.checkT = Math.max(0, p.checkT - dt);
      p.swingT = Math.max(0, (p.swingT || 0) - dt);
      p.swingCd = Math.max(0, (p.swingCd || 0) - dt);
      p.callPassT = Math.max(0, (p.callPassT || 0) - dt);
      p.dashT = Math.max(0, p.dashT - dt);
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.skate = 0;
      p.lean = 0;
      if (p.stun > 0) {
        p.stun -= dt;
        damp(p, 3, dt);
        p.deflect = false;
        p.windup = -1;
        p.aimed = false;
        p.holdT = -1;
        p.spinT = 0;
        p.dashT = 0;
      } else {
        let mx = +inp.mx || 0;
        let mz = +inp.mz || 0;
        // Loading a slapshot: no strides, the player just glides on his momentum
        if (p.windup >= K.SLAP_HOLD && pk.owner === p.i) {
          mx = 0;
          mz = 0;
        }
        const ml = hyp(mx, mz);
        if (ml > 1) {
          mx /= ml;
          mz /= ml;
        }
        const has = pk.owner === p.i;
        let max = has ? K.MAXV_PUCK : K.MAXV;
        if (p.windup >= 0 && p.windup < K.SLAP_HOLD) {
          max *= 0.85;
        } // a loaded slapshot keeps its glide speed
        if (p.deflect) {
          max *= 0.8;
        }
        if (p.bot) {
          max *= K.BOT_SPEED;
        }
        if (p.dashT > 0) {
          max = Math.max(max, K.DASH_V);
        } // a dash is faster than skating
        const ax = +inp.ax || 0;
        const az = +inp.az || 0;
        const al = hyp(ax, az);
        p.aimed = al > 0.01;
        p.aimX = ax;
        p.aimZ = az;
        p.aimLen = al;

        // Skating: stride, glide, crossovers in turns and hockey stops
        const sp0 = hyp(p.vx, p.vz);
        if (ml > 0.1) {
          const il = hyp(mx, mz);
          const ix = mx / il;
          const iz = mz / il;
          let acc = K.ACC * (p.bot ? K.BOT_SPEED : 1);
          const agile = p.bot ? K.BOT_AGILE : 1; // bots cut sharper and stop harder
          if (sp0 > 30) {
            const vx = p.vx / sp0;
            const vz = p.vz / sp0;
            const dot = vx * ix + vz * iz;
            const cross = vx * iz - vz * ix;
            if (sp0 > 40 && dot < -0.45) {
              p.skate = 4;
              damp(p, K.STOP_BRAKE * agile, dt);
              acc *= 0.4 * agile;
            } else if (Math.abs(cross) > 0.45) {
              p.skate = 2;
              p.lean = ix > 0.2 ? 1 : ix < -0.2 ? -1 : cross > 0 ? 1 : -1;
              acc *= K.CROSS_BOOST * agile;
              // A tight turn: the edges bite and swing the speed round instead of only adding to it
              if (agile > 1) {
                const k = Math.min(1, (agile - 1) * 3 * dt);
                const nv = sp0;
                p.vx += (ix * nv - p.vx) * k;
                p.vz += (iz * nv - p.vz) * k;
              }
            } else {
              p.skate = 1;
            }
          } else {
            p.skate = 1;
          }
          p.vx += mx * acc * dt;
          p.vz += mz * acc * dt;
        } else {
          damp(p, p.windup >= K.SLAP_HOLD ? K.FRIC * 0.35 : K.FRIC, dt);
        } // a loaded slapshot glides a little further

        let moved = 0;
        if (p.aimed) {
          // Mouse: the blade moves towards the pointer, at most a stick length away
          const len = Math.max(K.STICK_MIN, Math.min(K.STICK_MAX, al));
          const tx = (ax / al) * len;
          const tz = (az / al) * len;
          const dx = tx - p.sox;
          const dz = tz - p.soz;
          const d = hyp(dx, dz);
          const st = K.BLADE_V * dt;
          const osx = p.sox;
          if (d > st) {
            p.sox += (dx / d) * st;
            p.soz += (dz / d) * st;
            moved = st;
          } else {
            p.sox = tx;
            p.soz = tz;
            moved = d;
          }
          p.bladeVX = (p.sox - osx) / dt;
          const ol = hyp(p.sox, p.soz) || 1;
          p.fx = p.sox / ol;
          p.fz = p.soz / ol;
        } else {
          if (ml > 0.1) {
            const dl = hyp(mx, mz);
            const k = Math.min(1, K.TURN * (p.bot ? K.BOT_AGILE : 1) * dt);
            p.fx += (mx / dl - p.fx) * k;
            p.fz += (mz / dl - p.fz) * k;
            const fl = hyp(p.fx, p.fz) || 1;
            p.fx /= fl;
            p.fz /= fl;
          }
          p.sox = p.fx * K.STICK - p.fz * p.side * 3;
          p.soz = p.fz * K.STICK + p.fx * p.side * 3;
        }
        // Spin-o-rama: the player turns a full circle on the puck, protecting it with his body
        if (p.spinT > 0) {
          p.spinT = Math.max(0, p.spinT - dt);
          const a = (1 - p.spinT / K.SPIN_T) * Math.PI * 2 * p.spinDir;
          const c = Math.cos(a);
          const sn = Math.sin(a);
          p.fx = p.spinFx * c - p.spinFz * sn;
          p.fz = p.spinFx * sn + p.spinFz * c;
          if (p.spinT <= 0) {
            p.fx = p.spinFx;
            p.fz = p.spinFz;
          }
          p.sox = p.fx * K.STICK;
          p.soz = p.fz * K.STICK;
        }
        // A fast stick sweep while carrying the puck = deke
        p.sweep = p.sweep * Math.exp(-6 * dt) + moved;
        if (has && p.aimed && actions && p.sweep > K.SWEEP_DEKE && p.dekeCd <= 0) {
          p.dekeT = K.DEKE_T;
          p.dekeCd = K.DEKE_CD;
          p.sweep = 0;
          fake(s, p);
        }
        damp(p, 0.3, dt);
        const sp = hyp(p.vx, p.vz);
        if (sp > max) {
          const f = Math.max(max / sp, Math.exp(-4 * dt));
          p.vx *= f;
          p.vz *= f;
        }

        if (actions) {
          const teamHas = pk.owner >= 0 && pk.owner !== p.i && s.players[pk.owner].team === p.team;
          const teamShot =
            pk.owner < 0 &&
            pk.shooter >= 0 &&
            pk.shooter !== p.i &&
            s.players[pk.shooter].team === p.team &&
            pk.shotT < 1.2 &&
            pk.kind !== 'pass' &&
            pk.kind !== 'saucer';
          const calling = !p.bot && (teamHas || teamShot);
          const defending = !has && !calling;

          if (inp.spin && has && p.dekeCd <= 0 && !(p.spinT > 0)) {
            // Spin away from the defender: a full turn, sliding sideways, out of reach of checks and sticks
            p.spinT = K.SPIN_T;
            p.dekeT = K.SPIN_T;
            p.dekeCd = 1.4;
            p.spinFx = p.fx;
            p.spinFz = p.fz;
            const sd = inp.spin > 0 ? 1 : -1;
            p.spinDir = sd;
            p.vx += -p.fz * sd * 38;
            p.vz += p.fx * sd * 38;
            ev(s, { t: 'spin', p: p.i });
          } else if (inp.deke && !p.prev.deke && p.dekeCd <= 0 && has) {
            p.side *= -1;
            p.dekeT = K.DEKE_T;
            p.dekeCd = K.DEKE_CD;
            p.vx += p.fx * 30;
            p.vz += p.fz * 30;
            p.bladeVX = -p.side;
            fake(s, p);
          }
          if (has) {
            // One button, aimed by the player: a short tap = a pass along the ice, a little longer =
            // a shot (a saucer pass when aimed at a teammate), a long charge = a slapshot.
            if (inp.shoot && !p.prev.shoot) {
              p.windup = 0;
            } else if (inp.shoot && p.windup >= 0) {
              p.windup += dt;
            } else if (!inp.shoot && p.windup >= 0) {
              if (p.bot) {
                shoot(s, p, p.windup);
              } else {
                release1(s, p, p.windup);
              }
              p.windup = -1;
            }
            // Bots pass with a button of their own (they aim at the teammate themselves)
            if (p.bot) {
              if (inp.pass && !p.prev.pass) {
                p.passWind = 0;
              } else if (inp.pass && p.passWind >= 0) {
                p.passWind += dt;
              } else if (!inp.pass && p.passWind >= 0 && pk.owner === p.i) {
                pass(s, p, p.passWind >= K.SAUCER_HOLD);
                p.passWind = -1;
              }
            }
          } else {
            p.windup = -1;
            p.passWind = -1;
          }

          if (p.bot) {
            if (inp.poke && !has) {
              swing(s, p);
            }
            if (inp.dash && !has) {
              dash(s, p, inp);
            }
            p.deflect = !!inp.deflect && !has;
            p.callShot = p.deflect && teamHas; // bots in the slot ask for the shot too
          } else {
            // In front of the goal he attacks, a human has his stick on the ice for a tip without
            // any button, and his bot teammate shoots for it
            const G = GOALS[p.team];
            const depth = (p.z - G.z) * G.dir;
            const atNet = !has && depth > 3 && depth < 36 && Math.abs(p.x - MID) < 24;
            if (calling) {
              // Teammate has the puck: tap = call for a pass
              if (teamHas && inp.shoot && !p.prev.shoot) {
                p.callPassT = 1.3;
                ev(s, { t: 'call', p: p.i, k: 'pass' });
              }
            } else if (defending) {
              // Without the puck: a press = a dash with the stick out (a poke check). A dash that
              // runs into an opponent is a body check.
              if (inp.shoot && !p.prev.shoot) {
                swing(s, p);
                dash(s, p, inp);
              }
              p.callPassT = 0;
            }
            p.deflect = atNet;
            p.callShot = atNet && teamHas;
          }
          if (has) {
            p.callPassT = 0;
            p.callShot = false;
          }
          // How long the button has been held without the puck: pressed as a pass arrives, it loads a
          // one-timer (a long hold before it arrives does not)
          p.holdT = !has && inp.shoot ? (p.holdT >= 0 ? p.holdT + dt : 0) : -1;
        }
      }
      p.prev = { shoot: !!inp.shoot, pass: !!inp.pass, deke: !!inp.deke };
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      boards(p, 5, K.PLAYER_BOUNCE);
      nets(p, 5, K.PLAYER_BOUNCE);
      for (const g of s.goalies) {
        const dx = p.x - g.x;
        const dz = p.z - g.z;
        const d = hyp(dx, dz);
        if (d < 11 && d > 0) {
          p.x = g.x + (dx / d) * 11;
          p.z = g.z + (dz / d) * 11;
        }
      }
    }
    // Player collisions and body checks
    const ps = s.players;
    for (let a = 0; a < ps.length; a++) {
      for (let b = a + 1; b < ps.length; b++) {
        const A = ps[a];
        const B = ps[b];
        const dx = B.x - A.x;
        const dz = B.z - A.z;
        const d = hyp(dx, dz);
        if (d > 0 && d < 10) {
          const nx = dx / d;
          const nz = dz / d;
          const o = (10 - d) / 2;
          A.x -= nx * o;
          A.z -= nz * o;
          B.x += nx * o;
          B.z += nz * o;
          const rv = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
          // Opponents colliding hard enough: maybe a body check
          const closingSpeed = -rv;
          if (
            actions &&
            A.team !== B.team &&
            closingSpeed > K.HIT_V &&
            tryBodyCheck(s, A, B, nx, nz, closingSpeed)
          ) {
            continue;
          }
          if (rv < 0) {
            const j = -rv * 0.6;
            A.vx -= nx * j;
            A.vz -= nz * j;
            B.vx += nx * j;
            B.vz += nz * j;
          }
        }
      }
    }
  }

  function goal(s, team) {
    const pk = s.puck;
    s.score[team]++;
    s.lastGoal = team;
    const own = pk.touches.filter((i) => s.players[i].team === team);
    ev(s, {
      t: 'goal',
      team,
      scorer: own[0] ?? -1,
      assist: own[1] ?? -1,
      deflected: pk.deflected && pk.shotT < 1.2,
      kind: pk.kind,
      saucer: !!pk.saucerAssist,
      how: pk.checked[team] ? (pk.why || []).join(' ') : '',
    });
    const g = GOALS[team];
    pk.vx = pk.vz = 0;
    pk.owner = -1;
    pk.x = Math.max(POST_L + 2, Math.min(POST_R - 2, pk.x));
    pk.z = (g.z + g.back) / 2;
    s.phase = 'goal';
    s.phaseT = K.GOAL_PAUSE;
  }

  function updatePuck(s, dt) {
    const pk = s.puck;
    pk.shotT += dt;
    if (pk.owner >= 0) {
      const p = s.players[pk.owner];
      const sp = stickPt(p);
      pk.x = sp.x;
      pk.z = sp.z;
      pk.vx = p.vx;
      pk.vz = p.vz;
      boards(pk, 1.5, 0);
      if (p.dekeT <= 0) {
        for (const o of s.players) {
          if (o.team === p.team || o.stun > 0 || (o.ai && o.ai.fooled > 0)) {
            continue;
          }
          const os = stickPt(o);
          if (
            hyp(os.x - pk.x, os.z - pk.z) < K.REACH + 1 &&
            Math.random() < K.STEAL * (o.bot ? K.BOT_STEAL : 1) * dt
          ) {
            pk.owner = o.i;
            p.windup = -1;
            touch(s, o.i);
            ev(s, { t: 'steal', p: o.i });
            break;
          }
        }
      }
      return;
    }
    if (pk.frozen > 0) {
      pk.frozen -= dt;
      return;
    }
    const px = pk.x;
    const pz = pk.z;
    pk.x += pk.vx * dt;
    pk.z += pk.vz * dt;
    const flying = pk.air > 0;
    if (flying) {
      pk.air -= dt;
      if (pk.air <= 0) {
        pk.air = 0;
        damp(pk, 1.2, 0.1);
      }
    } // the saucer lands
    else {
      damp(pk, hyp(pk.vx, pk.vz) > 120 && pk.shotT < 1 ? K.PUCK_FRIC * 0.4 : K.PUCK_FRIC, dt);
    }
    for (let gi = 0; gi < 2; gi++) {
      const g = GOALS[gi];
      const crossed = gi === 0 ? pz >= g.z && pk.z < g.z : pz <= g.z && pk.z > g.z;
      if (crossed) {
        const xAt = px + (pk.x - px) * ((g.z - pz) / (pk.z - pz));
        if (xAt > POST_L + 0.8 && xAt < POST_R - 0.8) {
          // A puck he never got a look at (jammed in from the side of the crease): a last scramble
          // along the goal line, if he is anywhere near it
          const gk = s.goalies[gi];
          if (
            !pk.checked[gi] &&
            !(gk.hold > 0) &&
            Math.abs(xAt - (gk.fakeT > 0 ? gk.fakeX : gk.x)) < 15
          ) {
            pk.checked[gi] = true;
            pk.x = xAt;
            pk.z = g.z + g.dir * 0.5;
            if (goalieSave(s, gk, g, hyp(pk.vx, pk.vz), 0.12)) {
              gk.pose = 3;
              gk.poseT = 0.5;
              return;
            }
          }
          goal(s, gi);
          return;
        }
      }
    }
    const vin = hyp(pk.vx, pk.vz);
    const onBoards = boards(pk, 1.5, K.PUCK_BOUNCE);
    if (onBoards) {
      pk.shotH = 0;
    }
    if (onBoards && vin > 110) {
      ev(s, { t: 'boards', x: pk.x, z: pk.z });
    }
    const bvx = pk.vx;
    const bvz = pk.vz;
    nets(pk, 1.5, K.PUCK_BOUNCE, true);
    if ((bvx !== pk.vx || bvz !== pk.vz) && vin > 80) {
      const nearPost =
        GOALS.some((g) => Math.abs(pk.z - g.z) < 4) &&
        (Math.abs(pk.x - POST_L) < 3 || Math.abs(pk.x - POST_R) < 3);
      ev(s, { t: nearPost ? 'post' : 'boards', x: pk.x, z: pk.z });
    }

    const spd = hyp(pk.vx, pk.vz);
    if (pk.air > 0.08) {
      return;
    } // a saucer in the air is out of reach
    let best = -1;
    let bd = 1e9;
    for (const p of s.players) {
      if (p.stun > 0) {
        continue;
      }
      if (p.i === pk.shooter && pk.shotT < pk.block) {
        continue;
      }
      if (
        p.bot &&
        pk.slipBots &&
        pk.shotT < 0.8 &&
        hyp(pk.vx, pk.vz) > 110 &&
        !(pk.shooter >= 0 && s.players[pk.shooter].team === p.team)
      ) {
        continue;
      }
      // A teammate screening the goalie lets the shot through unless his stick is down for a tip
      if (
        !p.deflect &&
        (pk.kind === 'wrist' || pk.kind === 'slap') &&
        pk.shotT < 0.8 &&
        spd > 110 &&
        pk.shooter >= 0 &&
        s.players[pk.shooter].team === p.team
      ) {
        continue;
      }
      const st = stickPt(p);
      let d = segDist(st.x, st.z, px, pz, pk.x, pk.z);
      // A slow loose puck sticks to the blade from a little further away. A teammate's pass that
      // comes anywhere near (stick or body) is caught, and he gets it ahead of an opponent.
      const friendly =
        pk.isPass && pk.shooter >= 0 && s.players[pk.shooter].team === p.team && pk.shooter !== p.i;
      const r = friendly
        ? K.FEED_R
        : p.deflect
          ? K.DEFLECT_R
          : spd < K.PICK_V && !pk.isPass
            ? K.PICK_R
            : K.REACH; // a pass is cut off only from the old distance
      // skating over a slow loose puck (or into a pass) also picks it up
      if (spd < 120 || friendly) {
        d = Math.min(d, segDist(p.x, p.z, px, pz, pk.x, pk.z) - 1);
      }
      if (friendly) {
        d -= 6;
      }
      if (d < r && d < bd) {
        bd = d;
        best = p.i;
      }
    }
    if (best >= 0) {
      const p = s.players[best];
      const shooter = pk.shooter >= 0 ? s.players[pk.shooter] : null;
      const friendlyPass =
        pk.isPass && shooter && shooter.team === p.team && shooter.i !== p.i && spd < K.PASS_V + 60;
      // A pass is caught, not tipped: only a human holding the stick down on purpose redirects it
      if (p.deflect && spd > K.DEFLECT_MIN && pk.shooter !== best && !friendlyPass) {
        const g = GOALS[p.team];
        const tx = MID + (Math.random() * 2 - 1) * 7 - pk.x;
        const tz = g.z - pk.z;
        const tl = hyp(tx, tz) || 1;
        const ns = spd * 0.85;
        pk.vx = (tx / tl) * ns;
        pk.vz = (tz / tl) * ns;
        pk.deflected = true;
        pk.shooter = best;
        pk.shotT = 0;
        pk.block = 0.25;
        pk.isPass = false;
        pk.checked = [false, false];
        touch(s, best);
        pk.shotH = Math.random() * 0.8;
        pk.hz0 = pk.z;
        pk.hdist = 30;
        ev(s, { t: 'deflect', p: best });
      } else if (spd < K.PICK_V || friendlyPass) {
        const saucerCatch =
          pk.kind === 'saucer' && shooter && shooter.team === p.team && shooter.i !== p.i;
        const mateFeed =
          (pk.kind === 'pass' || pk.kind === 'saucer') &&
          shooter &&
          shooter.team === p.team &&
          shooter.i !== p.i &&
          pk.shotT < 2;
        pk.owner = best;
        pk.isPass = false;
        touch(s, best);
        if (saucerCatch) {
          pk.saucerAssist = true;
        }
        if (mateFeed) {
          p.recvT = s.t;
          p.recvLat = Math.abs(stickPt(p).x - pk.x0); // how far across the ice the pass moved it
          // A human holding the left button as the pass arrives loads a one-timer slapshot
          if (!p.bot && p.holdT >= 0) {
            p.windup = p.holdT < 0.6 ? p.holdT : -1;
            p.holdT = -1;
          }
        } else {
          p.recvT = -9;
        }
      } else {
        pk.vx = pk.vx * 0.35 + (Math.random() - 0.5) * 80;
        pk.vz = pk.vz * 0.35 + (Math.random() - 0.5) * 80;
        pk.shooter = best;
        pk.shotT = 0;
        pk.block = 0.15;
        pk.isPass = false;
        touch(s, best);
      }
    }
  }

  // Players between the shot's origin and the goalie, close to him, block his view of the puck.
  function screens(s, g, G) {
    const pk = s.puck;
    const sx = pk.hx0 ?? pk.x;
    const sz = pk.hz0 ?? pk.z;
    const lx = g.x - sx;
    const lz = g.z - sz;
    const L2 = lx * lx + lz * lz || 1;
    let n = 0;
    for (const p of s.players) {
      if (p.i === pk.shooter || p.stun > 0 || Math.abs(p.z - G.z) > 38) {
        continue;
      }
      const t = ((p.x - sx) * lx + (p.z - sz) * lz) / L2;
      if (t < 0.35 || t > 0.97) {
        continue;
      }
      if (hyp(sx + lx * t - p.x, sz + lz * t - p.z) < 8) {
        n += p.team === g.team ? 0.5 : 1;
      } // his own defenders get in the way less
    }
    return Math.min(2, n);
  }
  // How likely the goalie stops a shot that reaches him. A clean shot he sees is nearly always
  // saved; a dangle, a tip-in, a one-timer and a screen each take a big bite out of that.
  function saveChance(s, g, G, spd) {
    const pk = s.puck;
    const why = [];
    const far = Math.max(0, Math.abs((pk.hz0 ?? pk.z) - G.z) - 40);
    let ch = K.SAVE_CLEAN + Math.min(0.035, (far / 40) * 0.035); // from far out he has all the time
    ch -= 0.05 * Math.max(0, Math.min(1, (spd - 160) / 120)); // a hard shot
    const corner = Math.min(1, Math.max(0, Math.abs(pk.x - MID) - 3) / 5);
    ch -= 0.04 * corner * Math.max(0, 1 - far / 50); // close to the post, from close in
    if ((pk.shotH || 0) > 0.5 && g.pose === 3) {
      ch -= 0.03;
    } // top shelf over the butterfly
    if (Math.abs(pk.x - g.x) < 2.5) {
      ch += 0.03;
    } // right at him
    let left = 1;
    if (g.fakeT > 0 || g.wasFaked > 0) {
      left *= 1 - K.DANGLE;
      why.push('dangle');
    }
    if (pk.deflected && pk.shotT < 0.35) {
      left *= 1 - K.TIP;
      why.push('tip');
    }
    if (pk.oneT > 0) {
      left *= 1 - K.ONE_T * pk.oneT;
      why.push('onetimer');
    }
    const sc = screens(s, g, G);
    if (sc) {
      left *= Math.pow(1 - K.SCREEN, sc);
      why.push('screen');
    }
    return { ch: Math.max(0.1, Math.min(0.985, ch * left)), why };
  }

  // The save roll; on a save the goalie catches the puck or kicks it out. extra: harder for him (a scramble).
  function goalieSave(s, g, G, spd, extra) {
    const pk = s.puck;
    const r = saveChance(s, g, G, spd);
    pk.why = r.why;
    if (Math.random() >= r.ch - extra) {
      return false;
    }
    const how = g.pose || 3;
    const shooter = pk.shooter;
    pk.shooter = -1;
    pk.isPass = false;
    pk.deflected = false;
    pk.shotH = 0;
    if (how === 1 && spd < 330 && !extra) {
      g.hold = 0.6;
      g.pose = 1;
      g.poseT = 0.7; // glove catch
    } else {
      pk.vz = G.dir * (Math.abs(pk.vz) * 0.3 + 20);
      pk.vx =
        pk.vx * 0.3 +
        (how === 2 ? 1 : how === 1 ? -1 : Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 40);
    }
    ev(s, { t: 'save', goal: g.goal, how, shooter, spd: Math.round(spd) });
    return true;
  }

  // Goalie: tracks the puck and reacts to shots with the glove (left), blocker (right) or butterfly.
  // pose: 0 = stance, 1 = glove, 2 = blocker, 3 = butterfly
  function updateGoalies(s, dt) {
    const pk = s.puck;
    for (const g of s.goalies) {
      const G = GOALS[g.goal];
      g.poseT = Math.max(0, (g.poseT || 0) - dt);
      if (g.poseT <= 0) {
        g.pose = 0;
      }
      // Puck caught in the glove: hold it briefly, then toss it aside
      if (g.hold > 0) {
        g.hold -= dt;
        pk.x = g.x - 8;
        pk.z = g.z;
        pk.vx = pk.vz = 0;
        pk.owner = -1;
        pk.frozen = 0.05;
        if (g.hold <= 0) {
          pk.vx = -110;
          pk.vz = G.dir * 60;
          pk.frozen = 0;
          pk.checked[g.goal] = true;
        }
        continue;
      }
      let tx = MID + Math.max(-9, Math.min(9, (pk.x - MID) * 0.25));
      let speedK = 1;
      g.fakeT = Math.max(0, (g.fakeT || 0) - dt);
      g.fakeCd = Math.max(0, (g.fakeCd || 0) - dt);
      if (g.fakeT > 0) {
        tx = g.fakeX;
        speedK = 1.6;
        g.wasFaked = 0.55;
      } else {
        g.wasFaked = Math.max(0, (g.wasFaked || 0) - dt);
      }
      const toward = G.dir === 1 ? pk.vz < 0 : pk.vz > 0;
      const spd = hyp(pk.vx, pk.vz);
      // Read the shot: where will the puck cross the goalie's line
      if (
        s.phase === 'play' &&
        pk.owner < 0 &&
        toward &&
        spd > 75 &&
        Math.abs(pk.z - g.z) < 60 &&
        !pk.frozen
      ) {
        const tHit = (g.z - pk.z) / pk.vz;
        const xHit = pk.x + pk.vx * tHit;
        if (tHit > 0 && Math.abs(xHit - MID) < 17) {
          tx = Math.max(MID - 10, Math.min(MID + 10, xHit));
          speedK = 1.4;
          if (g.fakeT > 0) {
            tx = g.fakeX;
          } // still sliding the wrong way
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
      const mx = tx - g.x;
      const mz = tz - g.z;
      const md = hyp(mx, mz);
      const step = K.GOALIE_V * speedK * dt;
      if (md > step) {
        g.x += (mx / md) * step;
        g.z += (mz / md) * step;
      } else {
        g.x = tx;
        g.z = tz;
      }
      if (s.phase !== 'play' || pk.owner >= 0) {
        continue;
      }

      // Save area: body plus the extended glove or blocker
      const d = hyp(pk.x - g.x, pk.z - g.z);
      let reachD = d;
      if (g.pose === 1) {
        reachD = Math.min(d, hyp(pk.x - (g.x - 8), pk.z - g.z) + 2);
      }
      if (g.pose === 2) {
        reachD = Math.min(d, hyp(pk.x - (g.x + 8), pk.z - g.z) + 2);
      }
      if (g.pose === 3) {
        reachD = Math.min(d, Math.abs(pk.z - g.z) < 3 && Math.abs(pk.x - g.x) < 9 ? 0 : d);
      }
      if (toward && reachD < 8 && !pk.checked[g.goal]) {
        pk.checked[g.goal] = true;
        goalieSave(s, g, G, spd, 0);
      }
      if (d < 7 && spd < 50 && !g.hold) {
        pk.vx = (pk.x < MID ? -1 : 1) * 125;
        pk.vz = G.dir * 70;
        pk.checked[g.goal] = true;
        pk.shooter = -1;
      }
      if (d > 20) {
        pk.checked[g.goal] = false;
      }
    }
  }

  function step(s, inputs, dt) {
    s.t += dt;
    if (s.phase === 'faceoff') {
      s.phaseT -= dt;
      for (const p of s.players) {
        const inp = inputs[p.i] || EMPTY;
        p.prev = { shoot: !!inp.shoot, pass: !!inp.pass, deke: !!inp.deke };
      }
      updateGoalies(s, dt);
      if (s.phaseT <= 0) {
        s.phase = 'play';
      }
      return;
    }
    if (s.phase === 'goal' || s.phase === 'over') {
      s.phaseT -= dt;
      movePlayers(s, inputs, dt, false);
      updateGoalies(s, dt);
      if (s.phaseT <= 0) {
        // First to WIN_GOALS wins: after the goal (and its replay) the game is over
        const winner = s.score.findIndex((x) => x >= K.WIN_GOALS);
        if (s.phase === 'goal' && winner >= 0) {
          s.phase = 'over';
          s.phaseT = s.overTime || 9;
          s.winner = winner; // overTime: an online room's break between games
          ev(s, { t: 'over', score: s.score.slice(), winner });
          return;
        }
        if (s.phase === 'over') {
          s.score = [0, 0];
          s.clock = 0;
          s.winner = -1;
        }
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
  // reaction time. While winding up a shot, holding a pass or finishing a deke they act every
  // frame, and a bot that has just got the puck reacts at once (that is what makes a one-timer).
  function botInput(s, i) {
    const ai = s.players[i].ai;
    const me = s.players[i];
    if (ai.immune > 0) {
      ai.immune -= 1 / 60;
    }
    const mine = s.puck.owner === i;
    if (mine && !ai.had) {
      ai.cool = 0;
    }
    ai.had = mine;
    // A human teammate called for the puck: always give it, at once. Saucer it if someone is in the lane.
    const mate = teammate(s, me);
    if (
      s.phase === 'play' &&
      mine &&
      me.stun <= 0 &&
      !mate.bot &&
      mate.callPassT > 0 &&
      mate.stun <= 0 &&
      !(ai.passHold > 0)
    ) {
      me.windup = -1;
      ai.wind = -1;
      ai.cool = 0;
      ai.dekeShot = 0;
      mate.callPassT = 0;
      ai.passHold = laneOpen(s, me, mate.x, mate.z) ? 0.05 : K.SAUCER_HOLD + 0.08;
    }
    if (ai.fooled > 0) {
      ai.fooled -= 1 / 60;
      const dx = ai.fakeX - me.x;
      const dz = ai.fakeZ - me.z;
      const d = hyp(dx, dz) || 1;
      return { mx: dx / d, mz: dz / d, deflect: false, shoot: false, pass: false, deke: false };
    }
    let inp;
    if (ai.cool > 0 && !(ai.wind >= 0) && !(ai.passHold > 0) && !(ai.dekeShot > 0) && ai.last) {
      ai.cool -= 1 / 60;
      const l = ai.last;
      inp = { mx: l.mx, mz: l.mz, deflect: l.deflect, shoot: false, pass: false, deke: false };
    } else {
      inp = botDecide(s, i);
      ai.cool = K.BOT_THINK * (0.6 + Math.random() * 0.8);
      ai.last = inp;
    }
    // Stickhandling: the blade works the puck side to side in front of him (only for show and to
    // keep it away from sticks; a deke is a decision of its own)
    if (mine && ai.handle > 0 && !(ai.wind >= 0) && !(me.spinT > 0)) {
      ai.handle -= 1 / 60;
      ai.hp = (ai.hp || 0) + 1 / 60;
      const l = Math.sin(ai.hp * 12) * 5;
      const bx = ai.hfx;
      const bz = ai.hfz;
      inp.ax = bx * 7 - bz * l;
      inp.az = bz * 7 + bx * l;
    } else if (!mine) {
      ai.handle = 0;
    }
    return inp;
  }
  // Is the line from the bot's puck to (tx, tz) free of opposing skaters?
  function laneOpen(s, p, tx, tz) {
    const sx = s.puck.x;
    const sz = s.puck.z;
    const lx = tx - sx;
    const lz = tz - sz;
    const L2 = lx * lx + lz * lz || 1;
    for (const o of s.players) {
      if (o.team === p.team || o.stun > 0) {
        continue;
      }
      const t = ((o.x - sx) * lx + (o.z - sz) * lz) / L2;
      if (t <= 0 || t >= 1) {
        continue;
      }
      if (hyp(sx + lx * t - o.x, sz + lz * t - o.z) < 8) {
        return false;
      }
    }
    return true;
  }
  // Set plays for two bots in the attacking zone. a = the bot that carried the puck in, b = its partner.
  //   cross:   a drives down one wing, b sneaks into the far slot; a cross-ice pass and b one-times it
  //   point:   a feeds b at the blue line and goes to the net; b shoots for the tip or through the screen
  //   givego:  a gives it to b on the half wall and cuts to the back door; b gives it right back
  //   behind:  a takes it below the goal line, b waits in the slot for the pass-out one-timer
  //   dangle:  a drives the net and dekes the goalie; b crashes the far post for the rebound
  const PLAYS = ['cross', 'point', 'givego', 'behind', 'dangle'];
  function teamPlay(s, p) {
    s.plays = s.plays || [null, null];
    const pk = s.puck;
    const last = pk.touches[0];
    let tp = s.plays[p.team];
    if (tp && (last === undefined || s.players[last].team !== p.team || s.t - tp.t > 9)) {
      tp = s.plays[p.team] = null;
    }
    if (!tp && pk.owner >= 0 && s.players[pk.owner].team === p.team) {
      const c = s.players[pk.owner];
      const mate = teammate(s, c);
      tp = s.plays[p.team] = {
        k: mate.bot && c.bot ? PLAYS[(Math.random() * PLAYS.length) | 0] : 'human',
        a: c.i,
        b: mate.i,
        t: s.t,
        passes: 0,
        side: c.x < MID ? -1 : 1,
      };
    }
    return tp;
  }
  // Where the attacking zone's spots are, for team p: depth = distance out from the goal line
  const spot = (G, side, wide, depth) => ({ x: MID + side * wide, z: G.z + G.dir * depth });

  function botDecide(s, i) {
    const p = s.players[i];
    const pk = s.puck;
    const inp = { mx: 0, mz: 0, shoot: false, pass: false, deke: false, deflect: false };
    if (p.stun > 0) {
      return inp;
    }
    if (s.phase === 'goal' || s.phase === 'over') {
      // Celebrations: the team that scored (or won) mobs together, the others coast away slowly
      const cel = s.phase === 'goal' ? s.lastGoal : s.winner;
      if (cel === p.team) {
        const mate = teammate(s, p);
        const hub = s.phase === 'over' ? { x: MID, z: L / 2 } : mate;
        const dx = hub.x + (p.i % 2 ? 7 : -7) - p.x;
        const dz = hub.z + 3 - p.z;
        const d = hyp(dx, dz);
        if (d > 4) {
          const f = Math.min(1, d / 20);
          inp.mx = (dx / d) * f;
          inp.mz = (dz / d) * f;
        }
      } else {
        const dz = p.team === 0 ? 1 : -1;
        const tx = p.x < MID ? 18 : W - 18;
        inp.mx = Math.sign(tx - p.x) * 0.25;
        inp.mz = dz * 0.15;
      }
      return inp;
    }
    if (s.phase !== 'play') {
      return inp;
    }
    const ai = p.ai;
    const G = GOALS[p.team];
    const D = GOALS[1 - p.team];
    const mate = teammate(s, p);
    const go = (tx, tz, arrive) => {
      const dx = tx - p.x;
      const dz = tz - p.z;
      const d = hyp(dx, dz);
      if (d > 2) {
        const f = Math.min(1, d / (arrive || 8));
        inp.mx = (dx / d) * f;
        inp.mz = (dz / d) * f;
      }
    };
    // Skate to a spot and stop there: steer the velocity, braking on the way in, instead of gliding past
    const settle = (tx, tz) => {
      const dx = tx - p.x;
      const dz = tz - p.z;
      const d = hyp(dx, dz);
      if (d < 2.5 && hyp(p.vx, p.vz) < 12) {
        return;
      }
      const v = Math.min(K.MAXV, d * 2.2);
      const wx = d > 0 ? (dx / d) * v - p.vx : -p.vx;
      const wz = d > 0 ? (dz / d) * v - p.vz : -p.vz;
      const wl = hyp(wx, wz);
      if (wl > 1) {
        const f = Math.min(1, wl / 20);
        inp.mx = (wx / wl) * f;
        inp.mz = (wz / wl) * f;
      }
    };
    const goTo = (o) => settle(o.x, o.z);
    const near = (o, r) => hyp(p.x - o.x, p.z - o.z) < r;
    const tp = teamPlay(s, p);
    const depthOf = (q) => (q.z - G.z) * G.dir; // how far out from the attacked goal line (negative: behind it)
    const inZone = (q) => depthOf(q) < 82; // inside the attacking blue line
    const mateNet =
      mate.stun <= 0 && depthOf(mate) > 4 && depthOf(mate) < 30 && Math.abs(mate.x - MID) < 16;

    if (pk.owner === i) {
      if (ai.passHold > 0) {
        ai.passHold -= 1 / 60;
        inp.pass = ai.passHold > 0;
        return inp;
      }
      if (ai.wind >= 0) {
        ai.wind -= 1 / 60;
        if (mate.callShot || mate.deflect) {
          const ms = stickPt(mate);
          go(ms.x, ms.z, 1);
        } else {
          go(MID, G.z, 1);
        }
        inp.shoot = ai.wind > 0;
        if (!inp.shoot) {
          ai.wind = -1;
        }
        return inp;
      }
      if (ai.dekeShot > 0) {
        // the goalie bit: shoot as he slides the wrong way
        ai.dekeShot -= 1 / 60;
        go(MID, G.z, 1);
        if (ai.dekeShot <= 0) {
          ai.wind = 0.02;
          inp.shoot = true;
        }
        return inp;
      }
      const passTo = (saucer) => {
        ai.passHold = saucer ? K.SAUCER_HOLD + 0.08 : 0.05;
        inp.pass = true;
        if (tp) {
          tp.passes++;
        }
        return inp;
      };
      const shootNow = (slap) => {
        ai.wind = slap ? 0.5 + Math.random() * 0.3 : 0.02;
        inp.shoot = true;
        go(MID, G.z, 1);
        return inp;
      };
      const dGoal = Math.abs(p.z - G.z);
      const ax = Math.abs(p.x - MID);
      const front = depthOf(p);
      let blocker = null;
      for (const o of s.players) {
        if (o.team === p.team || o.stun > 0) {
          continue;
        }
        const dx = o.x - p.x;
        const dz = o.z - p.z;
        const d = hyp(dx, dz);
        if (d < 22 && (dx * p.fx + dz * p.fz) / d > 0.5) {
          blocker = o;
        }
      }
      if (ai.ownSince < 0) {
        ai.ownSince = s.t;
      }
      const held = s.t - ai.ownSince;
      const angleOk = front > 6 && ax < 12 + front * 0.75;
      const open = laneOpen(s, p, MID, G.z);
      const mateLane = mate.stun <= 0 && laneOpen(s, p, mate.x, mate.z);
      // Answer a human teammate's call for a shot (he has his stick down for the tip)
      if (
        !mate.bot &&
        mate.callShot &&
        mate.stun <= 0 &&
        depthOf(mate) < front - 10 &&
        front < 120 &&
        Math.random() < 0.35
      ) {
        return shootNow(front > 55 && Math.random() < 0.6);
      }
      // One-timer: the pass just arrived and there is a look at the net
      if (s.t - p.recvT < 0.25 && angleOk && front < 110 && Math.random() < 0.9) {
        return shootNow(front > 60 && Math.random() < 0.5);
      }
      // Point shot for a teammate in front of the net: aimed at his stick, or through his screen
      if (front > 55 && front < 95 && inZone(p) && mateNet && angleOk) {
        if (Math.random() < (mate.deflect ? 0.6 : 0.35)) {
          return shootNow(Math.random() < 0.6);
        }
      }
      // A clear look from in close
      if (angleOk && front < 34 && open && Math.random() < 0.25) {
        return shootNow(false);
      }

      const k = tp ? tp.k : '';
      const side = tp ? tp.side : p.x < MID ? -1 : 1;
      const pressed = blocker && hyp(blocker.x - p.x, blocker.z - p.z) < 14;
      // Tricks against a defender in front: a spin-o-rama, a toe drag (deke and cut away) or some
      // stickhandling while looking for the gap
      if (
        blocker &&
        hyp(blocker.x - p.x, blocker.z - p.z) < 20 &&
        p.dekeCd <= 0 &&
        s.t > (ai.trickAt || 0) &&
        !(pressed && mateLane && Math.random() < 0.4)
      ) {
        ai.trickAt = s.t + 1.2 + Math.random() * 1.5;
        const px = -p.fz;
        const pz = p.fx;
        const away = (blocker.x - p.x) * px + (blocker.z - p.z) * pz > 0 ? -1 : 1;
        const r = Math.random();
        go(p.x + px * away * 20 + p.fx * 10, p.z + pz * away * 20 + p.fz * 10, 1);
        if (r < 0.2) {
          inp.spin = away;
          return inp;
        }
        if (r < 0.5) {
          inp.deke = true;
          return inp;
        }
        if (!(ai.handle > 0)) {
          ai.handle = 0.6 + Math.random() * 0.5;
          ai.hfx = p.fx;
          ai.hfz = p.fz;
        }
      } else if (!blocker && front < 60 && front > 20 && !(ai.handle > 0) && Math.random() < 0.15) {
        ai.handle = 0.5;
        ai.hfx = p.fx;
        ai.hfz = p.fz;
      }
      if (inZone(p) && tp && tp.a === i && tp.passes === 0) {
        // The carrier's half of the set play. Pressed hard, any open pass to the partner will do.
        if (pressed && k !== 'dangle' && mate.stun <= 0) {
          if (mateLane) {
            return passTo(false);
          }
          if (depthOf(mate) < front + 30 && Math.random() < 0.4) {
            return passTo(true);
          }
        }
        if (k === 'cross') {
          const far = spot(G, -side, 16, 40);
          if (front < 75 && hyp(mate.x - far.x, mate.z - far.z) < 18 && mateLane) {
            return passTo(false);
          }
          goTo(spot(G, side, 26, 50), 4);
        } else if (k === 'point') {
          if (depthOf(mate) > 60 && mateLane && front < 70) {
            return passTo(!mateLane);
          }
          goTo(spot(G, side, 34, 50), 4);
        } else if (k === 'givego') {
          if (depthOf(mate) > 30 && depthOf(mate) < 70 && mateLane && front < 75) {
            return passTo(false);
          }
          goTo(spot(G, side, 22, 58), 4);
        } else if (k === 'behind') {
          const corner = spot(G, side, 28, 2);
          if (
            near(corner, 18) &&
            depthOf(mate) > 22 &&
            depthOf(mate) < 50 &&
            Math.abs(mate.x - MID) < 16 &&
            mateLane
          ) {
            return passTo(false);
          }
          goTo(corner, 4);
        } else if (k === 'dangle') {
          if (front < 36 && front > 8 && ax < 18 && p.dekeCd <= 0) {
            inp.deke = true;
            ai.dekeShot = 0.14 + Math.random() * 0.08;
            go(MID, G.z, 1);
            return inp;
          }
          go(MID + side * 6, G.z + G.dir * 20, 2);
        }
        if (k !== 'human' && k) {
          if (blocker && p.dekeCd <= 0 && Math.random() < 0.1) {
            inp.deke = true;
          }
          return inp;
        }
      }
      if (inZone(p) && tp && tp.k !== 'human' && tp.passes > 0) {
        // Second half: give-and-go return pass, or just get it to the net
        if (
          k === 'givego' &&
          tp.a !== i &&
          depthOf(mate) < 30 &&
          Math.abs(mate.x - MID) < 22 &&
          mateLane
        ) {
          return passTo(false);
        }
        if (k === 'point' && tp.b === i && !mateNet) {
          goTo(spot(G, -side, 24, 72), 4);
          if (held > 1.6) {
            return shootNow(true);
          }
          return inp;
        }
      }
      // With a human teammate: wait at the point for him to get to the net, then shoot for his stick
      if (tp && tp.k === 'human' && inZone(p) && front > 55 && !mateNet && held < 2.5) {
        goTo(spot(G, p.x < MID ? -1 : 1, 28, 72), 4);
        return inp;
      }
      // In close with the goalie set: try to deke him
      if (front < 34 && front > 8 && ax < 18 && p.dekeCd <= 0 && Math.random() < 0.3) {
        inp.deke = true;
        ai.dekeShot = 0.14 + Math.random() * 0.08;
        return inp;
      }
      if (angleOk && front < 110 && (held > 3.5 || (open && Math.random() < 0.08))) {
        return shootNow(front > 60 && Math.random() < 0.4);
      }
      if (blocker) {
        if (p.dekeCd <= 0 && Math.random() < 0.15) {
          inp.deke = true;
        } else if (depthOf(mate) < front - 15 && Math.random() < 0.1) {
          return passTo(true);
        } // saucer over the blocker
        else if (mateLane && Math.random() < 0.06) {
          return passTo(false);
        }
      } else if (depthOf(mate) < front - 20 && mateLane && front > 100 && Math.random() < 0.03) {
        return passTo(false);
      } // stretch pass up the ice
      let tx = MID + (p.x < MID ? -11 : 11);
      let tz = G.z + G.dir * 36;
      if (blocker) {
        tx += blocker.x < p.x ? 24 : -24;
      }
      go(tx, tz, 4);
      return inp;
    }

    ai.ownSince = -1;
    ai.dekeShot = 0;
    const carrier = pk.owner >= 0 ? s.players[pk.owner] : null;
    const toPuck = hyp(p.x - pk.x, p.z - pk.z);
    inp.dash = !carrier && toPuck > 18 && toPuck < 40 && Math.random() < 0.1; // dash to a loose puck
    if (
      !carrier &&
      pk.shooter === mate.i &&
      pk.shotT < 1.0 &&
      pk.kind !== 'pass' &&
      pk.kind !== 'saucer' &&
      depthOf(p) < 35
    ) {
      inp.deflect = true; // teammate shot: stay set for the tip-in
      return inp;
    }
    // A pass on its way to me: skate to meet it
    if (
      !carrier &&
      (pk.kind === 'pass' || pk.kind === 'saucer') &&
      pk.shooter === mate.i &&
      pk.shotT < 1.5
    ) {
      const t = Math.min(0.6, hyp(p.x - pk.x, p.z - pk.z) / 140);
      go(pk.x + pk.vx * t, pk.z + pk.vz * t, 3);
      return inp;
    }
    if (carrier && carrier.team === p.team) {
      const k = tp ? tp.k : '';
      const side = tp ? tp.side : carrier.x < MID ? -1 : 1;
      const net = () => {
        const f = spot(G, p.i % 2 ? 1 : -1, 4, 13);
        goTo(f, 5);
        inp.deflect = near(f, 14);
      };
      if (!inZone(carrier) && depthOf(carrier) > 82) {
        // Breaking out: get open on the far lane, ahead of the carrier
        go(carrier.x < MID ? MID + 34 : MID - 34, carrier.z - G.dir * 35, 8);
      } else if (k === 'human') {
        // Human carrier: the point is mine, so he can go to the net for the tip. When he takes it
        // below the goal line, come into the slot for the pass-out.
        if (depthOf(carrier) < 22) {
          goTo(spot(G, carrier.x < MID ? 1 : -1, 8, 40), 5);
        } else {
          goTo(spot(G, carrier.x < MID ? 1 : -1, 26, 74), 5);
        }
      } else if (k === 'cross' && tp.passes === 0) {
        goTo(spot(G, -side, 16, 40), 4);
      } else if (k === 'point') {
        if (tp.passes === 0) {
          goTo(spot(G, -side, 24, 74), 5);
        } else {
          net();
        }
      } else if (k === 'givego') {
        if (tp.passes === 0) {
          goTo(spot(G, side, 30, 50), 5);
        } else if (tp.a === i) {
          const bd = spot(G, -side, 8, 14);
          goTo(bd, 3);
        } else {
          net();
        }
      } else if (k === 'behind') {
        goTo(spot(G, -side * 0.3, 6, 36), 4);
      } else if (k === 'dangle') {
        const fp = spot(G, -side, 10, 16);
        goTo(fp, 4);
      } else {
        net();
      }
      return inp;
    }
    if (carrier) {
      // Defence: the nearer bot goes after the carrier (always when the teammate is a human, who
      // might be anywhere), the other covers the slot. Close in: poke at the puck or take the body.
      const meD = hyp(p.x - carrier.x, p.z - carrier.z);
      const mateD = hyp(mate.x - carrier.x, mate.z - carrier.z);
      const deepInOurs = (carrier.z - D.z) * D.dir < 90;
      if (meD <= mateD || mate.stun > 0 || (!mate.bot && meD < 80) || (deepInOurs && meD < 45)) {
        // Each time in, decide: take the body (skate straight through him) or stay with him, matching
        // his speed, and go for the puck with the stick
        if (meD > 40) {
          ai.hitIt = Math.random() < 0.2;
        }
        const lead = Math.min(0.4, meD / 120);
        const gx = carrier.x + carrier.vx * lead + (MID - carrier.x) * 0.1;
        const gz = carrier.z + carrier.vz * lead + D.dir * Math.min(6, meD * 0.2);
        if (ai.hitIt || meD > 30) {
          go(gx, gz, ai.hitIt ? 0.5 : 2);
        } else {
          // Contain: his velocity plus a slow closing speed towards his stick side
          const cs0 = stickPt(carrier);
          const dx = cs0.x - p.x;
          const dz = cs0.z - p.z;
          const dl = hyp(dx, dz) || 1;
          const wx = carrier.vx + (dx / dl) * 22 - p.vx;
          const wz = carrier.vz + (dz / dl) * 22 - p.vz;
          const wl = hyp(wx, wz);
          if (wl > 1) {
            const f = Math.min(1, wl / 15);
            inp.mx = (wx / wl) * f;
            inp.mz = (wz / wl) * f;
          }
        }
        // Going for the hit: dash into him from close range
        inp.dash = ai.hitIt && meD < 22 && meD > 8;
        const cs = stickPt(carrier);
        const ms = stickPt(p);
        if (hyp(cs.x - ms.x, cs.z - ms.z) < 11 && p.swingCd <= 0 && Math.random() < 0.45) {
          inp.poke = true;
        }
      } else {
        const hx = MID + (carrier.x - MID) * 0.4;
        const hz = D.z + D.dir * 35;
        go(hx, hz, 8);
        inp.deflect = near({ x: hx, z: hz }, 12); // stick in the passing lane
      }
    } else {
      const meD = hyp(p.x - pk.x, p.z - pk.z);
      const mateD = hyp(mate.x - pk.x, mate.z - pk.z);
      if (meD <= mateD || mate.stun > 0 || (!mate.bot && meD < 60)) {
        go(pk.x + pk.vx * 0.2, pk.z + pk.vz * 0.2, 1);
      } else {
        go(MID + (pk.x < MID ? 26 : -26), (pk.z + D.z) / 2, 8);
      }
    }
    return inp;
  }

  // ---------- State sent over the network ----------
  const r1 = (v) => Math.round(v * 10) / 10;
  const r2 = (v) => Math.round(v * 100) / 100;
  function snapshot(s) {
    const pk = s.puck;
    return {
      c: r1(s.clock),
      ph: s.phase,
      sc: s.score.slice(),
      ft: s.phase === 'faceoff' ? r1(s.phaseT) : 0, // ft: faceoff time left, for the 3-2-1
      ot: s.phase === 'over' ? r1(s.phaseT) : 0, // ot: time left until the next online game
      cel: s.phase === 'goal' ? (s.lastGoal ?? -1) : s.phase === 'over' ? (s.winner ?? -1) : -1, // team that is celebrating
      pk: [
        r1(pk.x),
        r1(pk.z),
        pk.owner,
        pk.air > 0
          ? r1(Math.sin(Math.PI * (1 - pk.air / pk.airT)) * 7)
          : pk.owner < 0 && pk.shotH > 0
            ? r1(pk.shotH * 13 * Math.min(1, Math.abs(pk.z - pk.hz0) / pk.hdist))
            : 0,
      ],
      p: s.players.map((p) => [
        r1(p.x),
        r1(p.z),
        r2(p.fx),
        r2(p.fz),
        p.stun > 0 ? 1 : 0,
        p.side,
        p.windup >= 0 ? r2(p.windup) : -1,
        p.deflect ? 1 : 0,
        r1(hyp(p.vx, p.vz)),
        p.checkT > 0 ? 1 : 0,
        p.dekeT > 0 ? 1 : 0,
        r1(p.sox),
        r1(p.soz),
        p.callShot ? 2 : p.callPassT > 0 ? 1 : 0,
        p.skate,
        p.lean,
        -1,
        p.swingT > 0 ? 1 : 0,
        1,
        p.dashT > 0 ? 1 : 0,
        p.helmet ? 1 : 0,
      ]),
      g: s.goalies.map((g) => [r1(g.x), r1(g.z), g.pose || 0]),
      n: s.players.map((p) => (p.bot ? p.botName || '' : p.name)),
    };
  }

  const LAYOUT = {
    blue: [L / 2 - 40, L / 2 + 40],
    center: L / 2,
    circleX: [MID - 38, MID + 38],
    circleZ: [GOALS[0].z + 38, GOALS[1].z - 38],
    circleR: 26,
    neutralZ: [L / 2 - 22, L / 2 + 22],
  };
  // Network protocol version: browser and server must match. Bump it when the messages or
  // the snapshot format change.
  const PROTOCOL = 2; // 2: a spectator is moved into a freed player slot ('slot' message)
  // Game version (semantic versioning). Kept in step with package.json by scripts/bump-version.js.
  const VERSION = '0.4.15';
  // Rules a server may override in its config (numbers only); see server.config.example.json
  const RULE_KEYS = [
    'FEED_R',
    'WIN_GOALS',
    'GOAL_PAUSE',
    'ACC',
    'MAXV',
    'MAXV_PUCK',
    'WRIST_V',
    'SLAP_MIN',
    'SLAP_MAX',
    'PASS_V',
    'SAUCER_V',
    'CHECK_CD',
    'HIT_V',
    'STUN',
    'DASH_V',
    'DASH_CD',
    'GOALIE_V',
    'BOT_SPEED',
    'BOT_THINK',
    'BOT_STEAL',
    'STEAL',
    'SAVE_FAR',
    'SAVE_CLEAN',
    'DANGLE',
    'TIP',
    'ONE_T',
    'SCREEN',
  ];
  function applyRules(rules) {
    const applied = {};
    for (const k of RULE_KEYS) {
      if (rules && Number.isFinite(rules[k])) {
        K[k] = rules[k];
        applied[k] = rules[k];
      }
    }
    return applied;
  }
  return {
    createState,
    step,
    botInput,
    snapshot,
    faceoff,
    K,
    GOALS,
    W,
    L,
    R,
    MID,
    POST_L,
    POST_R,
    EMPTY,
    LAYOUT,
    PROTOCOL,
    VERSION,
    RULE_KEYS,
    applyRules,
  };
});
