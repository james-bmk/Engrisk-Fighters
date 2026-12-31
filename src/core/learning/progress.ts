import type { Attempt, Support } from './attempt';
import type { Verdict } from './grade';
import type { HushSave } from '../hush/save';
import { STAGES, type Concept, type ExerciseType, type Stage } from './types';

/** One finished exercise. Phase 3 sends the same record to answer_history. */
export interface AnswerRecord {
  id: string;
  exerciseId: string;
  version: number;
  conceptId: string;
  type: ExerciseType;
  stage: Stage;
  answer: string;
  wrong: string[];
  verdict: Verdict;
  support: Support;
  at: number;
}

export interface Progress {
  lessons: string[];
  answers: AnswerRecord[];
  xp: number;
  /** Calendar day of the last finished warm-up. */
  warmup: number;
  mission: Record<string, { step: number; done: boolean; sentences: string[] }>;
  /** Bosses beaten at least once. Says nothing about English. */
  bosses: string[];
  /** Bosses opened in the Boss Arena by playing The Voice Thief. */
  open: string[];
  /** Latest Arena questions, newest last, so they do not come back soon. */
  arena: string[];
  /** The adventure "Hush", when one was started. */
  hush: HushSave | null;
}

export const emptyProgress = (): Progress => ({ lessons: [], answers: [], xp: 0, warmup: 0, mission: {}, bosses: [], open: [], arena: [], hush: null });

export function toRecord(a: Attempt, conceptId: string, id: string, at: number): AnswerRecord {
  const { exercise: e } = a;
  const done = a.done ?? { verdict: 'incorrect' as const, support: 'unfinished' as const };
  return { id, exerciseId: e.id, version: e.version, conceptId, type: e.type, stage: e.stage, answer: a.answer.trim(), wrong: a.wrong, ...done, at };
}

export const isIndependent = (r: AnswerRecord) => r.verdict === 'correct' && r.support === 'independent';

const DAY = 24 * 60 * 60 * 1000;
export const RETAIN_DAYS = 3;
/** Different exercises answered without help before a stage counts as done. */
export const NEEDED = 2;

/** How many of the latest different exercises at a stage can hold mastery back. */
const RECENT = 5;

export interface Mastery {
  learned: boolean;
  /** Exercises solved alone. Stays below `needed` while recent mistakes are not fixed. */
  stages: Record<Stage, number>;
  /** What each stage needs. A word list needs most of its words. */
  needed: number;
  retained: boolean;
  /** 0 new, 1 learned, 2 recognizes, 3 constructs, 4 applies, 5 remembers. */
  level: number;
}
export const MASTERY_NAMES = ['New', 'Learned', 'Can recognize', 'Can build', 'Can use', 'Remembers'] as const;

const isMistake = (r: AnswerRecord) => r.verdict === 'incorrect' || r.support === 'retry' || r.wrong.length > 0;

/** Worked out from the answer history each time, so saved progress needs no change when the rules do. */
export function masteryOf(concept: Concept, progress: Progress): Mastery {
  const own = progress.answers.filter((r) => r.conceptId === concept.id);
  const needed = concept.words ? Math.ceil(concept.words * 0.8) : NEEDED;
  const latest = new Map<string, AnswerRecord>();
  for (const r of own) {
    // Asking for a hint, or an answer the game could not judge, proves nothing either way.
    if (r.verdict === 'review' || (!isIndependent(r) && !isMistake(r))) continue;
    latest.delete(r.exerciseId);
    latest.set(r.exerciseId, r);
  }
  const solved = {} as Record<Stage, number>;
  const mistakes = {} as Record<Stage, number>;
  for (const s of STAGES) {
    const now = [...latest.values()].filter((r) => r.stage === s);
    solved[s] = now.filter(isIndependent).length;
    mistakes[s] = now.slice(-RECENT).filter(isMistake).length;
  }
  // A recent mistake keeps a stage open, but does not hide what was solved.
  const stages = Object.fromEntries(STAGES.map((s) => [s, solved[s] - mistakes[s] >= needed ? solved[s] : Math.min(solved[s], needed - 1)])) as Record<Stage, number>;
  const learned = progress.lessons.includes(concept.id);
  // Typing the answer again, alone, days after last meeting that exercise, and not missing it since.
  const remembered = new Set(own.filter((r, i) => {
    if (r.type === 'choice' || !isIndependent(r) || !isIndependent(latest.get(r.exerciseId)!)) return false;
    const before = own.slice(0, i).filter((p) => p.exerciseId === r.exerciseId).at(-1);
    return before !== undefined && r.at - before.at >= RETAIN_DAYS * DAY;
  }).map((r) => r.exerciseId));
  const rememberedAt = (s: Stage) => [...remembered].filter((id) => latest.get(id)!.stage === s).length;
  const retained = Math.max(...STAGES.map(rememberedAt)) >= (concept.words ? Math.ceil(concept.words / 2) : 1);
  let level = learned ? 1 : 0;
  // Building sentences alone also proves recognition, so take the highest stage reached...
  STAGES.forEach((s, i) => { if (stages[s] >= needed) level = i + 2; });
  // ...unless an earlier stage now has more mistakes than successes.
  STAGES.forEach((s, i) => { if (mistakes[s] > solved[s]) level = Math.min(level, i + 1); });
  if (level === 4 && retained) level = 5;
  return { learned, stages, needed, retained, level };
}

/** Exercises whose latest result still needed help or was wrong. */
export function toReview(progress: Progress): AnswerRecord[] {
  const latest = new Map<string, AnswerRecord>();
  for (const r of progress.answers) {
    latest.delete(r.exerciseId);
    latest.set(r.exerciseId, r);
  }
  return [...latest.values()].filter((r) => r.verdict === 'incorrect' || (r.verdict === 'correct' && r.support !== 'independent')).reverse();
}

/** Answers the game could not judge, kept for the teacher. */
export const forTeacher = (progress: Progress) => progress.answers.filter((r) => r.verdict === 'review').reverse();

/** Fighter Level is game progress only. It never reads or changes English mastery. */
export const XP_PER_LEVEL = 100;
export const fighterLevel = (xp: number) => 1 + Math.floor(xp / XP_PER_LEVEL);

/** Exercises not yet solved alone come first; the rest keep their order. */
export function practiceOrder<T extends { id: string }>(exercises: readonly T[], progress: Progress): T[] {
  const solved = new Set(progress.answers.filter(isIndependent).map((r) => r.exerciseId));
  return [...exercises.filter((e) => !solved.has(e.id)), ...exercises.filter((e) => solved.has(e.id))];
}

/** Typed exercises not met for some days: doing them alone now proves the learner remembers. */
export function dueForRetain(concept: Concept, progress: Progress, now: number) {
  return concept.exercises.filter((e) => {
    if (e.type === 'choice' || e.mission) return false;
    const last = progress.answers.filter((r) => r.exerciseId === e.id).at(-1);
    return last !== undefined && now - last.at >= RETAIN_DAYS * DAY;
  });
}
