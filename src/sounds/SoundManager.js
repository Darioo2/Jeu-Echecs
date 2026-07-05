// ─────────────────────────────────────────────────────────────────────────────
//  Gestion audio — musique d'ambiance relaxante + bruitages synthétisés
//  (tout est généré via l'API Web Audio, aucun fichier son requis)
// ─────────────────────────────────────────────────────────────────────────────

let ctx = null;
function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// ─── Musique de fond : accords tenus, lents, propices à la concentration ─────

let musicEnabled = true;
let musicRunning = false;
let musicTimeout = null;
let activeNodes = [];

const CHORD_DURATION = 6.0;
const ATTACK = 1.6;
const RELEASE = 1.8;

// Progression douce en La mineur (relaxante, sous 250 Hz)
const CHORDS = [
  { notes: [110.00, 130.81, 164.81] }, // Am  (A2 C3 E3)
  { notes: [146.83, 174.61, 220.00] }, // Dm  (D3 F3 A3)
  { notes: [130.81, 164.81, 196.00] }, // C   (C3 E3 G3)
  { notes: [123.47, 146.83, 196.00] }, // Em  (B2 D3 G3)
];

function scheduleNote(freq, startTime, duration, volume, type = 'sine') {
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.connect(gain);
  gain.connect(c.destination);
  osc.type = type;
  osc.frequency.value = freq;
  const att = Math.min(ATTACK, duration * 0.3);
  const rel = Math.min(RELEASE, duration * 0.35);
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + att);
  gain.gain.setValueAtTime(volume, startTime + duration - rel);
  gain.gain.linearRampToValueAtTime(0, startTime + duration);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
  return osc;
}

function scheduleLoop(startTime) {
  if (!musicEnabled) return;
  const c = getCtx();
  activeNodes = [];
  let t = startTime;
  for (const chord of CHORDS) {
    for (const freq of chord.notes) {
      activeNodes.push(scheduleNote(freq, t, CHORD_DURATION + RELEASE * 0.5, 0.04, 'sine'));
    }
    activeNodes.push(scheduleNote(chord.notes[0] / 2, t, CHORD_DURATION + RELEASE * 0.5, 0.028, 'triangle'));
    t += CHORD_DURATION;
  }
  const msLeft = (t - c.currentTime) * 1000;
  musicTimeout = setTimeout(() => {
    if (musicEnabled) scheduleLoop(getCtx().currentTime + 0.1);
  }, msLeft - 200);
}

export function initMusic() {
  const startOnce = () => {
    if (musicEnabled && !musicRunning) {
      musicRunning = true;
      scheduleLoop(getCtx().currentTime + 0.3);
    }
    document.removeEventListener('pointerdown', startOnce);
  };
  document.addEventListener('pointerdown', startOnce);
}

export function enableMusic() {
  musicEnabled = true;
  if (!musicRunning) {
    musicRunning = true;
    scheduleLoop(getCtx().currentTime + 0.1);
  }
}

export function disableMusic() {
  musicEnabled = false;
  musicRunning = false;
  clearTimeout(musicTimeout);
  for (const n of activeNodes) { try { n.stop(); } catch (_) {} }
  activeNodes = [];
}

export function toggleMusic() {
  if (musicEnabled) disableMusic();
  else enableMusic();
  return musicEnabled;
}

export function isMusicOn() {
  return musicEnabled;
}

// ─── Bruitages ────────────────────────────────────────────────────────────────

let noiseBuffer = null;
function getNoise() {
  const c = getCtx();
  if (!noiseBuffer) {
    noiseBuffer = c.createBuffer(1, c.sampleRate * 0.4, c.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

// Petit « toc » de bois : bruit filtré très court + composante basse
function woodKnock(volume = 0.5, baseFreq = 180, filterFreq = 1400) {
  const c = getCtx();
  const now = c.currentTime;

  // Composante bruit (impact)
  const src = c.createBufferSource();
  src.buffer = getNoise();
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = filterFreq;
  bp.Q.value = 0.8;
  const ng = c.createGain();
  ng.gain.setValueAtTime(volume, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  src.connect(bp); bp.connect(ng); ng.connect(c.destination);
  src.start(now);
  src.stop(now + 0.09);

  // Composante « corps » (thock grave)
  const osc = c.createOscillator();
  const og = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.08);
  og.gain.setValueAtTime(volume * 0.7, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  osc.connect(og); og.connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

function tone(freq, delay, dur, vol = 0.3, type = 'sine') {
  const c = getCtx();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.connect(g); g.connect(c.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime + delay);
  g.gain.setValueAtTime(0, c.currentTime + delay);
  g.gain.linearRampToValueAtTime(vol, c.currentTime + delay + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + dur);
  osc.start(c.currentTime + delay);
  osc.stop(c.currentTime + delay + dur + 0.02);
}

export function playMove() { woodKnock(0.45, 175, 1300); }

export function playCapture() {
  // impact plus lourd + petit « crack »
  woodKnock(0.6, 130, 900);
  tone(90, 0.01, 0.1, 0.25, 'square');
}

export function playCastle() {
  woodKnock(0.4, 175, 1300);
  setTimeout(() => woodKnock(0.4, 160, 1200), 110);
}

export function playSelect() { tone(660, 0, 0.05, 0.08, 'sine'); }

export function playCheck() {
  tone(880, 0, 0.14, 0.22, 'sine');
  tone(1174, 0.14, 0.18, 0.2, 'sine');
}

export function playPromote() {
  [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.2, 0.18, 'sine'));
}

export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.24, 0.26, 'sine'));
  tone(1047, 4 * 0.13, 0.5, 0.16, 'sine');
}

export function playLose() {
  [392, 311, 261, 207].forEach((f, i) => tone(f, i * 0.18, 0.3, 0.22, 'triangle'));
}

export function playDraw() {
  tone(440, 0, 0.2, 0.18, 'sine');
  tone(392, 0.22, 0.2, 0.14, 'sine');
  tone(440, 0.44, 0.36, 0.11, 'sine');
}
