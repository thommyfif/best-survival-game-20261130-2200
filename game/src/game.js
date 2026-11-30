// game.js — Tidekeeper's loop: one fixed timestep, one state machine.
// start → playing → over / win, with the day, the tide and the wisps
// turning underneath. This file owns the run; the other files own one
// job each (marsh, keeper, wisps, recipes, drawing, sound, input, HUD).
import { createMarsh, isNight, tideLevel, floodDepth, onIsland, WORLD_W, WORLD_H, TOWER, DAY_SECONDS } from './marsh.js';
import { createKeeper, emptyPack, drainHunger, warmByFire, burnTorch, KEEPER_SPEED } from './keeper.js';
import { spawnWisps, updateWisps } from './wisps.js';
import { RECIPES, nearCampfire, nearBeacon, tryLightBeacon } from './recipes.js';
import { drawWorld } from './draw.js';
import { drawHud, drawStart, drawEnd } from './hud.js';
import { bindControls, moveVector } from './controls.js';
import { ensureAudio, setMuted, setNightWind, audio, isMuted } from './sound.js';
import { makeRng } from './rng.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '0', 10) || 0;
const PREWARM = parseInt(params.get('prewarm') || '0', 10) || 0;
const STEP = 1 / 60;
const BEST_KEY = 'tidekeeper-best';

function loadBest() {
  try { return parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (err) { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch (err) { /* private mode */ }
}

const G = {
  seed: SEED,
  rng: makeRng(SEED),
  groundRng: makeRng(SEED + 77),
  marsh: null,
  state: 'start',
  time: 0,
  phase: 0.08, // morning: light to gather by
  day: 1,
  tide: 0,
  keeper: createKeeper(),
  pack: emptyPack(),
  built: [],
  wisps: [],
  wispTimer: 6,
  particles: [],
  floats: [],
  trauma: 0,
  hitStop: 0,
  score: 0,
  gathered: 0,
  crafted: 0,
  best: loadBest(),
  newBest: false,
  keys: new Set(),
  drag: null,
  camera: { cx: 900, cy: 650, zoom: 1 },
  audio,
  winTimer: 0,
  overAt: 0,
  // Calm mode: no screen shake, no hurt flash. On by default when the
  // system asks for reduced motion; F toggles it at any time.
  calm: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
};

G.marsh = createMarsh(SEED);

G.burst = function burst(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    if (G.particles.length > 220) break;
    const a = G.rng.range(0, Math.PI * 2);
    const sp = G.rng.range(30, 150);
    G.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: G.rng.range(0.3, 0.7), max: 0.7,
      size: G.rng.range(2, 5), color,
    });
  }
};

G.floatText = function floatText(x, y, text, color) {
  G.floats.push({ x, y, text, color, life: 1.1, max: 1.1 });
};

G.endRun = function endRun(won) {
  if (G.state !== 'playing') return;
  G.state = won ? 'win' : 'over';
  G.overAt = G.time;
  if (G.score > G.best) { G.best = Math.floor(G.score); G.newBest = true; saveBest(G.best); }
  if (won) audio.win(); else audio.lose();
  statusEl.textContent = won
    ? `You won. Score ${G.score}.`
    : `Game over. Score ${G.score}.`;
};

function resetRun() {
  G.keeper = createKeeper();
  G.pack = emptyPack();
  G.built = [];
  G.wisps = [];
  G.wispTimer = 6;
  G.particles = [];
  G.floats = [];
  G.trauma = 0;
  G.hitStop = 0;
  G.score = 0;
  G.gathered = 0;
  G.crafted = 0;
  G.newBest = false;
  G.phase = 0.08;
  G.day = 1;
  G.tide = tideLevel(G.phase);
  G.winTimer = 0;
  G.marsh = createMarsh(G.seed);
  G.rng = makeRng(G.seed);
  G.groundRng = makeRng(G.seed + 77);
  G.state = 'playing';
  statusEl.textContent = 'Playing. Gather wood, reed and stone; raise the beacon on the tower mound.';
}

