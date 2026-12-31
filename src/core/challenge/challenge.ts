import { grade } from '../learning/grade';
import type { Question } from '../questions/types';

export const POWER = { firstTry: 1, withHint: 0.8, missed: 0.5 } as const;

export interface Challenge {
  question: Question;
  hintShown: boolean;
  wrongPicks: number[];
  /** Typed questions only: what was written, and what the game says about it. */
  wrongTexts: string[];
  text: string;
  note: string;
  /**
   * null while the learner is still answering. `correct` means the game checked the answer and it is right.
   * `review` means the game cannot judge it: not wrong, but not shown to be right either.
   */
  result: { correct: boolean; power: number; timeUp?: true; review?: true } | null;
}

export function createChallenge(question: Question): Challenge {
  return { question, hintShown: false, wrongPicks: [], wrongTexts: [], text: '', note: '', result: null };
}

export function showHint(c: Challenge): Challenge {
  return c.result ? c : { ...c, hintShown: true };
}

/** The clock ran out. The Ultimate comes back at the player with this power. */
export function timeUp(c: Challenge): Challenge {
  return c.result ? c : { ...c, result: { correct: false, power: POWER.missed, timeUp: true } };
}

/** One retry: the first miss shows the hint, the second ends the challenge. */
export function answer(c: Challenge, index: number): Challenge {
  if (c.result || c.wrongPicks.includes(index)) return c;
  if (index < 0 || index >= c.question.options.length) return c;
  if (index === c.question.answerIndex) {
    return { ...c, result: { correct: true, power: c.hintShown ? POWER.withHint : POWER.firstTry } };
  }
  const wrongPicks = [...c.wrongPicks, index];
  if (wrongPicks.length >= 2) return { ...c, wrongPicks, result: { correct: false, power: POWER.missed } };
  return { ...c, wrongPicks, hintShown: true };
}

/** Typing is harder than choosing, so there is one more try. */
const TYPED_TRIES = 3;

/** The same grading as in the Dojo. An answer the game cannot judge is never called wrong. */
export function answerText(c: Challenge, text: string): Challenge {
  const { typed } = c.question;
  if (c.result || !typed) return c;
  const { verdict, feedback } = grade(typed.exercise, typed.checks, text);
  const next = { ...c, text, note: feedback };
  if (verdict === 'retype') return next;
  if (verdict === 'review') return { ...next, result: { correct: false, power: POWER.withHint, review: true } };
  if (verdict === 'correct') return { ...next, result: { correct: true, power: c.hintShown ? POWER.withHint : POWER.firstTry } };
  const wrongTexts = [...c.wrongTexts, text.trim()];
  if (wrongTexts.length >= TYPED_TRIES) return { ...next, wrongTexts, result: { correct: false, power: POWER.missed } };
  return { ...next, wrongTexts, hintShown: true };
}
