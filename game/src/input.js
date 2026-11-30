// Mouse and keyboard: place precisely with grid snap, pan nothing (the whole
// yard fits on screen), pause with Space, mute with M, rotate with R.
import { FIELD } from './config.js';

/** Fresh input state: pointer in yard coordinates, keys held, buttons pressed. */
export function createInput() {
  return {
    mouseX: FIELD.width / 2,
    mouseY: 300,
    mouseDown: false,
    mouseButton: 0,
    keys: new Set(),
  };
}

/** Convert a pointer event's client position into yard coordinates. */
export function toYard(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const ox = (rect.width - FIELD.width * scale) / 2;
  const oy = (rect.height - FIELD.height * scale) / 2;
  return {
    x: (clientX - rect.left - ox) / scale,
    y: (clientY - rect.top - oy) / scale,
  };
}

/**
 * Wire the canvas and window to the game's handlers. Returns an unbind function.
 * Handlers: onPointerDown(x, y, button), onPointerMove(x, y), onPointerUp(x, y),
 * onKey(key) — each receives yard coordinates or the key name.
 */
export function bindInput(canvas, handlers) {
  const down = (e) => {
    const p = toYard(canvas, e.clientX, e.clientY);
    handlers.onPointerDown?.(p.x, p.y, e.button);
    e.preventDefault();
  };
  const move = (e) => {
    const p = toYard(canvas, e.clientX, e.clientY);
    handlers.onPointerMove?.(p.x, p.y);
  };
  const up = (e) => {
    const p = toYard(canvas, e.clientX, e.clientY);
    handlers.onPointerUp?.(p.x, p.y);
  };
  const keyDown = (e) => {
    if (e.repeat) return;
    handlers.onKey?.(e.key);
    if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
  };
  const contextMenu = (e) => e.preventDefault();
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('keydown', keyDown);
  canvas.addEventListener('contextmenu', contextMenu);
  return () => {
    canvas.removeEventListener('pointerdown', down);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('keydown', keyDown);
    canvas.removeEventListener('contextmenu', contextMenu);
  };
}
