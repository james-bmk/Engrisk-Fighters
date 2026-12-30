import type { CombatEvent } from '../core/combat/types';

/** Tiny synthesised effects, so the prototype needs no audio files. */
export function createSound() {
  let ctx: AudioContext | null = null;
  const sound = {
    enabled: true,
    beep(freq: number, ms: number, type: OscillatorType = 'square', endFreq = freq) {
      if (!sound.enabled) return;
      try {
        ctx ??= new AudioContext();
        void ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const end = ctx.currentTime + ms / 1000;
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(endFreq, end);
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(end);
      } catch {
        sound.enabled = false; // no audio device: stay silent
      }
    },
    event(e: CombatEvent) {
      if (e.type === 'swing') sound.beep(420, 60, 'triangle', 180);
      else if (e.type === 'hit') sound.beep(e.blocked ? 600 : 160, 90, 'square', e.blocked ? 500 : 60);
      else if (e.type === 'ultimateReflected') sound.beep(900, 140, 'square', 500);
      else if (e.type === 'ultimateHit' || e.type === 'ultimateBackfire') sound.beep(90, 450, 'sawtooth', 700);
    },
  };
  return sound;
}
