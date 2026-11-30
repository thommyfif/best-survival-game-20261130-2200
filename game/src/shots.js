// shots.js — the four screenshot scenes behind ?shot=title|play|closeup|hero.
// Each one stages a real run state directly — a fresh world, a placed
// keeper, lit fires and circling wisps — so the frame is what a short
// game really looks like, and the same seed always gives the same frame.
import { TOWER } from './marsh.js';
import { makeRng } from './rng.js';

// Stage `G` into the named scene. `reset` starts a fresh run first —
// and replaces G.keeper, so the keeper is read AFTER the reset, never
// before it.
export function stageShot(G, name, reset) {
  if (name === 'title') {
    G.state = 'start';
    G.phase = 0.12;
    G.camera.cx = 900;
    G.camera.cy = 650;
    return;
  }
  reset();
  const k = G.keeper;
  if (name === 'play') {
    // Mid-morning: gathering by a lit campfire, the marsh open ahead.
    G.phase = 0.3;
    G.pack = { wood: 5, reed: 3, stone: 4, food: 2 };
    k.x = 820; k.y = 780;
    G.built.push({ kind: 'campfire', x: k.x + 60, y: k.y + 40, lit: true, fuel: 200 });
    G.camera.cx = k.x;
    G.camera.cy = k.y;
  } else if (name === 'closeup') {
    // Dusk: warm light, long shadows, torch lit, keeper close to camera.
    G.phase = 0.62;
    k.x = 860; k.y = 700;
    k.torch = 60; k.torchLit = true;
    G.built.push({ kind: 'campfire', x: k.x + 70, y: k.y + 46, lit: true, fuel: 200 });
    G.pack = { wood: 6, reed: 4, stone: 5, food: 3 };
    G.camera.zoom = 1.6;
    G.camera.cx = k.x;
    G.camera.cy = k.y;
  } else if (name === 'hero') {
    // Full night: the beacon burns on the mound, wisps circling outside
    // the light, the keeper standing guard with her torch.
    G.phase = 0.8;
    G.pack = { wood: 2, reed: 1, stone: 1, food: 1 };
    k.x = TOWER.x + 40; k.y = TOWER.y + 130;
    k.torch = 55; k.torchLit = true;
    G.built.push({ kind: 'beacon', x: TOWER.x, y: TOWER.y + 40, lit: true, fuel: 0 });
    G.built.push({ kind: 'campfire', x: TOWER.x - 120, y: TOWER.y + 90, lit: true, fuel: 200 });
    const rng = makeRng(7);
    for (let i = 0; i < 5; i++) {
      const a = rng.range(0, Math.PI * 2);
      G.wisps.push({
        x: TOWER.x + Math.cos(a) * 260, y: TOWER.y + Math.sin(a) * 200,
        vx: 0, vy: 0, r: 15, wobble: a, speed: 60, attackCd: 0, dying: 0, inLight: 0,
      });
    }
    G.camera.cx = TOWER.x;
    G.camera.cy = TOWER.y;
  }
}
