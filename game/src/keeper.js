// keeper.js — Mara, keeper of the marsh lantern, and everything she carries.
// Health, hunger, torch fuel and the inventory live here. Movement and
// gathering live in game.js, which is the only file that touches the loop.
export const KEEPER_SPEED = 215; // px per second on dry ground
export const KEEPER_RADIUS = 16;

export function createKeeper() {
  return {
    x: 900, y: 860, // starts on the path below the old tower mound
    vx: 0, vy: 0,
    face: -Math.PI / 2, // facing up the hill, toward the lantern tower
    moving: false,
    hp: 100, maxHp: 100,
    hunger: 100, maxHunger: 100,
    torch: 0, // seconds of torch fuel left (0 = no torch lit)
    torchLit: false,
    squash: 0, // pickup squash-and-stretch timer, 0..1
    gatherTarget: null,
    gatherProgress: 0,
    hurtFlash: 0,
    step: 0, // walk-cycle phase for the cloak sway
  };
}

export function emptyPack() {
  return { wood: 0, reed: 0, stone: 0, food: 0 };
}

export const ITEM_NAMES = { wood: 'Driftwood', reed: 'Reed', stone: 'Stone', food: 'Shellfish' };
export const ITEM_COLORS = { wood: '#b98a4e', reed: '#d9c27a', stone: '#9aa3a8', food: '#e8b7c4' };

// Hunger drains across a day; night costs more — the dark is hungry work.
export function drainHunger(keeper, dt, night) {
  keeper.hunger -= dt * (night ? 0.62 : 0.42);
  if (keeper.hunger <= 0) {
    keeper.hunger = 0;
    keeper.hp = Math.max(0, keeper.hp - dt * 3.2); // starving eats health
  }
}

// A lit campfire nearby slowly mends her.
export function warmByFire(keeper, dt, nearFire) {
  if (nearFire && keeper.hp < keeper.maxHp) {
    keeper.hp = Math.min(keeper.maxHp, keeper.hp + dt * 1.6);
  }
}

export function burnTorch(keeper, dt) {
  if (!keeper.torchLit) return;
  keeper.torch -= dt;
  if (keeper.torch <= 0) { keeper.torch = 0; keeper.torchLit = false; }
}

// A cooked meal restores hunger, never past full.
export function restoreHunger(keeper, amount) {
  keeper.hunger = Math.min(keeper.maxHunger, keeper.hunger + amount);
}
