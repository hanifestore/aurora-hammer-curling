// rumble-sound-synth.js — every sound is synthesized in the browser: the low
// granite rumble as a stone runs, broom scrub, the clack of a takeout, the
// skip's call bell and the crowd swell when a draw bites the button.

let ctx = null;
let muted = false;
let rumbleNodes = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (muted) stopRumble();
  return muted;
}
export function isMuted() { return muted; }

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function startRumble() {
  if (!ensureAudio() || muted || rumbleNodes) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 190;
  const gain = ctx.createGain();
  gain.gain.value = 0.0;
  gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.25);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  rumbleNodes = { src, gain, filter };
}

export function setRumble(speedRatio, sweeping) {
  if (!rumbleNodes) return;
  rumbleNodes.gain.gain.value = muted ? 0 : 0.03 + speedRatio * 0.15;
  rumbleNodes.filter.frequency.value = sweeping ? 420 : 170 + speedRatio * 160;
}

export function stopRumble() {
  if (!rumbleNodes) return;
  const { src, gain } = rumbleNodes;
  gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
  setTimeout(() => { try { src.stop(); } catch (e) { /* already stopped */ } }, 240);
  rumbleNodes = null;
}

export function clack(impact) {
  if (!ensureAudio() || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(880 + impact * 2.2, t);
  osc.frequency.exponentialRampToValueAtTime(240, t + 0.09);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.min(0.5, 0.12 + impact / 420), t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.16);
}

export function callBell() {
  if (!ensureAudio() || muted) return;
  const t = ctx.currentTime;
  [1318, 1760].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t + i * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.14, t + i * 0.11 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.34);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t + i * 0.11); osc.stop(t + i * 0.11 + 0.4);
  });
}

export function crowdSwell(big) {
  if (!ensureAudio() || muted) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(1.6);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(big ? 0.22 : 0.1, t + 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t); src.stop(t + 1.6);
}
