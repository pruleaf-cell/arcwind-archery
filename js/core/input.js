import { clamp } from '../config.js';

export function createInputController(canvas, { width, height }) {
  const state = {
    aimX: width * 0.45,
    aimY: height * 0.42,
    keys: new Set(),
    keyboardSpeed: 560,
  };

  let enabled = true;
  let actionHandler = () => {};
  let activePointerId = null;
  let keyboardCharging = false;

  function toCanvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (width / rect.width),
      y: (clientY - rect.top) * (height / rect.height),
    };
  }

  function updateAimFromClient(clientX, clientY) {
    const point = toCanvasPoint(clientX, clientY);
    state.aimX = clamp(point.x, 120, width - 20);
    state.aimY = clamp(point.y, 20, height - 20);
  }

  function emit(action) {
    if (!enabled) {
      return;
    }
    actionHandler(action);
  }

  function onPointerMove(event) {
    if (!enabled) {
      return;
    }
    updateAimFromClient(event.clientX, event.clientY);
  }

  function onPointerDown(event) {
    if (!enabled) {
      return;
    }
    activePointerId = event.pointerId;
    updateAimFromClient(event.clientX, event.clientY);
    emit({ type: 'charge_start', source: 'pointer' });
  }

  function onPointerUp(event) {
    if (!enabled) {
      return;
    }
    if (activePointerId !== null && event.pointerId !== activePointerId) {
      return;
    }
    activePointerId = null;
    emit({ type: 'charge_release', source: 'pointer' });
  }

  function onPointerCancel(event) {
    if (activePointerId !== null && event.pointerId === activePointerId) {
      activePointerId = null;
      emit({ type: 'charge_release', source: 'pointer' });
    }
  }

  function onKeyDown(event) {
    if (!enabled) {
      return;
    }

    const code = event.code;

    if (code === 'Space') {
      event.preventDefault();
      if (!keyboardCharging) {
        keyboardCharging = true;
        emit({ type: 'charge_start', source: 'keyboard' });
      }
      return;
    }

    if (code === 'Escape') {
      emit({ type: 'toggle_pause' });
      return;
    }

    if (code === 'Enter') {
      emit({ type: 'confirm' });
      return;
    }

    if (code.startsWith('Arrow') || code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD') {
      state.keys.add(code);
    }
  }

  function onKeyUp(event) {
    if (!enabled) {
      return;
    }

    const code = event.code;

    if (code === 'Space') {
      event.preventDefault();
      if (keyboardCharging) {
        keyboardCharging = false;
        emit({ type: 'charge_release', source: 'keyboard' });
      }
      return;
    }

    state.keys.delete(code);
  }

  function update(dt) {
    let dx = 0;
    let dy = 0;

    if (state.keys.has('ArrowRight') || state.keys.has('KeyD')) {
      dx += 1;
    }
    if (state.keys.has('ArrowLeft') || state.keys.has('KeyA')) {
      dx -= 1;
    }
    if (state.keys.has('ArrowUp') || state.keys.has('KeyW')) {
      dy -= 1;
    }
    if (state.keys.has('ArrowDown') || state.keys.has('KeyS')) {
      dy += 1;
    }

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy) || 1;
      state.aimX = clamp(state.aimX + (dx / len) * state.keyboardSpeed * dt, 120, width - 20);
      state.aimY = clamp(state.aimY + (dy / len) * state.keyboardSpeed * dt, 20, height - 20);
    }
  }

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    get state() {
      return state;
    },
    setEnabled(value) {
      enabled = Boolean(value);
      if (!enabled) {
        state.keys.clear();
      }
    },
    onAction(handler) {
      actionHandler = typeof handler === 'function' ? handler : () => {};
    },
    update,
    destroy() {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
