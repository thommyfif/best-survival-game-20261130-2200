// hud.js — the HUD and the screens, drawn in the same art as the world:
// hand-set type, amber on dark slate, every number the keeper needs —
// health, hunger, the day and the tide, what she carries, what she can
// build — and nothing she does not.
import { ITEM_NAMES, ITEM_COLORS } from './keeper.js';
import { RECIPES } from './recipes.js';
import { isNight, isDusk, tideWord } from './marsh.js';

const INK = '#f2ead8';
const DIM = '#b8ab8d';
const PANEL = 'rgba(16, 22, 26, 0.78)';
const AMBER = '#e8a33d';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 163, 61, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * frac), h - 2);
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = INK;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function dayLabel(G) {
  if (isNight(G.phase)) return 'Night';
  if (isDusk(G.phase)) return 'Dusk';
  if (G.phase >= 0.92) return 'Dawn';
  return 'Day';
}

export function drawHud(G, ctx, viewW, viewH) {
  const k = G.keeper;
  const pad = 14;
  // Narrow screens (phones) get a tighter layout: shorter labels, no
  // canvas craft bar (the on-screen buttons serve that role there).
  const narrow = viewW < 640;
  // Top-left: health and hunger.
  const vitW = narrow ? 168 : 240;
  panel(ctx, pad, pad, vitW, 64);
  bar(ctx, pad + 10, pad + 10, vitW - 20, 18, k.hp / k.maxHp, k.hp < 30 ? '#e05a4e' : '#7fb069', '♥ ' + Math.ceil(k.hp));
  bar(ctx, pad + 10, pad + 36, vitW - 20, 18, k.hunger / k.maxHunger, k.hunger < 30 ? '#e08a4e' : '#d9b45e', '◐ ' + Math.ceil(k.hunger));
  // Top-right: day, time of day, tide. The panel is sized to the longest
  // of its two lines, measured, so nothing is ever clipped at the edge.
  const dayText = `Day ${G.day} · ${dayLabel(G)}`;
  const tideText = `${tideWord(G.tide)} · Torch ${k.torchLit ? Math.ceil(k.torch) + 's' : '—'}`;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const dayW = ctx.measureText(dayText).width;
  ctx.font = '13px system-ui, sans-serif';
  const tideW = ctx.measureText(tideText).width;
  const panelW = Math.max(dayW, tideW) + 24;
  panel(ctx, viewW - pad - panelW, pad, panelW, 64);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(dayText, viewW - pad - panelW + 12, pad + 24);
  ctx.fillStyle = k.torchLit ? '#ffd76a' : DIM;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(tideText, viewW - pad - panelW + 12, pad + 46);
  // Bottom: inventory, four slots, laid out from measured text so no
  // two items ever print over each other. On a narrow screen the four
  // slots become a 2x2 grid in a full-width panel, and the canvas craft
  // bar is skipped — the on-screen buttons serve that role there.
  const shortNames = { wood: 'Wood', reed: 'Reed', stone: 'Stone', food: 'Shell' };
  if (narrow) {
    const keys4 = ['wood', 'reed', 'stone', 'food'];
    const gridW = viewW - 2 * pad;
    const gridH = 64;
    panel(ctx, pad, viewH - pad - gridH, gridW, gridH);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    for (let i = 0; i < 4; i++) {
      const key = keys4[i];
      const col = i % 2, row = Math.floor(i / 2);
      const cx0 = pad + 12 + col * (gridW / 2);
      const cy0 = viewH - pad - gridH + 20 + row * 26;
      ctx.fillStyle = ITEM_COLORS[key];
      ctx.beginPath(); ctx.arc(cx0 + 6, cy0 - 4, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillText(`${shortNames[key]} ${G.pack[key]}`, cx0 + 16, cy0);
    }
  } else {
    ctx.font = 'bold 13px system-ui, sans-serif';
    let invW = 24;
    const invItems = ['wood', 'reed', 'stone', 'food'].map((key) => {
      const label = `${ITEM_NAMES[key]} ${G.pack[key]}`;
      const w = ctx.measureText(label).width + 22;
      invW += w + 8;
      return { key, label, w };
    });
    panel(ctx, pad, viewH - pad - 52, invW, 52);
    let ix = pad + 12;
    for (const item of invItems) {
      ctx.fillStyle = ITEM_COLORS[item.key];
      ctx.beginPath(); ctx.arc(ix + 6, viewH - pad - 26, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(item.label, ix + 16, viewH - pad - 21);
      ix += item.w + 8;
    }
    // Bottom-right: craft bar, keys 1-4, measured the same way.
    ctx.font = 'bold 12px system-ui, sans-serif';
    let craftW = 24;
    const craftItems = RECIPES.map((r) => {
      const keyW = ctx.measureText(`[${r.key}]`).width;
      const nameW = ctx.measureText(r.name).width;
      const w = Math.max(keyW, nameW) + 12;
      craftW += w;
      return { r, w };
    });
    panel(ctx, viewW - pad - craftW, viewH - pad - 52, craftW, 52);
    let cx = viewW - pad - craftW + 12;
    for (const item of craftItems) {
      const ok = item.r.can(G);
      ctx.fillStyle = ok ? AMBER : '#6b6355';
      ctx.textAlign = 'left';
      ctx.fillText(`[${item.r.key}]`, cx, viewH - pad - 34);
      ctx.fillStyle = ok ? INK : DIM;
      ctx.fillText(item.r.name, cx, viewH - pad - 16);
      cx += item.w;
    }
  }
  // Score, small, under the day panel — dropped below the Sound and
  // Calm buttons so it never shares a line with either.
  ctx.fillStyle = DIM;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Score ${Math.floor(G.score)} · Best ${Math.floor(G.best)}`, viewW - pad, pad + 178);
  // Objective line, top centre: the one sentence that tells her what to do.
  const objective = G.built.some((s) => s.kind === 'beacon' && s.lit)
    ? 'The beacon burns — the boat is coming.'
    : G.built.some((s) => s.kind === 'beacon')
      ? 'The beacon stands. Light it at night — stand close and press 4.'
      : 'Gather wood, reed and stone. Raise the beacon on the tower mound.';
  ctx.font = '13px system-ui, sans-serif';
  const ow = ctx.measureText(objective).width;
  if (ow < viewW - 560) {
    ctx.fillStyle = 'rgba(16, 22, 26, 0.6)';
    ctx.fillRect((viewW - ow) / 2 - 10, pad + 6, ow + 20, 22);
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(objective, viewW / 2, pad + 22);
  }
  // Gather hint when a node is in reach. On a narrow screen it sits
  // above the on-screen buttons instead of behind them, and says less.
  if (G.keeper.gatherTarget && G.state === 'playing') {
    ctx.fillStyle = INK;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const hint = narrow ? 'Tap GATHER to take it' : 'Press E — or tap GATHER — to take it';
    ctx.fillText(hint, viewW / 2, narrow ? viewH - pad - 158 : viewH - pad - 66);
  }
  // Calm-mode note, bottom centre, only while it is on.
  if (G.calm) {
    ctx.fillStyle = DIM;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const note = narrow ? 'Calm mode on (F)' : 'Calm mode: shake and flash off (F to change)';
    ctx.fillText(note, viewW / 2, narrow ? viewH - pad - 136 : viewH - pad - 66);
  }
}

function centreText(ctx, viewW, y, text, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, viewW / 2, y);
}

export function drawStart(G, ctx, viewW, viewH) {
  ctx.fillStyle = 'rgba(8, 14, 20, 0.62)';
  ctx.fillRect(0, 0, viewW, viewH);
  const narrow = viewW < 640;
  const titleSize = narrow ? 40 : 54;
  const subSize = narrow ? 17 : 21;
  const lineSize = narrow ? 13 : 15;
  centreText(ctx, viewW, viewH * 0.30, 'TIDEKEEPER', `bold ${titleSize}px Georgia, serif`, '#ffd76a');
  centreText(ctx, viewW, viewH * 0.30 + 34, 'Lantern of the Saltmarsh', `italic ${subSize}px Georgia, serif`, INK);
  centreText(ctx, viewW, viewH * 0.30 + 78, 'The tide is coming in. The wisps come with the dark.', '16px system-ui, sans-serif', DIM);
  centreText(ctx, viewW, viewH * 0.30 + 104, 'Gather. Craft light. Raise the beacon on the old tower — and go home.', '16px system-ui, sans-serif', DIM);
  const y0 = viewH * 0.52;
  if (narrow) {
    centreText(ctx, viewW, y0, 'WASD / arrows — walk · drag — walk', `${lineSize}px system-ui, sans-serif`, INK);
    centreText(ctx, viewW, y0 + 24, 'E — gather · 1 torch · 2 campfire', `${lineSize}px system-ui, sans-serif`, INK);
    centreText(ctx, viewW, y0 + 48, '3 cook · 4 beacon · M — sound · F — calm', `${lineSize}px system-ui, sans-serif`, INK);
    centreText(ctx, viewW, y0 + 74, 'Survive the nights. Light the beacon at night to win.', `${lineSize}px system-ui, sans-serif`, '#ffe9b0');
    if (G.best > 0) centreText(ctx, viewW, y0 + 102, `Best score: ${G.best}`, 'bold 15px system-ui, sans-serif', AMBER);
  } else {
    centreText(ctx, viewW, y0, 'WASD / arrows — walk · drag — walk (touch)', `${lineSize}px system-ui, sans-serif`, INK);
    centreText(ctx, viewW, y0 + 26, 'E — gather · 1 torch · 2 campfire · 3 cook · 4 beacon · M — sound · F — calm', `${lineSize}px system-ui, sans-serif`, INK);
    centreText(ctx, viewW, y0 + 52, 'Survive the nights. Light the beacon at night to win.', `${lineSize}px system-ui, sans-serif`, '#ffe9b0');
    if (G.best > 0) centreText(ctx, viewW, y0 + 84, `Best score: ${G.best}`, 'bold 15px system-ui, sans-serif', AMBER);
  }
  const pulse = 0.65 + 0.35 * Math.sin(G.time * 3);
  ctx.globalAlpha = pulse;
  centreText(ctx, viewW, viewH * 0.78, 'Press Space or tap to begin', 'bold 18px system-ui, sans-serif', '#ffffff');
  ctx.globalAlpha = 1;
}

export function drawEnd(G, ctx, viewW, viewH, won) {
  ctx.fillStyle = won ? 'rgba(20, 34, 16, 0.66)' : 'rgba(20, 10, 12, 0.68)';
  ctx.fillRect(0, 0, viewW, viewH);
  const narrow = viewW < 640;
  const title = won ? 'THE BOAT CAME' : 'THE MARSH KEEPS HER';
  const sub = won
    ? 'The beacon burned all night, and at dawn a boat came through the fog.'
    : 'The light went out, and the marsh took the keeper.';
  centreText(ctx, viewW, viewH * 0.34, title, `bold ${narrow ? 30 : 46}px Georgia, serif`, won ? '#ffd76a' : '#e05a4e');
  if (narrow) {
    const sub2 = won
      ? ['The beacon burned all night,', 'and at dawn a boat came through the fog.']
      : ['The light went out,', 'and the marsh took the keeper.'];
    centreText(ctx, viewW, viewH * 0.34 + 30, sub2[0], 'italic 14px Georgia, serif', INK);
    centreText(ctx, viewW, viewH * 0.34 + 52, sub2[1], 'italic 14px Georgia, serif', INK);
  } else {
    centreText(ctx, viewW, viewH * 0.34 + 34, sub, 'italic 18px Georgia, serif', INK);
  }
  centreText(ctx, viewW, viewH * 0.52, `Days survived: ${G.day} · Gathered: ${G.gathered} · Crafted: ${G.crafted}`, '16px system-ui, sans-serif', INK);
  centreText(ctx, viewW, viewH * 0.52 + 30, `Score: ${Math.floor(G.score)}`, 'bold 22px system-ui, sans-serif', AMBER);
  if (G.newBest) centreText(ctx, viewW, viewH * 0.52 + 60, 'A new best score.', 'bold 15px system-ui, sans-serif', '#ffd76a');
  const pulse = 0.65 + 0.35 * Math.sin(G.time * 3);
  ctx.globalAlpha = pulse;
  centreText(ctx, viewW, viewH * 0.74, 'Press Space or tap to keep again', 'bold 18px system-ui, sans-serif', '#ffffff');
  ctx.globalAlpha = 1;
}
