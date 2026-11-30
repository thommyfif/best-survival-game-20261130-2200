// wisps.js — the mire-wisps, the night's threat.
// They ride in on the fog after dusk, drift toward the keeper's warmth
// and feed on it. They fear light: a lit torch holds them at arm's
// length, a campfire keeps a circle of safety, and a wisp caught inside
// a flame's glow too long burns out into sparks. They dissolve at dawn.
import { makeRng } from './rng.js';

export function createWisp(x, y, rng) {
  return {
    x, y,
    vx: 0, vy: 0,
    r: 13 + rng.range(0, 6),
    wobble: rng.range(0, 6.28),
    speed: rng.range(52, 78),
    attackCd: 0,
    dying: 0, // >0 while dissolving into sparks
    inLight: 0, // seconds spent inside a flame's glow — too long burns out
  };
}

// How many wisps a night can hold grows with each day survived.
export function nightCap(day) { return Math.min(3 + day, 10); }

export function spawnWisps(G, dt) {
  const night = G.phase >= 0.70 && G.phase < 0.92;
  if (!night) return;
  G.wispTimer -= dt;
  const alive = G.wisps.filter((w) => w.dying <= 0).length;
  if (G.wispTimer > 0 || alive >= nightCap(G.day)) return;
  G.wispTimer = 9 + G.rng.range(0, 5);
  // Arrive from the fog at the island's edge, never on top of the keeper.
  const edge = G.rng.pick(['n', 's', 'e', 'w']);
  let x, y;
  if (edge === 'n') { x = G.rng.range(220, 1580); y = 170; }
  else if (edge === 's') { x = G.rng.range(220, 1580); y = 1130; }
  else if (edge === 'e') { x = 1600; y = G.rng.range(200, 1100); }
  else { x = 200; y = G.rng.range(200, 1100); }
  const dx = x - G.keeper.x, dy = y - G.keeper.y;
  if (dx * dx + dy * dy < 320 * 320) {
    const a = G.rng.angle();
    x = G.keeper.x + Math.cos(a) * 420;
    y = G.keeper.y + Math.sin(a) * 420;
  }
  G.wisps.push(createWisp(x, y, G.rng));
}

// Light the wisps will not cross: the torch's circle around the keeper,
// a campfire's circle, the beacon's wide one.
export function lightRepel(G, x, y) {
  const k = G.keeper;
  if (k.torchLit) {
    const dx = x - k.x, dy = y - k.y;
    if (dx * dx + dy * dy < 150 * 150) return true;
  }
  for (const s of G.built) {
    if (!s.lit) continue;
    const radius = s.kind === 'beacon' ? 320 : 210;
    const dx = x - s.x, dy = y - s.y;
    if (dx * dx + dy * dy < radius * radius) return true;
  }
  return false;
}

export function updateWisps(G, dt) {
  const k = G.keeper;
  for (const w of G.wisps) {
    if (w.dying > 0) { w.dying -= dt; continue; }
    w.wobble += dt * 2.2;
    w.attackCd -= dt;
    const dx = k.x - w.x, dy = k.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Drift toward the keeper, but stop at the edge of the light.
    const repelled = lightRepel(G, w.x, w.y);
    const dirX = dx / dist, dirY = dy / dist;
    const wobX = Math.cos(w.wobble) * 0.35, wobY = Math.sin(w.wobble * 1.3) * 0.35;
    if (repelled) {
      // Skirt the light's edge, circling, waiting for the torch to die —
      // but lingering in the glow burns a wisp out.
      w.vx = (-dirY + wobX) * w.speed * 0.7;
      w.vy = (dirX + wobY) * w.speed * 0.7;
      w.inLight += dt;
      if (w.inLight > 2.5) {
        w.dying = 0.8;
        G.burst(w.x, w.y, 12, '#cfc4ff');
        G.audio.wispDie();
        G.score += 10;
        G.floatText(w.x, w.y - 20, '+10', '#cfc4ff');
      }
    } else {
      w.vx = (dirX + wobX) * w.speed;
      w.vy = (dirY + wobY) * w.speed;
      w.inLight = 0;
    }
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    // Feed: touch drains health, with knockback and a cooldown.
    if (dist < w.r + 16 && w.attackCd <= 0 && !repelled) {
      w.attackCd = 1.4;
      k.hp -= 7;
      k.hurtFlash = 1;
      G.trauma = Math.min(1, G.trauma + 0.55);
      G.hitStop = 0.07;
      const kb = 260;
      k.vx += dirX * kb; k.vy += dirY * kb;
      G.audio.hurt();
      G.burst(w.x, w.y, 10, '#b9a7ff');
      if (k.hp <= 0) { k.hp = 0; G.endRun(false); }
    }
  }
  // Dawn dissolves every wisp that is left.
  if (G.phase >= 0.92 || G.phase < 0.70) {
    for (const w of G.wisps) {
      if (w.dying === 0) { w.dying = 0.8; G.burst(w.x, w.y, 8, '#cfc4ff'); }
    }
  }
  // The fully dissolved are gone; the living carry dying === 0.
  G.wisps = G.wisps.filter((w) => w.dying >= 0);
}
