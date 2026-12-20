// Kurir Senja — input. Keyboard (WASD + arrows) is the primary stick;
// the mouse steers too: hold the pointer left or right of centre and the
// plane banks that way, up or down to climb or sink. Touch drag works the
// same as the mouse. Keys are edge-triggered where the game needs one press.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    mouseX: 0.5, mouseY: 0.5, mouseDown: false,
    touchX: 0.5, touchY: 0.5, touchDown: false,
    pressed: new Set(),   // keys pressed since last poll, consumed by game
  };

  const down = (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    state.pressed.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  };
  const up = (e) => keys.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => keys.clear());

  const track = (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - r.left) / r.width;
    state.mouseY = (e.clientY - r.top) / r.height;
  };
  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (e) => { state.mouseDown = true; track(e); });
  window.addEventListener('mouseup', () => { state.mouseDown = false; });
  canvas.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    const r = canvas.getBoundingClientRect();
    state.touchX = (t.clientX - r.left) / r.width;
    state.touchY = (t.clientY - r.top) / r.height;
    state.touchDown = true;
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    const r = canvas.getBoundingClientRect();
    state.touchX = (t.clientX - r.left) / r.width;
    state.touchY = (t.clientY - r.top) / r.height;
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', () => { state.touchDown = false; });

  // Stick in -1..1 per axis, keyboard first, mouse/touch while held.
  function stick() {
    let turn = 0, climb = 0, throttle = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) turn -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) turn += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) climb += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) climb -= 1;
    if (keys.has('KeyQ')) throttle -= 1;
    if (keys.has('KeyE')) throttle += 1;
    if (state.mouseDown) {
      turn += clamp((state.mouseX - 0.5) * 3, -1, 1);
      climb += clamp((0.5 - state.mouseY) * 3, -1, 1);
    }
    if (state.touchDown) {
      turn += clamp((state.touchX - 0.5) * 3, -1, 1);
      climb += clamp((0.5 - state.touchY) * 3, -1, 1);
    }
    return {
      turn: clamp(turn, -1, 1),
      climb: clamp(climb, -1, 1),
      throttle: clamp(throttle, -1, 1),
      brake: keys.has('Space'),
    };
  }

  function wasPressed(code) {
    if (state.pressed.has(code)) { state.pressed.delete(code); return true; }
    return false;
  }

  function consumePressed() { state.pressed.clear(); }

  return { keys, state, stick, wasPressed, consumePressed };
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
