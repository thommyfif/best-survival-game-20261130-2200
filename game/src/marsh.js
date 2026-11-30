// marsh.js — the saltmarsh: one island, one tide, one day.
// The tide is the game's clock. Twice a day the sea climbs the mud flats
// and floods the low ground, opening the tide pools; at low tide the
// pools give up shellfish. The marsh is built once from the seed and
// never re-rolled at run time — only tide and daylight move after that.
import { makeRng } from './rng.js';

export const WORLD_W = 1800;
export const WORLD_H = 1300;
export const DAY_SECONDS = 150; // one full day: morning, dusk, night, dawn
export const ISLAND = { x: 160, y: 140, w: 1480, h: 1020 };
export const TOWER = { x: 900, y: 620, r: 150 }; // the old lantern tower's mound

// phase runs 0..1 across a day: 0–0.55 day, 0.55–0.70 dusk,
// 0.70–0.92 night, 0.92–1 dawn.
export function daylight(phase) {
  if (phase < 0.55) return 1;
  if (phase < 0.70) return 1 - ((phase - 0.55) / 0.15) * 0.75;
  if (phase < 0.92) return 0.25;
  return 0.25 + ((phase - 0.92) / 0.08) * 0.75;
}

export function isNight(phase) { return phase >= 0.70 && phase < 0.92; }
export function isDusk(phase) { return phase >= 0.55 && phase < 0.70; }
export function isDawn(phase) { return phase >= 0.92; }

// The tide follows the same clock, offset so high water arrives with the
// night: gather at low tide in the morning, build before the flood, and
// light the beacon while the sea is up. High water peaks at phase 0.8.
export function tideLevel(phase) {
  return 0.5 - 0.5 * Math.cos(phase * Math.PI * 2 - Math.PI * 0.6);
}

export function tideWord(tide) {
  return tide > 0.66 ? 'High tide' : tide > 0.33 ? 'Rising tide' : 'Low tide';
}

export function createMarsh(seed) {
  const rng = makeRng(seed);
  const grass = [];
  for (let i = 0; i < 420; i++) {
    grass.push({
      x: rng.range(ISLAND.x, ISLAND.x + ISLAND.w),
      y: rng.range(ISLAND.y, ISLAND.y + ISLAND.h),
      s: rng.range(0.6, 1.5),
      shade: rng.whole(0, 2),
      lean: rng.range(-0.3, 0.3),
    });
  }
  const stones = [];
  for (let i = 0; i < 46; i++) {
    stones.push({
      x: rng.range(ISLAND.x + 20, ISLAND.x + ISLAND.w - 20),
      y: rng.range(ISLAND.y + 20, ISLAND.y + ISLAND.h - 20),
      r: rng.range(6, 20),
    });
  }
  const pools = [];
  for (let i = 0; i < 9; i++) {
    pools.push({
      x: rng.range(ISLAND.x + 90, ISLAND.x + ISLAND.w - 90),
      y: rng.range(ISLAND.y + 90, ISLAND.y + ISLAND.h - 90),
      r: rng.range(34, 62),
    });
  }
  // Gatherable nodes, kept clear of the tower mound and of each other.
  const nodes = [];
  const clearOfTower = (x, y) => {
    const dx = x - TOWER.x, dy = y - TOWER.y;
    return dx * dx + dy * dy > (TOWER.r + 90) * (TOWER.r + 90);
  };
  const scatter = (kind, count, gap) => {
    let placed = 0;
    for (let tries = 0; placed < count && tries < 600; tries++) {
      const x = rng.range(ISLAND.x + 60, ISLAND.x + ISLAND.w - 60);
      const y = rng.range(ISLAND.y + 60, ISLAND.y + ISLAND.h - 60);
      if (!clearOfTower(x, y)) continue;
      // Dry-land nodes stay out of the pools; only shellfish live in them.
      if (kind !== 'food' && pools.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < (p.r + 24) * (p.r + 24))) continue;
      if (nodes.some((n) => (n.x - x) ** 2 + (n.y - y) ** 2 < gap * gap)) continue;
      const amount = kind === 'food' ? 3 : 4;
      nodes.push({ kind, x, y, amount, max: amount, regrow: 0, bob: rng.range(0, 6.28) });
      placed++;
    }
  };
  scatter('wood', 12, 130);
  scatter('reed', 12, 130);
  scatter('stone', 10, 140);
  scatter('food', 10, 130);
  // Fireflies sleep in the reeds until night.
  const fireflies = [];
  for (let i = 0; i < 40; i++) {
    fireflies.push({
      x: rng.range(ISLAND.x, ISLAND.x + ISLAND.w),
      y: rng.range(ISLAND.y, ISLAND.y + ISLAND.h),
      p: rng.range(0, 6.28),
      s: rng.range(0.4, 1),
    });
  }
  return { seed, grass, stones, pools, nodes, fireflies };
}

// Low ground floods first: the flats ring the tower mound. Returns 0..1.
export function floodDepth(marsh, x, y, tide) {
  const dx = (x - TOWER.x) / (ISLAND.w / 2);
  const dy = (y - TOWER.y) / (ISLAND.h / 2);
  const dist = Math.sqrt(dx * dx + dy * dy); // 0 at the mound, ~1 at the edge
  const ground = 0.25 + dist * 0.75; // the mound is high, the edges are low
  return Math.max(0, Math.min(1, (tide - ground) * 2.2));
}

export function onIsland(x, y) {
  return x > ISLAND.x + 8 && x < ISLAND.x + ISLAND.w - 8 &&
    y > ISLAND.y + 8 && y < ISLAND.y + ISLAND.h - 8;
}
