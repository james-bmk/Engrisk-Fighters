import bossList from '../../../content/bosses.json';
import { allTrue } from '../hush/save';
import type { Progress } from '../learning/progress';

/** The part of The Voice Thief that opens a boss in the Boss Arena. */
export interface Unlock { chapter: number; needs: string[]; goal: string; goalVi: string }
export const UNLOCKS: Record<string, Unlock> = Object.fromEntries(bossList.map((b) => [b.id, b.unlock]));

/** Opens every boss whose part of the story is done, and returns the new ones. An open boss stays open, also in a new adventure. */
export function openBosses(progress: Progress): string[] {
  // Whoever beat a boss before this rule existed keeps it.
  const now = bossList.filter((b) => !progress.open.includes(b.id) && (progress.bosses.includes(b.id) || (progress.hush && allTrue(progress.hush, b.unlock.needs))));
  progress.open.push(...now.map((b) => b.id));
  return now.map((b) => b.name);
}
