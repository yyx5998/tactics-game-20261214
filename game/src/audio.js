// Moonwell Banner — tiny WebAudio synth: no audio files, everything is generated.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, length, type = 'sine', gain = 0.12, slideTo = null) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const t = ac.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

export function playSound(name) {
  if (muted) return;
  switch (name) {
    case 'select': tone(660, 0, 0.09, 'triangle', 0.07); break;
    case 'move': tone(330, 0, 0.14, 'sine', 0.06, 440); break;
    case 'hit': tone(180, 0, 0.16, 'square', 0.1, 90); tone(720, 0.02, 0.08, 'triangle', 0.06); break;
    case 'crit': tone(980, 0, 0.2, 'sawtooth', 0.09, 240); tone(1470, 0.05, 0.18, 'triangle', 0.08); break;
    case 'miss': tone(520, 0, 0.16, 'sine', 0.06, 260); break;
    case 'heal': [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.22, 'sine', 0.08)); break;
    case 'ability': [440, 587, 880].forEach((f, i) => tone(f, i * 0.07, 0.2, 'triangle', 0.09)); break;
    case 'turn': tone(587, 0, 0.12, 'triangle', 0.07); tone(880, 0.1, 0.16, 'triangle', 0.07); break;
    case 'victory': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.34, 'triangle', 0.11)); break;
    case 'defeat': [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.36, 'sine', 0.11)); break;
    default: break;
  }
}
