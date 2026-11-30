// recipes.js — what the keeper builds from what the marsh gives.
// Gathering leads to crafting, and crafting answers a danger: the torch
// answers the wisps, the fire answers hunger and cold, the beacon answers
// the whole run. Every recipe spends one resource to save another.
import { TOWER } from './marsh.js';
import { restoreHunger } from './keeper.js';

export const RECIPES = [
  {
    id: 'torch', key: '1', name: 'Torch',
    cost: { wood: 2, reed: 1 },
    blurb: 'Light that keeps the wisps at bay · burns 60s',
    can(G) { return has(G, this.cost); },
    apply(G) { spend(G, this.cost); G.keeper.torch = 60; G.keeper.torchLit = true; },
  },
  {
    id: 'campfire', key: '2', name: 'Campfire',
    cost: { wood: 4, stone: 3 },
    blurb: 'Warmth, cooking, a circle the wisps will not cross',
    can(G) { return has(G, this.cost); },
    apply(G) {
      spend(G, this.cost);
      G.built.push({ kind: 'campfire', x: G.keeper.x, y: G.keeper.y + 34, lit: true, fuel: 240 });
    },
  },
  {
    id: 'meal', key: '3', name: 'Cooked meal',
    cost: { food: 1 },
    blurb: 'Roast shellfish at a campfire · +40 hunger',
    can(G) { return has(G, this.cost) && nearCampfire(G); },
    apply(G) { spend(G, this.cost); restoreHunger(G.keeper, 40); },
  },
  {
    id: 'beacon', key: '4', name: 'Signal beacon',
    cost: { wood: 8, stone: 6, reed: 2 },
    blurb: 'Raise it on the tower mound, light it at night, go home',
    can(G) {
      if (!has(G, this.cost)) return false;
      if (G.built.some((s) => s.kind === 'beacon')) return false;
      const dx = G.keeper.x - TOWER.x, dy = G.keeper.y - TOWER.y;
      return dx * dx + dy * dy < (TOWER.r + 40) * (TOWER.r + 40);
    },
    apply(G) {
      spend(G, this.cost);
      G.built.push({ kind: 'beacon', x: TOWER.x, y: TOWER.y + 40, lit: false, fuel: 0 });
    },
  },
];

export function has(G, cost) {
  return Object.entries(cost).every(([k, v]) => G.pack[k] >= v);
}

export function spend(G, cost) {
  for (const [k, v] of Object.entries(cost)) G.pack[k] -= v;
}

export function nearCampfire(G) {
  return G.built.some((s) => {
    if (s.kind !== 'campfire' || !s.lit) return false;
    const dx = s.x - G.keeper.x, dy = s.y - G.keeper.y;
    return dx * dx + dy * dy < 170 * 170;
  });
}

export function nearBeacon(G) {
  return G.built.some((s) => {
    if (s.kind !== 'beacon') return false;
    const dx = s.x - G.keeper.x, dy = s.y - G.keeper.y;
    return dx * dx + dy * dy < 190 * 190;
  });
}

// Lighting the beacon is the win: it must be night, and the keeper must be there.
export function tryLightBeacon(G) {
  const beacon = G.built.find((s) => s.kind === 'beacon');
  if (!beacon || beacon.lit) return false;
  const night = G.phase >= 0.70 && G.phase < 0.92;
  if (!night || !nearBeacon(G)) return false;
  beacon.lit = true;
  return true;
}