function nearestNode() {
  const k = G.keeper;
  let bestN = null, bestD = 70;
  for (const n of G.marsh.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - k.x, n.y - k.y);
    if (d < bestD) { bestD = d; bestN = n; }
  }
  return bestN;
}

function doGather() {
  if (G.state !== 'playing') return;
  const n = nearestNode();
  if (!n) return;
  G.keeper.gatherTarget = n;
  G.keeper.gatherProgress = 0.0001; // channel starts; update() finishes it
}

function doCraft(id) {
  if (G.state !== 'playing') return;
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) return;
  if (id === 'beacon' && G.built.some((s) => s.kind === 'beacon')) {
    // The beacon stands: pressing 4 again lights it.
    if (tryLightBeacon(G)) {
      G.winTimer = 6;
      audio.fire();
      G.burst(TOWER.x, TOWER.y - 20, 40, '#ffd76a');
      G.floatText(G.keeper.x, G.keeper.y - 30, 'The beacon burns!', '#ffd76a');
    } else {
      G.floatText(G.keeper.x, G.keeper.y - 30, 'Light it at night, standing close', '#f2ead8');
    }
    return;
  }
  if (!recipe.can(G)) {
    const need = Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    G.floatText(G.keeper.x, G.keeper.y - 30, `Need ${need}`, '#e08a4e');
    return;
  }
  recipe.apply(G);
  G.crafted++;
  G.score += 15;
  G.keeper.squash = 1;
  if (id === 'torch') audio.fire();
  else if (id === 'campfire') audio.fire();
  else if (id === 'meal') audio.eat();
  else audio.craft();
  G.burst(G.keeper.x, G.keeper.y - 10, 12, '#ffd76a');
  G.floatText(G.keeper.x, G.keeper.y - 30, `${recipe.name} made`, '#ffd76a');
  if (id === 'campfire') G.floatText(G.keeper.x, G.keeper.y - 48, 'Safe circle · cook here [3]', '#f2ead8');
}

