// draw.js — everything the eye sees: marsh, tide, tower, keeper, wisps,
// firelight and the night. One canvas, one palette, drawn in layers:
// ground (baked once), flood water, world, actors, particles, then
// darkness with holes of light cut into it, so the night is real and
// the lantern is the only warm thing in it.
import { WORLD_W, WORLD_H, ISLAND, TOWER, daylight, isNight, floodDepth } from './marsh.js';

let groundCache = null;
let groundSeed = -1;
let darkOverlay = null;

function rounded(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function bakeGround(G) {
  const c = document.createElement('canvas');
  c.width = WORLD_W; c.height = WORLD_H;
  const g = c.getContext('2d');
  const rng = G.groundRng;
  // Sea bed first, then the island rises out of it.
  const sea = g.createRadialGradient(900, 650, 200, 900, 650, 1100);
  sea.addColorStop(0, '#1d4250');
  sea.addColorStop(1, '#0e2027');
  g.fillStyle = sea;
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  // Island: mud, then grass toward the tower mound.
  g.fillStyle = '#5d4f38';
  rounded(g, ISLAND.x, ISLAND.y, ISLAND.w, ISLAND.h, 90);
  g.fill();
  const grass = g.createRadialGradient(TOWER.x, TOWER.y, 60, TOWER.x, TOWER.y, 800);
  grass.addColorStop(0, '#6f7d43');
  grass.addColorStop(0.6, '#5c6b3a');
  grass.addColorStop(1, '#4c5a33');
  g.fillStyle = grass;
  rounded(g, ISLAND.x + 26, ISLAND.y + 26, ISLAND.w - 52, ISLAND.h - 52, 70);
  g.fill();
  // Mud flats ring the grass.
  g.fillStyle = 'rgba(122, 98, 66, 0.55)';
  for (let i = 0; i < 90; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(0.42, 0.5);
    const x = TOWER.x + Math.cos(a) * ISLAND.w * r;
    const y = TOWER.y + Math.sin(a) * ISLAND.h * r * 0.72;
    g.beginPath();
    g.ellipse(x, y, rng.range(30, 90), rng.range(14, 34), a, 0, Math.PI * 2);
    g.fill();
  }
  // Tide pools, still water even at low tide.
  for (const pool of G.marsh.pools) {
    g.fillStyle = '#2c5a66';
    g.beginPath();
    g.ellipse(pool.x, pool.y, pool.r, pool.r * 0.62, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(190, 225, 225, 0.18)';
    g.beginPath();
    g.ellipse(pool.x - pool.r * 0.2, pool.y - pool.r * 0.2, pool.r * 0.5, pool.r * 0.28, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Scattered stones.
  for (const rock of G.marsh.stones) {
    g.fillStyle = '#7d8387';
    g.beginPath();
    g.ellipse(rock.x, rock.y, rock.r, rock.r * 0.7, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.beginPath();
    g.ellipse(rock.x - rock.r * 0.25, rock.y - rock.r * 0.3, rock.r * 0.45, rock.r * 0.28, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Grass tufts, three greens, leaning with the wind.
  for (const t of G.marsh.grass) {
    g.strokeStyle = ['#7d9150', '#93a75e', '#67793f'][t.shade];
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(t.x, t.y);
    g.quadraticCurveTo(t.x + t.lean * 8, t.y - 9 * t.s, t.x + t.lean * 14, t.y - 16 * t.s);
    g.moveTo(t.x + 3, t.y);
    g.quadraticCurveTo(t.x + 3 + t.lean * 8, t.y - 8 * t.s, t.x + 6 + t.lean * 12, t.y - 13 * t.s);
    g.moveTo(t.x - 3, t.y);
    g.quadraticCurveTo(t.x - 3 + t.lean * 8, t.y - 7 * t.s, t.x - 6 + t.lean * 10, t.y - 12 * t.s);
    g.stroke();
  }
  // The mound: pale stone, the tower's broken ring.
  g.fillStyle = '#8a7d63';
  g.beginPath();
  g.ellipse(TOWER.x, TOWER.y, TOWER.r, TOWER.r * 0.72, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#6e6248';
  g.beginPath();
  g.ellipse(TOWER.x, TOWER.y, TOWER.r * 0.72, TOWER.r * 0.5, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#3d3a33';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(TOWER.x, TOWER.y - 30, 46, Math.PI * 0.15, Math.PI * 1.15);
  g.stroke();
  g.strokeStyle = '#57534a';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(TOWER.x, TOWER.y - 30, 46, Math.PI * 1.3, Math.PI * 1.85);
  g.stroke();
  groundCache = c;
  groundSeed = G.marsh.seed;
}

function drawNode(G, ctx, n, time) {
  const bob = Math.sin(time * 2 + n.bob) * 2;
  ctx.save();
  ctx.translate(n.x, n.y + bob);
  if (n.amount <= 0) {
    // A picked-over node: stumps and trampled reeds, growing back.
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#4c5a33';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (n.kind === 'wood') {
    ctx.fillStyle = '#8a6a3e';
    ctx.save(); ctx.rotate(0.5); ctx.fillRect(-16, -5, 32, 10); ctx.restore();
    ctx.save(); ctx.rotate(-0.3); ctx.fillRect(-13, -3, 26, 8); ctx.restore();
    ctx.fillStyle = '#b98a4e';
    ctx.beginPath(); ctx.arc(15, -2, 4, 0, Math.PI * 2); ctx.arc(-14, 3, 4, 0, Math.PI * 2); ctx.fill();
  } else if (n.kind === 'reed') {
    ctx.strokeStyle = '#d9c27a';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6, 4);
      ctx.quadraticCurveTo(i * 6 + 4, -12, i * 7, -24 - Math.abs(i) * -2);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6a3e';
    ctx.beginPath(); ctx.arc(0, -26, 3, 0, Math.PI * 2); ctx.fill();
  } else if (n.kind === 'stone') {
    ctx.fillStyle = '#9aa3a8';
    ctx.beginPath();
    ctx.moveTo(-12, 6); ctx.lineTo(-8, -10); ctx.lineTo(4, -13); ctx.lineTo(13, -2); ctx.lineTo(10, 7);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(4, -13); ctx.lineTo(2, -4); ctx.lineTo(-6, -2); ctx.closePath(); ctx.fill();
  } else {
    // Shellfish in the shallows: pale shells half-buried in wet sand.
    ctx.fillStyle = '#e8b7c4';
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 9, Math.sin(a) * 6, 6, 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#c98a9a';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.stroke();
  }
  // A count ring only when the keeper is close enough to read it:
  // numbers over every node in the marsh were visual noise.
  const pdx = G.keeper.x - n.x, pdy = G.keeper.y - n.y;
  const near = pdx * pdx + pdy * pdy < 170 * 170 || G.keeper.gatherTarget === n;
  if (near) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(n.amount), 0, -30);
  }
  ctx.restore();
}

function drawBuilt(G, ctx, s, time) {
  if (s.kind === 'campfire') {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = '#7d8387';
    ctx.beginPath(); ctx.ellipse(0, 4, 20, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a3e';
    ctx.save(); ctx.rotate(0.6); ctx.fillRect(-14, -2, 28, 5); ctx.restore();
    ctx.save(); ctx.rotate(-0.5); ctx.fillRect(-14, -2, 28, 5); ctx.restore();
    if (s.lit) {
      const fl = 1 + Math.sin(time * 9) * 0.12 + Math.sin(time * 23) * 0.06;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(0, -26 * fl);
      ctx.quadraticCurveTo(10, -10, 6, 0);
      ctx.quadraticCurveTo(0, -4, -6, 0);
      ctx.quadraticCurveTo(-10, -10, 0, -26 * fl);
      ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.moveTo(0, -16 * fl);
      ctx.quadraticCurveTo(6, -6, 3, 0);
      ctx.quadraticCurveTo(0, -2, -3, 0);
      ctx.quadraticCurveTo(-6, -6, 0, -16 * fl);
      ctx.fill();
    } else {
      ctx.fillStyle = '#b8ab8d';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('cold ashes', 0, -22);
    }
    ctx.restore();
  } else {
    // The signal beacon: a cairn of stone and wood on the mound.
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = '#6e6248';
    ctx.beginPath(); ctx.ellipse(0, 6, 34, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a3e';
    ctx.fillRect(-4, -34, 8, 40);
    ctx.save(); ctx.rotate(0.7); ctx.fillRect(-16, -18, 30, 6); ctx.restore();
    ctx.save(); ctx.rotate(-0.7); ctx.fillRect(-14, -18, 30, 6); ctx.restore();
    if (s.lit) {
      const fl = 1 + Math.sin(time * 7) * 0.15;
      ctx.fillStyle = '#ffcf5e';
      ctx.beginPath();
      ctx.moveTo(0, -84 * fl);
      ctx.quadraticCurveTo(20, -46, 12, -32);
      ctx.quadraticCurveTo(0, -36, -12, -32);
      ctx.quadraticCurveTo(-20, -46, 0, -84 * fl);
      ctx.fill();
      // The beam: a column of light the rescue boat can see.
      const beam = ctx.createLinearGradient(0, -80, 0, -460);
      beam.addColorStop(0, 'rgba(255, 220, 120, 0.65)');
      beam.addColorStop(1, 'rgba(255, 220, 120, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(-15, -460, 30, 380);
    } else {
      ctx.fillStyle = '#d9c27a';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('unlit', 0, -44);
    }
    ctx.restore();
  }
}

function drawWisp(ctx, w, time) {
  const alpha = w.dying > 0 ? Math.max(0, w.dying / 0.8) : 0.9;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(w.x, w.y + Math.sin(time * 3 + w.wobble) * 4);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, w.r + 12);
  g.addColorStop(0, 'rgba(205, 190, 255, 0.95)');
  g.addColorStop(0.5, 'rgba(150, 130, 230, 0.55)');
  g.addColorStop(1, 'rgba(150, 130, 230, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, w.r + 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#efe9ff';
  ctx.beginPath(); ctx.arc(-4, -3, 3.2, 0, Math.PI * 2); ctx.arc(5, -3, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241a4d';
  ctx.beginPath(); ctx.arc(-4, -3, 1.4, 0, Math.PI * 2); ctx.arc(5, -3, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawKeeper(G, ctx, time) {
  const k = G.keeper;
  const sq = k.squash > 0 ? 1 + Math.sin(k.squash * Math.PI) * 0.12 : 1;
  ctx.save();
  ctx.translate(k.x, k.y);
  // Shadow: the one grounding mark, so the keeper never floats.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 13, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  const sway = k.moving ? Math.sin(k.step) * 0.08 : 0;
  ctx.rotate(sway);
  ctx.scale(sq, sq);
  // Cloak: amber, the warmest shape on the marsh.
  ctx.fillStyle = '#e8a33d';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(13, -6, 14, 10);
  ctx.quadraticCurveTo(0, 15, -14, 10);
  ctx.quadraticCurveTo(-13, -6, 0, -16);
  ctx.fill();
  ctx.fillStyle = '#c9832a';
  ctx.fillRect(-14, 8, 28, 4);
  // Hood and face.
  ctx.fillStyle = '#b97a24';
  ctx.beginPath(); ctx.arc(0, -14, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4d9a8';
  ctx.beginPath(); ctx.arc(Math.cos(k.face) * 2, -14 + Math.sin(k.face) * 2, 5.5, 0, Math.PI * 2); ctx.fill();
  // The lantern, swinging from her hand.
  const lx = Math.cos(k.face) * 15 + Math.sin(time * 2.4) * 2;
  const ly = 2 + Math.cos(time * 2.4) * 2;
  ctx.strokeStyle = '#6b4a1e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(Math.cos(k.face) * 8, -2); ctx.lineTo(lx, ly - 4); ctx.stroke();
  ctx.fillStyle = '#3a2c14';
  ctx.fillRect(lx - 4, ly - 5, 8, 10);
  ctx.fillStyle = k.torchLit ? '#ffd76a' : '#8a7d63';
  ctx.fillRect(lx - 2.5, ly - 3, 5, 6);
  ctx.restore();
  // Hurt flash ring — skipped in calm mode.
  if (k.hurtFlash > 0 && !G.calm) {
    ctx.save();
    ctx.globalAlpha = k.hurtFlash * 0.5;
    ctx.strokeStyle = '#ff5a4e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(k.x, k.y, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawBoat(ctx, x, y, time) {
  // The rescue boat, small on the water, coming through the fog.
  const bob = Math.sin(time * 1.4) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = '#2c2118';
  ctx.beginPath();
  ctx.moveTo(-34, 0); ctx.lineTo(34, 0); ctx.lineTo(24, 10); ctx.lineTo(-24, 10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2c2118';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(0, -8); ctx.lineTo(24, -8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(0, -2, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawParticles(G, ctx) {
  for (const pt of G.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (pt.life / pt.max), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const f of G.floats) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

export function drawWorld(G, ctx, viewW, viewH) {
  if (!groundCache || groundSeed !== G.marsh.seed) bakeGround(G);
  const time = G.time;
  const light = daylight(G.phase);
  const night = isNight(G.phase);
  const cam = G.camera;
  ctx.save();
  // Trauma shake: quadratic, so small hits barely move the frame.
  // Calm mode (F, or prefers-reduced-motion) turns it off entirely.
  const sh = G.calm ? 0 : G.trauma * G.trauma * 10;
  const shx = (Math.random() * 2 - 1) * sh;
  const shy = (Math.random() * 2 - 1) * sh;
  // Centre-based zoom: the camera holds the world point at screen centre.
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.cx + shx, -cam.cy + shy);
  ctx.drawImage(groundCache, 0, 0);
  // Flood water over the low ground, rising with the tide.
  const tide = G.tide;
  if (tide > 0.25) {
    ctx.fillStyle = `rgba(38, 96, 110, ${(tide - 0.25) * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(TOWER.x, TOWER.y, ISLAND.w * 0.52, ISLAND.h * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gather prompt ring on the nearest node.
  if (G.keeper.gatherTarget) {
    const n = G.keeper.gatherTarget;
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(n.x, n.y, 30 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
    if (G.keeper.gatherProgress > 0) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 36, -Math.PI / 2, -Math.PI / 2 + G.keeper.gatherProgress * Math.PI * 2);
      ctx.stroke();
    }
  }
  // Y-sorted actors: nodes, structures, wisps, keeper.
  const actors = [];
  for (const n of G.marsh.nodes) actors.push({ y: n.y, draw: () => drawNode(G, ctx, n, time) });
  for (const s of G.built) actors.push({ y: s.y, draw: () => drawBuilt(G, ctx, s, time) });
  for (const w of G.wisps) actors.push({ y: w.y, draw: () => drawWisp(ctx, w, time) });
  actors.push({ y: G.keeper.y, draw: () => drawKeeper(G, ctx, time) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();
  drawParticles(G, ctx);
  // The boat, once the beacon burns: it crosses the southern sea
  // toward the mound, arriving as the win screen settles.
  if (G.state === 'win') {
    const progress = Math.min(1, (G.time - G.overAt) / 5);
    const bx = 900;
    const by = 1160 - progress * 160;
    drawBoat(ctx, bx, by, time);
  }
  // Fireflies at night, drifting over the reeds.
  if (night) {
    for (const f of G.marsh.fireflies) {
      const fx = f.x + Math.sin(time * 0.7 + f.p) * 24;
      const fy = f.y + Math.cos(time * 0.5 + f.p) * 16;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.6 + f.p * 3));
      ctx.save();
      ctx.globalAlpha = tw * 0.9;
      ctx.fillStyle = '#ffe9a3';
      ctx.beginPath(); ctx.arc(fx, fy, 2.2 * f.s, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
  // Night darkness, with light cut out around every flame.
  // The overlay canvas is kept and reused: one allocation, not one a frame.
  if (light < 0.95) {
    const toScreenX = (wx) => (wx - cam.cx) * cam.zoom + viewW / 2;
    const toScreenY = (wy) => (wy - cam.cy) * cam.zoom + viewH / 2;
    if (!darkOverlay || darkOverlay.width !== viewW || darkOverlay.height !== viewH) {
      darkOverlay = document.createElement('canvas');
      darkOverlay.width = viewW; darkOverlay.height = viewH;
    }
    const og = darkOverlay.getContext('2d');
    og.clearRect(0, 0, viewW, viewH);
    og.globalCompositeOperation = 'source-over';
    og.fillStyle = `rgba(8, 12, 38, ${(0.95 - light) * 0.82})`;
    og.fillRect(0, 0, viewW, viewH);
    og.globalCompositeOperation = 'destination-out';
    const cut = (x, y, r) => {
      const g2 = og.createRadialGradient(x, y, 4, x, y, r);
      g2.addColorStop(0, 'rgba(0,0,0,1)');
      g2.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      og.fillStyle = g2;
      og.beginPath(); og.arc(x, y, r, 0, Math.PI * 2); og.fill();
    };
    const px = toScreenX(G.keeper.x);
    const py = toScreenY(G.keeper.y);
    cut(px, py, G.keeper.torchLit ? 210 : 120);
    for (const s of G.built) {
      if (!s.lit) continue;
      cut(toScreenX(s.x), toScreenY(s.y), s.kind === 'beacon' ? 380 : 230);
    }
    ctx.drawImage(darkOverlay, 0, 0);
    // Warm tint inside the light, so the dark reads cold and the fire warm.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const warm = ctx.createRadialGradient(px, py, 10, px, py, G.keeper.torchLit ? 200 : 110);
    warm.addColorStop(0, 'rgba(255, 180, 80, 0.10)');
    warm.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  }
}
