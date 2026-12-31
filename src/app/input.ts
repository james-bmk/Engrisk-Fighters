import type { Input } from '../core/hush/engine';
import type { InputFrame } from '../core/combat/types';

type Press = 'attack' | 'heavy' | 'fireball' | 'rising' | 'rush' | 'shield' | 'jump' | 'dodge' | 'ultimate';

const HELD: Record<string, 'left' | 'right' | 'block'> = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyK: 'block',
};
const PRESSED: Record<string, Press> = {
  KeyJ: 'attack', KeyI: 'rising', KeyO: 'rush', KeyP: 'shield', KeyQ: 'fireball', KeyE: 'heavy', KeyL: 'dodge', KeyU: 'ultimate', KeyW: 'jump', ArrowUp: 'jump', Space: 'jump',
};
/** True while the learner is writing, so game keys must not swallow letters. */
export const isTyping = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
/** A press made slightly too early still counts: this many ticks of buffering. */
const BUFFER_TICKS = 10;

/**
 * Keyboard input. Uses physical key codes so Vietnamese input methods do not
 * change the controls. Touch controls can later be a second source of frames.
 */
export function createKeyboardInput() {
  const held = new Set<string>();
  const buffer = new Map<Press, number>();

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e)) return;
    // Space on a focused menu button still presses that button.
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
    if (HELD[e.code]) held.add(e.code);
    const press = PRESSED[e.code];
    if (press && !e.repeat) buffer.set(press, BUFFER_TICKS);
    if (HELD[e.code] || press) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));

  return {
    clear() {
      held.clear();
      buffer.clear();
    },
    frame(canAct: boolean): InputFrame {
      const frame: InputFrame = {};
      for (const code of held) frame[HELD[code]!] = true;
      for (const [press, ttl] of buffer) {
        if (canAct) frame[press] = true;
        if (canAct || ttl <= 1) buffer.delete(press);
        else buffer.set(press, ttl - 1);
      }
      return frame;
    },
  };
}

const WALK: Record<string, [x: number, y: number]> = {
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
};

/** Four-way movement for the village. */
export function createWalkInput() {
  const held = new Set<string>();
  window.addEventListener('keydown', (e) => {
    if (WALK[e.code] && !isTyping(e) && !e.ctrlKey && !e.metaKey && !e.altKey) held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  return {
    clear: () => held.clear(),
    direction() {
      let [x, y] = [0, 0];
      for (const code of held) { x += WALK[code]![0]; y += WALK[code]![1]; }
      return { x: Math.sign(x), y: Math.sign(y) };
    },
  };
}

const HUSH: Record<string, 'attack' | 'dodge' | 'i' | 'o' | 'p' | 'u'> = { KeyJ: 'attack', KeyL: 'dodge', KeyI: 'i', KeyO: 'o', KeyP: 'p', KeyU: 'u' };

/** Walking and fighting seen from above. A press a little too early still counts. */
export function createHushInput() {
  const walk = createWalkInput();
  const buffer = new Map<string, number>();
  let block = false;
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e)) return;
    if (e.code === 'KeyK') block = true;
    const press = HUSH[e.code];
    if (press && !e.repeat) buffer.set(press, BUFFER_TICKS);
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'KeyK') block = false; });
  return {
    /** Forgets everything, for when the window can no longer see keys go up. */
    clear() { walk.clear(); buffer.clear(); block = false; },
    /** Forgets presses that still wait, but not keys that are still down: walking goes on behind a door. */
    settle() { buffer.clear(); },
    frame(ready: boolean) {
      const frame: Input = { ...walk.direction(), block };
      for (const [press, ttl] of buffer) {
        if (ready || press === 'attack' || press === 'dodge') frame[press as 'attack'] = true;
        if (ready || ttl <= 1) buffer.delete(press); else buffer.set(press, ttl - 1);
      }
      return frame;
    },
  };
}
