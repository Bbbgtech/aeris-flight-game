// AERIS input: keyboard and mouse. Arrows or WASD fly the plane, Q/E rudder, R/F or the
// mouse wheel work the throttle, Space brakes on the ground, P or Escape pauses, M mutes.
// Clicking the canvas locks the pointer so the mouse flies like a stick.
export function createInput(canvas, callbacks) {
  const keys = new Set();
  const state = {
    pitch: 0, // -1..1, pull up positive
    roll: 0, // -1..1, right positive
    throttle: 0, // -1..1 change per second
    yaw: 0,
    brake: false,
    mousePitch: 0,
    mouseRoll: 0,
    pointerLocked: false,
  };

  function keyDown(e) {
    if (e.repeat) return;
    keys.add(e.code);
    if (callbacks.onKey) callbacks.onKey(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  }
  function keyUp(e) {
    keys.delete(e.code);
  }

  function refresh() {
    const up = keys.has('ArrowUp') || keys.has('KeyW');
    const down = keys.has('ArrowDown') || keys.has('KeyS');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    const q = keys.has('KeyQ');
    const e = keys.has('KeyE');
    const throttleUp = keys.has('KeyR') || keys.has('ShiftLeft') || keys.has('ShiftRight');
    const throttleDown = keys.has('KeyF') || keys.has('ControlLeft') || keys.has('ControlRight');
    state.pitch = (up ? 1 : 0) - (down ? 1 : 0) + state.mousePitch;
    state.roll = (right ? 1 : 0) - (left ? 1 : 0) + state.mouseRoll;
    state.yaw = (e ? 1 : 0) - (q ? 1 : 0);
    state.throttle = (throttleUp ? 1 : 0) - (throttleDown ? 1 : 0);
    state.brake = keys.has('Space');
    state.pitch = Math.max(-1, Math.min(1, state.pitch));
    state.roll = Math.max(-1, Math.min(1, state.roll));
  }

  function onMouseMove(e) {
    if (!state.pointerLocked) return;
    // The mouse is a stick: offset from centre, eased back by the game loop.
    state.mouseRoll = Math.max(-1, Math.min(1, state.mouseRoll + e.movementX * 0.004));
    state.mousePitch = Math.max(-1, Math.min(1, state.mousePitch - e.movementY * 0.004));
  }
  function onMouseDown() {
    if (callbacks.onCanvasClick) callbacks.onCanvasClick();
  }
  function onWheel(e) {
    e.preventDefault();
    if (callbacks.onWheel) callbacks.onWheel(e.deltaY < 0 ? 1 : -1);
  }
  function onPointerLockChange() {
    state.pointerLocked = document.pointerLockElement === canvas;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  return {
    state,
    refresh,
    /** Ease the mouse stick back toward centre when the pilot lets go. */
    decayMouse(dt) {
      const k = Math.max(0, 1 - dt * 1.6);
      state.mousePitch *= k;
      state.mouseRoll *= k;
    },
    lockPointer() {
      if (canvas.requestPointerLock) canvas.requestPointerLock();
    },
    unlockPointer() {
      if (document.pointerLockElement) document.exitPointerLock();
    },
    dispose() {
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('wheel', onWheel);
    },
  };
}
