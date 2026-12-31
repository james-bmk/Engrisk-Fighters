import { currentMove } from '../core/combat/engine';
import type { BossConfig, CombatConfig, MatchState } from '../core/combat/types';
import { STEPS } from './painter';

/** Which picture to show. Rendering never changes the match. */
export interface Shot { name: string; frame: number }

/** Attack pictures use five key poses: ready, wind up, hit, hold, ready. */
function attackFrame(t: number, startup: number, active: number, recovery: number): number {
  const key = t < startup ? Math.min(1.99, (t / startup) * 2.4) : t < startup + active ? 2 + (t - startup) / active : 3 + Math.min(1, (t - startup - active) / recovery);
  return Math.round(key * STEPS);
}

export function playerShot({ player: p, phase, phaseTick }: MatchState, c: CombatConfig): Shot {
  const t = p.actionTick;
  const loop = (name: string, frames: number, ticks: number): Shot => ({ name, frame: Math.floor(t / ticks) % frames });
  switch (p.action) {
    case 'idle': return loop('idle', 6, 10);
    case 'walk': return loop('walk', 8, 5);
    case 'jump': return { name: 'jump', frame: p.vy > 5 ? 0 : p.vy > -3 ? 1 : 2 };
    case 'jab1': case 'jab2': case 'kick': case 'heavy': case 'rising': {
      const m = c.moves[p.action];
      return { name: p.action, frame: attackFrame(t, m.startup, m.active, m.recovery) };
    }
    case 'air': return { name: 'air', frame: Math.min(STEPS, Math.floor(t / 2)) };
    case 'fireball': return { name: 'fireball', frame: attackFrame(t, c.fireball.castAt, 8, c.fireball.duration - c.fireball.castAt - 8) };
    case 'rush': return { name: 'rush', frame: Math.min(STEPS, Math.floor(t / 2)) };
    case 'shield': return loop('charge', 2, 4);
    case 'block': case 'hit': return { name: p.action, frame: 0 };
    case 'dodge': return { name: 'dodge', frame: Math.min(STEPS, Math.floor(t / 3)) };
    case 'ultimate': {
      const launch = c.ultimate.impactAt - 26;
      if (phase === 'ultimate' && phaseTick >= launch) return { name: 'release', frame: Math.min(STEPS, Math.floor((phaseTick - launch) / 3)) };
      return loop('charge', 2, 5);
    }
    case 'win': return loop('win', 2, 18);
    case 'ko': return { name: 'ko', frame: Math.min(STEPS, Math.floor(t / 7)) };
  }
}

export function bossShot(state: MatchState, boss: BossConfig): Shot {
  const b = state.opponent;
  const t = b.actionTick;
  const loop = (name: string, frames: number, ticks: number): Shot => ({ name, frame: Math.floor(t / ticks) % frames });
  const move = currentMove(state, boss);
  if (move && b.action === 'windup') return { name: move.id, frame: Math.min(4, Math.floor((t / b.windupTicks) * 7)) };
  if (move && b.action === 'strike') {
    // Moves with several hits swing again for each one.
    const since = move.hits ? t - Math.max(...move.hits.filter((h) => h <= t), 0) : t;
    return { name: move.id, frame: 6 + Math.min(STEPS, Math.floor(since / 3)) };
  }
  if (move && b.action === 'recover') return { name: move.id, frame: 9 + Math.min(STEPS, Math.floor((t / move.recovery) * 4)) };
  switch (b.action) {
    case 'walk': return loop('walk', 8, boss.walkSpeed > 3 ? 5 : 8);
    case 'guard': return loop('guard', 2, 6);
    case 'stunned': return loop('stunned', 2, 14);
    case 'enrage': return loop('enrage', 2, 4);
    case 'hit': return { name: 'hit', frame: 0 };
    case 'win': return loop('win', boss.id === 'vesper' ? 8 : 2, 10);
    case 'ko': return { name: 'ko', frame: Math.min(STEPS, Math.floor(t / 8)) };
    default: return loop('idle', boss.id === 'vesper' ? 8 : 6, boss.id === 'vesper' ? 5 : 10);
  }
}
