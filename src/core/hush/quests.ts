import { QUESTS, WORLD, type Quest } from './content';
import { has, setFlag, type HushSave } from './save';

/** Things to find lie in the world with the quest's id. A wrong box has a talk instead of the right thing. */
const FINDS = new Map(QUESTS.map((q) => [q.id, WORLD.flatMap((a) => a.props.filter((p) => p.type === 'find' && p.quest === q.id && !p.talk).map((p) => `find:${a.id}/${p.id}`))]));

export type QuestState = 'new' | 'on' | 'ready' | 'done';
/** What is done, and how much is needed. */
export function questCount(save: HushSave, q: Quest): [have: number, need: number] {
  const { target: t } = q;
  if ('foe' in t) return [Math.min(t.count, save.quests?.[q.id] ?? 0), t.count];
  if ('find' in t) return [FINDS.get(q.id)!.filter((f) => has(save, f)).length, t.find];
  return [has(save, 'clear' in t ? `clear:${t.clear}` : `told:${q.id}`) ? 1 : 0, 1];
}
export function questState(save: HushSave, q: Quest): QuestState {
  if (has(save, `quest:${q.id}`)) return 'done';
  if (save.quests?.[q.id] === undefined) return 'new';
  const [have, need] = questCount(save, q);
  return have >= need ? 'ready' : 'on';
}
export const acceptQuest = (save: HushSave, q: Quest) => { save.quests = { ...save.quests, [q.id]: save.quests?.[q.id] ?? 0 }; };
export const finishQuest = (save: HushSave, q: Quest) => setFlag(save, `quest:${q.id}`);
/** A monster fell. Only quests that are running count it. */
export function countKill(save: HushSave, foe: string): Quest[] {
  const counted = QUESTS.filter((q) => 'foe' in q.target && q.target.foe === foe && questState(save, q) === 'on');
  for (const q of counted) save.quests![q.id]! += 1;
  return counted;
}
export const running = (save: HushSave) => QUESTS.filter((q) => ['on', 'ready'].includes(questState(save, q)));
