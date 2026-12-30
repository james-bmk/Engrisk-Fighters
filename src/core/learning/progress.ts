import type { Attempt, Support } from './attempt';
import type { Verdict } from './grade';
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
}

export const emptyProgress = (): Progress => ({ lessons: [], answers: [], xp: 0, warmup: 0, mission: {}, bosses: [] });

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

export interface Mastery {
  learned: boolean;
  stages: Record<Stage, number>;
  retained: boolean;
  /** 0 new, 1 learned, 2 recognizes, 3 constructs, 4 applies, 5 remembers. */
  level: number;
}
export const MASTERY_NAMES = ['New', 'Learned', 'Can recognize', 'Can build', 'Can use', 'Remembers'] as const;

export function masteryOf(concept: Concept, progress: Progress): Mastery {
  const own = progress.answers.filter((r) => r.conceptId === concept.id);
  const stages = Object.fromEntries(
    STAGES.map((s) => [s, new Set(own.filter((r) => r.stage === s && isIndependent(r)).map((r) => r.exerciseId)).size]),
  ) as Record<Stage, number>;
  const learned = progress.lessons.includes(concept.id);
  // Typing the answer again, alone, days after last meeting that exercise.
  const retained = own.some((r, i) => {
    if (r.type === 'choice' || !isIndependent(r)) return false;
    const before = own.slice(0, i).filter((p) => p.exerciseId === r.exerciseId).at(-1);
    return before !== undefined && r.at - before.at >= RETAIN_DAYS * DAY;
  });
  let level = learned ? 1 : 0;
  // Building sentences alone also proves recognition, so take the highest stage reached.
  STAGES.forEach((s, i) => { if (stages[s] >= NEEDED) level = i + 2; });
  if (level >= 3 && retained) level = 5;
  return { learned, stages, retained, level };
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