function update(dt) {
  G.time += dt;
  if (G.state === 'start') {
    // The title screen lives: tide breathing, fireflies waiting.
    G.phase = (G.phase + dt / DAY_SECONDS) % 1;
    G.tide = tideLevel(G.phase);
    return;
  }
  if (G.state === 'over' || G.state === 'win') {
    // The end screen settles; embers keep rising from the beacon.
    if (G.state === 'win' && G.rng.chance(dt * 8)) {
      G.burst(TOWER.x + G.rng.range(-15, 15), TOWER.y - 60, 1, '#ffd76a');
    }
    updateParticles(dt);
    return;
  }
  // --- playing ---
  if (G.hitStop > 0) { G.hitStop -= dt; return; }
  const prevPhase = G.phase;
  G.phase += dt / DAY_SECONDS;
  if (G.phase >= 1) {
    G.phase -= 1;
    G.day++;
    G.score += 100;
    G.floatText(G.keeper.x, G.keeper.y - 40, `Day ${G.day} — survived`, '#ffd76a');
  }
  if (prevPhase < 0.70 && G.phase >= 0.70) {
    G.floatText(G.keeper.x, G.keeper.y - 40, 'Night falls — light your torch', '#b9a7ff');
  }
  if (prevPhase < 0.92 && G.phase >= 0.92) {
    G.floatText(G.keeper.x, G.keeper.y - 40, 'Dawn breaks — the wisps are gone', '#ffd76a');
  }
  G.tide = tideLevel(G.phase);
  const night = isNight(G.phase);
  setNightWind(night ? 1 : 0.2);

  const k = G.keeper;
  // Movement: keys or drag, slowed by flood water.
  const mv = moveVector(G);
  const flood = floodDepth(G.marsh, k.x, k.y, G.tide);
  const speed = KEEPER_SPEED * (flood > 0.3 ? 0.55 : 1);
  k.vx = mv.x * speed;
  k.vy = mv.y * speed;
  k.moving = mv.x !== 0 || mv.y !== 0;
  if (k.moving) {
    k.face = Math.atan2(mv.y, mv.x);
    k.step += dt * 10;
  }
  k.x += k.vx * dt;
  k.y += k.vy * dt;
  // Stay on the island; the sea is not a path.
  if (!onIsland(k.x, k.y)) {
    k.x = Math.max(170, Math.min(1630, k.x));
    k.y = Math.max(150, Math.min(1150, k.y));
  }
  k.squash = Math.max(0, k.squash - dt * 2.4);
  k.hurtFlash = Math.max(0, k.hurtFlash - dt * 2.2);

  // Gathering channel: stand still by the node, it gives up its goods.
  const target = nearestNode();
  k.gatherTarget = target;
  if (target && k.gatherProgress > 0) {
    k.gatherProgress += dt / 0.6;
    if (G.rng.chance(dt * 6)) G.burst(target.x, target.y - 8, 1, '#d9c27a');
    if (k.gatherProgress >= 1) {
      k.gatherProgress = 0;
      target.amount--;
      const yieldN = target.kind === 'food' ? 2 : 1;
      G.pack[target.kind] += yieldN;
      G.gathered++;
      G.score += 5;
      k.squash = 1;
      audio.gather();
      G.burst(target.x, target.y - 10, 10, '#ffd76a');
      const names = { wood: 'Driftwood', reed: 'Reed', stone: 'Stone', food: 'Shellfish' };
      G.floatText(target.x, target.y - 30, `+${yieldN} ${names[target.kind]}`, '#ffd76a');
      if (target.amount <= 0) target.regrow = 45;
    }
  } else {
    k.gatherProgress = 0;
  }
  // Nodes grow back.
  for (const n of G.marsh.nodes) {
    if (n.amount <= 0) {
      n.regrow -= dt;
      if (n.regrow <= 0) n.amount = n.max;
    }
  }
  // Campfires burn down; the beacon, once lit, burns for the win.
  for (const s of G.built) {
    if (s.kind === 'campfire' && s.lit) {
      s.fuel -= dt;
      if (s.fuel <= 0) { s.lit = false; G.floatText(s.x, s.y - 30, 'The fire went out', '#b8ab8d'); }
      else if (G.rng.chance(dt * 6)) G.burst(s.x + G.rng.range(-7, 7), s.y - 14, 1, '#ff9d2e');
    }
  }
  drainHunger(k, dt, night);
  burnTorch(k, dt);
  warmByFire(k, dt, nearCampfire(G));
  spawnWisps(G, dt);
  updateWisps(G, dt);
  updateParticles(dt);
  // Score ticks up with time survived.
  G.score += dt * 0.5;
  // Camera follows the keeper: the camera holds the world point at
  // screen centre, clamped so the view never leaves the marsh.
  const vw = G.viewW / G.camera.zoom;
  const vh = G.viewH / G.camera.zoom;
  G.camera.cx = clamp(k.x, vw / 2, WORLD_W - vw / 2);
  G.camera.cy = clamp(k.y, vh / 2, WORLD_H - vh / 2);
  G.trauma = Math.max(0, G.trauma - dt * 1.6);
  if (k.hp <= 0) G.endRun(false);
  // The lit beacon wins the run after its six-second burn.
  if (G.winTimer > 0) {
    G.winTimer -= dt;
    if (G.winTimer <= 0) G.endRun(true);
  }
}

function updateParticles(dt) {
  for (const pt of G.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy -= 40 * dt;
  }
  G.particles = G.particles.filter((pt) => pt.life > 0);
  for (const f of G.floats) {
    f.life -= dt;
    f.y -= 26 * dt;
  }
  G.floats = G.floats.filter((f) => f.life > 0);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  G.viewW = w;
  G.viewH = h;
}
window.addEventListener('resize', resize);
resize();

function render() {
  const w = G.viewW, h = G.viewH;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  drawWorld(G, ctx, w, h);
  ctx.restore();
  if (G.state === 'playing' || G.state === 'over' || G.state === 'win') drawHud(G, ctx, w, h);
  if (G.state === 'start') drawStart(G, ctx, w, h);
  if (G.state === 'over') drawEnd(G, ctx, w, h, false);
  if (G.state === 'win') drawEnd(G, ctx, w, h, true);
}

