// controls.js — one verb, every device: move.
// Keyboard (WASD + arrows), mouse drag and touch drag share one path:
// a drag vector that steers the keeper. Buttons and keys share the
// action path too, so the game never needs a keyboard on a phone.
export function bindControls(G, canvas, actions) {
  const keys = new Set();
  G.keys = keys;

  const isMoveKey = (code) => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code);

  window.addEventListener('keydown', (e) => {
    if (isMoveKey(e.code) || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    // A focused button already answers Space/Enter with a click; do not
    // also fire the game's confirm action underneath it.
    const onButton = document.activeElement && document.activeElement.tagName === 'BUTTON';
    if (onButton && (e.code === 'Space' || e.code === 'Enter')) return;
    if (e.code === 'KeyM') actions.toggleMute();
    if (e.code === 'KeyE') actions.gather();
    if (e.code === 'KeyF') actions.toggleCalm();
    if (e.code === 'Digit1') actions.craft('torch');
    if (e.code === 'Digit2') actions.craft('campfire');
    if (e.code === 'Digit3') actions.craft('meal');
    if (e.code === 'Digit4') actions.craft('beacon');
    if (e.code === 'Space' || e.code === 'Enter') actions.confirm();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  // Drag to move: press anywhere on the marsh, drag, the keeper follows.
  let drag = null; // {id, sx, sy, dx, dy}
  const beginDrag = (e) => {
    const r = canvas.getBoundingClientRect();
    drag = { id: e.pointerId, sx: e.clientX - r.left, sy: e.clientY - r.top, dx: 0, dy: 0 };
    G.drag = drag;
  };
  const moveDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const r = canvas.getBoundingClientRect();
    drag.dx = (e.clientX - r.left) - drag.sx;
    drag.dy = (e.clientY - r.top) - drag.sy;
  };
  const endDrag = (e) => {
    if (drag && e.pointerId === drag.id) { drag = null; G.drag = null; }
  };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (G.state === 'playing') beginDrag(e);
    else actions.confirm();
  });
  canvas.addEventListener('pointermove', moveDrag);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Read the current move vector: keys first, drag second, normalized.
export function moveVector(G) {
  const k = G.keys || new Set();
  let x = 0, y = 0;
  if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
  if (x === 0 && y === 0 && G.drag && G.state === 'playing') {
    const d = G.drag;
    const len = Math.hypot(d.dx, d.dy);
    if (len > 14) { x = d.dx / len; y = d.dy / len; }
  }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y };
}
