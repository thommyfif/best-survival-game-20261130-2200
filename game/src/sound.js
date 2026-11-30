// sound.js — every sound in Tidekeeper is synthesized live with WebAudio.
// No audio files, no network: short oscillator and noise blips composed
// in code, so the game stays silent until the player acts and never
// needs an asset. M toggles it; the wind loop rides the day and night.
let actx = null;
let master = null;
let muted = false;
let wind = null;
let tonesInFlight = 0;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() { return muted; }

// Lazily created inside the first user gesture, so autoplay rules never bite.
export function ensureAudio() {
  if (actx) {
    if (actx.state === 'suspended') actx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    master = actx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(actx.destination);
    startWind();
  } catch (err) {
    actx = null; // A missing or blocked audio API never breaks the game.
  }
}

function startWind() {
  // Looping filtered noise: the marsh breathing. Gain rides the day/night.
  const len = actx.sampleRate * 2;
  const buf = actx.createBuffer(1, len, actx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = actx.createBufferSource();
  src.buffer = buf; src.loop = true;
  const filter = actx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 320; filter.Q.value = 0.6;
  const gain = actx.createGain();
  gain.gain.value = 0.05;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start();
  wind = { gain, filter };
}

export function setNightWind(amount) {
  if (!wind) return;
  wind.gain.gain.setTargetAtTime(0.04 + amount * 0.06, actx.currentTime, 0.5);
  wind.filter.frequency.setTargetAtTime(320 + amount * 260, actx.currentTime, 0.5);
}

function tone(freqA, freqB, dur, type, vol, when = 0) {
  if (!actx || muted) return;
  // A cheap limiter: a burst of pickups must never clip into a crackle.
  if (tonesInFlight >= 8) return;
  tonesInFlight++;
  try {
    const t0 = actx.currentTime + when;
    const osc = actx.createOscillator();
    const g = actx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + dur);
    g.gain.setValueAtTime(Math.min(1, Math.max(0, vol)), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
    osc.onended = () => { tonesInFlight = Math.max(0, tonesInFlight - 1); };
  } catch (err) { tonesInFlight = Math.max(0, tonesInFlight - 1); /* sound is decoration, never a crash */ }
}

function hiss(dur, vol, freq) {
  if (!actx || muted) return;
  try {
    const len = Math.floor(actx.sampleRate * dur);
    const buf = actx.createBuffer(1, len, actx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = actx.createBufferSource();
    src.buffer = buf;
    const filter = actx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
    const g = actx.createGain();
    g.gain.value = vol;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start();
  } catch (err) { /* decoration only */ }
}

export const audio = {
  pickup() { tone(660, 990, 0.12, 'sine', 0.22); },
  gather() { tone(300, 210, 0.09, 'triangle', 0.18); hiss(0.06, 0.08, 1400); },
  craft() { tone(520, 780, 0.14, 'triangle', 0.2); tone(780, 1040, 0.16, 'sine', 0.16, 0.09); },
  fire() { hiss(0.35, 0.16, 500); tone(180, 90, 0.3, 'sawtooth', 0.1); },
  hurt() { tone(160, 60, 0.25, 'sawtooth', 0.28); hiss(0.15, 0.2, 300); },
  wispDie() { tone(880, 220, 0.35, 'sine', 0.18); },
  eat() { tone(440, 560, 0.1, 'sine', 0.2); tone(560, 700, 0.1, 'sine', 0.16, 0.1); },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.5, 'triangle', 0.2, i * 0.13));
  },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.94, 0.4, 'triangle', 0.18, i * 0.16)); },
  click() { tone(700, 700, 0.05, 'square', 0.08); },
};