// --- actions wired to keys, buttons and taps ---
const actions = {
  confirm() {
    ensureAudio();
    if (G.state === 'start') { resetRun(); audio.click(); return; }
    if (G.state === 'over' || G.state === 'win') {
      if (G.time - G.overAt > 0.4) { resetRun(); audio.click(); }
    }
  },
  gather() { ensureAudio(); doGather(); },
  craft(id) { ensureAudio(); doCraft(id); },
  toggleMute() {
    ensureAudio();
    setMuted(!isMuted());
    G.floatText(G.keeper.x, G.keeper.y - 30, isMuted() ? 'Sound off' : 'Sound on', '#f2ead8');
  },
  toggleCalm() {
    G.calm = !G.calm;
    G.floatText(G.keeper.x, G.keeper.y - 30, G.calm ? 'Calm mode on' : 'Calm mode off', '#f2ead8');
  },
};
bindControls(G, canvas, actions);

// On-screen buttons: the whole game must be playable by touch alone.
function wireButton(id, fn) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ensureAudio(); fn(); });
}
wireButton('btn-gather', () => doGather());
wireButton('btn-torch', () => doCraft('torch'));
wireButton('btn-fire', () => doCraft('campfire'));
wireButton('btn-meal', () => doCraft('meal'));
wireButton('btn-beacon', () => doCraft('beacon'));
wireButton('btn-mute', () => actions.toggleMute());
wireButton('btn-calm', () => actions.toggleCalm());

// Fixed timestep: simulate at 60 Hz, render at the display's pace.
let last = performance.now();
let acc = 0;
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  if (document.hidden) { requestAnimationFrame(frame); return; }
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 5) { update(STEP); acc -= STEP; steps++; }
  if (steps === 5) acc = 0;
  render();
  requestAnimationFrame(frame);
}

// Debug handles for the play-test: read-only state, scripted time, text view.
window.__game = {
  get state() { return G.state; },
  get score() { return Math.floor(G.score); },
  get day() { return G.day; },
  get hp() { return G.keeper.hp; },
  get hunger() { return G.keeper.hunger; },
  get inv() { return { ...G.pack }; },
  get wisps() { return G.wisps.length; },
  get player() { return { x: Math.round(G.keeper.x), y: Math.round(G.keeper.y) }; },
  get nodes() { return G.marsh.nodes.map((n) => ({ kind: n.kind, x: Math.round(n.x), y: Math.round(n.y), amount: n.amount })); },
  get structures() { return G.built.map((s) => s.kind + (s.lit ? ':lit' : '')); },
};
window.advanceTime = function advanceTime(ms) {
  const steps = Math.ceil(ms / (STEP * 1000));
  for (let i = 0; i < steps; i++) update(STEP);
  render();
};
window.render_game_to_text = function renderGameToText() {
  return `state=${G.state} day=${G.day} phase=${G.phase.toFixed(2)} hp=${Math.ceil(G.keeper.hp)} ` +
    `hunger=${Math.ceil(G.keeper.hunger)} torch=${Math.ceil(G.keeper.torch)} ` +
    `inv=${JSON.stringify(G.pack)} wisps=${G.wisps.length} ` +
    `structures=${G.built.map((s) => s.kind + (s.lit ? ':lit' : '')).join(',') || 'none'} ` +
    `score=${Math.floor(G.score)} player=(${Math.round(G.keeper.x)},${Math.round(G.keeper.y)})`;
};

// Deterministic screenshots: ?shot=title|play|closeup|hero&seed=0&prewarm=N
if (SHOT) stageShot(G, SHOT, resetRun);
if (PREWARM > 0) {
  for (let i = 0; i < PREWARM; i++) update(STEP);
  render();
}
if (SHOT) {
  // Screenshot mode: one settled frame, no rAF churn.
  render();
} else {
  requestAnimationFrame(frame);
}
