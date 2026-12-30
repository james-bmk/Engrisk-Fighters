import type { Question } from '../questions/types';

export const POWER = { firstTry: 1, withHint: 0.8, missed: 0.5 } as const;

export interface Challenge {
  question: Question;
  hintShown: boolean;
  wrongPicks: number[];
  /** null while the learner is still answering. */
  result: { correct: boolean; power: number; timeUp?: true } | null;
}

export function createChallenge(question: Question): Challenge {
  return { question, hintShown: false, wrongPicks: [], result: null };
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
