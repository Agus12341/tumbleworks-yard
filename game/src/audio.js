// WebAudio thuds and creaks, scaled by impact force. Silent until the first
// user gesture creates the context, and safe to call before that (headless
// screenshot runs never make a sound).
let ctx = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Unlock audio on a user gesture; call from the first pointer or key handler. */
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

/** A thud for a knock: filtered noise plus a low sine, louder with strength. */
export function thud(strength) {
  if (muted) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const s = Math.min(Math.max(strength, 0.05), 1);
  const t = c.currentTime;
  const dur = 0.12 + s * 0.12;
  const noise = c.createBufferSource();
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  noise.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 300 + s * 500;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.25 * s, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  noise.connect(filter).connect(gain).connect(c.destination);
  noise.start(t);
  noise.stop(t + dur);
  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(110 - s * 40, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + dur);
  const og = c.createGain();
  og.gain.setValueAtTime(0.2 * s, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(og).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur);
}

/** A short creak when a joint is under strain. */
export function creak() {
  if (muted) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(180, t);
  osc.frequency.linearRampToValueAtTime(90, t + 0.25);
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 400;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.05, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  osc.connect(filter).connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.25);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}
