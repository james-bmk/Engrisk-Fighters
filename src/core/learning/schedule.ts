import type { AnswerRecord, Progress } from './progress';
import { isIndependent } from './progress';
import type { Concept, Exercise, LessonCard } from './types';

/** Days until the next meeting after each success in a row (Leitner boxes 1 to 5). */
export const INTERVALS = [1, 3, 7, 14, 30] as const;
export const WARMUP_SIZE = 5;

/** Local calendar day, so an exercise done last night is ready this afternoon. */
export function dayOf(time: number) {
  const d = new Date(time);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

export interface Card { box: number; due: number; seen: number }

/**
 * Works out the review plan from the answer history alone, so there is no second
 * copy of it to keep in step. Success on the due day moves up one box. Needing
 * help moves down two (0 is the weakest) and brings the exercise back tomorrow. Practising early changes nothing.
 */
export function schedule(answers: readonly AnswerRecord[]): Map<string, Card> {
  const cards = new Map<string, Card>();
  for (const r of answers) {
    if (r.verdict === 'review') continue;
    const today = dayOf(r.at);
    const card = cards.get(r.exerciseId);
    if (!isIndependent(r)) cards.set(r.exerciseId, { box: Math.max(0, (card?.box ?? 0) - 2), due: today + 1, seen: today });
    else if (!card || today >= card.due) {
      const box = Math.min(INTERVALS.length, (card?.box ?? 0) + 1);
      cards.set(r.exerciseId, { box, due: today + INTERVALS[box - 1]!, seen: today });
    } else card.seen = today;
  }
  return cards;
}

export interface Pick { concept: Concept; exercise: Exercise }

/** The daily warm-up: what is due first (weakest first), then new exercises from topics already met. */
export function warmupPicks(concepts: readonly Concept[], progress: Progress, now: number, size = WARMUP_SIZE): Pick[] {
  const today = dayOf(now);
  const cards = schedule(progress.answers);
  const met = new Set([...progress.lessons, ...progress.answers.map((r) => r.conceptId)]);
  const all = concepts.filter((c) => met.has(c.id)).flatMap((concept) => concept.exercises.filter((e) => !e.mission).map((exercise) => ({ concept, exercise })));
  const due = all
    .filter((p) => (cards.get(p.exercise.id)?.due ?? Infinity) <= today)
    .sort((a, b) => { const [x, y] = [cards.get(a.exercise.id)!, cards.get(b.exercise.id)!]; return x.box - y.box || x.due - y.due; });
  const fresh = all.filter((p) => !cards.has(p.exercise.id));
  const picks: Pick[] = [];
  // Everything due comes before anything new. Inside each group, mix topics:
  // at most two from one topic, unless there is nothing else in that group.
  for (const group of [due, fresh]) {
    for (const perTopic of [2, size]) {
      for (const p of group) {
        if (picks.length >= size) break;
        if (!picks.includes(p) && picks.filter((q) => q.concept === p.concept).length < perTopic) picks.push(p);
      }
    }
  }
  return picks;
}

/** True once a day, and only when something was learned on an earlier day. */
export function warmupReady(progress: Progress, now: number) {
  const today = dayOf(now);
  return progress.warmup !== today && progress.answers.some((r) => dayOf(r.at) < today);
}

/** One full example sentence from a topic in the warm-up, for saying aloud from memory. */
export function recallCard(picks: readonly Pick[], now: number): { concept: Concept; card: LessonCard; en: string; vi: string } | null {
  const all = [...new Set(picks.map((p) => p.concept))].flatMap((concept) => concept.lesson.flatMap((card) =>
    (card.examples ?? []).filter((e) => /^[A-Z][^.?!:·]*[.?!]$/.test(e.en) && e.en.split(' ').length > 3).map((e) => ({ concept, card, ...e }))));
  return all[dayOf(now) % Math.max(1, all.length)] ?? null;
}
