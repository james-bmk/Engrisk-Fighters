import type { InputFrame } from '../core/combat/types';

type Press = 'attack' | 'dodge' | 'ultimate';

const HELD: Record<string, 'left' | 'right' | 'block'> = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyK: 'block',
};
const PRESSED: Record<string, Press> = { KeyJ: 'attack', KeyL: 'dodge', KeyU: 'ultimate' };
/** A press made slightly too early still counts: this many ticks of buffering. */
const BUFFER_TICKS = 8;

/**
 * Keyboard input. Uses physical key codes so Vietnamese input methods do not
 * change the controls. Touch controls can later be a second source of frames.
 */
export function createKeyboardInput() {
  const held = new Set<string>();
  const buffer = new Map<Press, number>();

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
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
