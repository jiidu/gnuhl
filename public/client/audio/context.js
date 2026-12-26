// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// The audio context and the building blocks of every sound.

export let ac = null;

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function env(node, t, peak, dur) {
  node.gain.setValueAtTime(0.0001, t);
  node.gain.exponentialRampToValueAtTime(peak, t + 0.005);
  node.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

// Layered one-shot: oscillator with pitch sweep through an envelope
export function tone(type, f0, f1, dur, vol, delay, out) {
  const now = ac.currentTime + (delay || 0);
  const o = ac.createOscillator();
  const gn = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, now);
  if (f1) {
    o.frequency.exponentialRampToValueAtTime(f1, now + dur);
  }
  gn.gain.setValueAtTime(0.0001, now);
  gn.gain.exponentialRampToValueAtTime(vol, now + 0.004);
  gn.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(gn).connect(out || ac.destination);
  o.start(now);
  o.stop(now + dur + 0.02);
}

// Filtered noise burst; filter frequency can sweep (whooshes, scrapes)
let noiseBuf = null;

export function getNoise() {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = Math.random() * 2 - 1;
    }
  }
  return noiseBuf;
}

export function fnoise(type, f0, f1, q, dur, vol, delay) {
  const now = ac.currentTime + (delay || 0);
  getNoise();
  const s = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const gn = ac.createGain();
  s.buffer = noiseBuf;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, now);
  if (f1) {
    f.frequency.exponentialRampToValueAtTime(f1, now + dur);
  }
  gn.gain.setValueAtTime(0.0001, now);
  gn.gain.exponentialRampToValueAtTime(vol, now + 0.006);
  gn.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  s.connect(f).connect(gn).connect(ac.destination);
  s.start(now, Math.random() * 1.5);
  s.stop(now + dur + 0.02);
}

export let soundOn = true;

export function toggleSound() {
  soundOn = !soundOn;
}

export const live = () => ac && soundOn;

export function unlockAudio() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {}
  }
}
