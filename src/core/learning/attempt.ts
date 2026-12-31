import type { Exercise } from './types';
import { grade, type Grade, type Verdict } from './grade';
import type { Check } from './types';

/** How much help the learner had. Only 'independent' is evidence of mastery, so an answer nobody could check is 'unfinished'. */
export type Support = 'independent' | 'hint' | 'retry' | 'revealed' | 'unfinished';

export interface Attempt {
  exercise: Exercise;
  /** 0 to 3 written hints. Asking again after the third shows the answer. */
  hints: number;
  wrong: string[];
  last: Grade | null;
  answer: string;
  /** Set once the exercise is over. */
  done: { verdict: Verdict; support: Support } | null;
}

export const startAttempt = (exercise: Exercise): Attempt => ({ exercise, hints: 0, wrong: [], last: null, answer: '', done: null });

export function submit(a: Attempt, checks: Check[], answer: string): Attempt {
  if (a.done || (a.exercise.type === 'choice' && a.wrong.includes(answer))) return a;
  const last = grade(a.exercise, checks, answer);
  const next = { ...a, answer, last };
  if (last.verdict === 'retype') return next;
  if (last.verdict === 'incorrect') return { ...next, wrong: [...a.wrong, answer.trim()] };
  const support: Support = a.hints > 0 ? 'hint' : a.wrong.length > 0 ? 'retry' : last.verdict === 'review' ? 'unfinished' : 'independent';
  return { ...next, done: { verdict: last.verdict, support } };
}

export function askHint(a: Attempt): Attempt {
  if (a.done) return a;
  if (a.hints < 3) return { ...a, hints: a.hints + 1 };
  return { ...a, last: null, done: { verdict: 'incorrect', support: 'revealed' } };
}
