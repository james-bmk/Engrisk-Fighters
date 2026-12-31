import { shownAnswer } from '../learning/grade';
import { isIndependent, type Progress } from '../learning/progress';
import type { Concept, Exercise } from '../learning/types';
import { buildGrammarQuestion, buildVocabularyQuestion, shuffle } from './build';
import type { GrammarQuestion, GrammarTopic, Question, VocabularyItem } from './types';

export interface QuestionContent {
  vocabulary: readonly VocabularyItem[];
  topics: readonly GrammarTopic[];
  grammar: readonly GrammarQuestion[];
}

/** One thing the Arena can ask. `form` is the kind of exercise, so the kinds can take turns. */
export interface ArenaItem { id: string; conceptId: string; form: string; typed?: boolean; make(): Question }

const ASKS_QUESTION = /^(Do|Does|Did|Is|Are|What|Why|Where)\b/;

/** Every topic and exercise type, typed and as Multiple Choice. `traps` holds the wrong options for typed exercises. */
export function buildArenaPool(content: QuestionContent, concepts: readonly Concept[], traps: Record<string, string[]>, rng: () => number): ArenaItem[] {
  const pool: ArenaItem[] = content.grammar.map((q) => {
    const topic = content.topics.find((t) => t.id === q.topicId);
    if (!topic) throw new Error(`Unknown grammar topic: ${q.topicId}`);
    return { id: q.id, conceptId: topic.id, form: 'choice', make: () => buildGrammarQuestion(q, topic, rng) };
  });
  for (const concept of concepts) {
    const words = concept.words !== undefined;
    const add = (e: Exercise, right: string, wrong: string[], prompt: string, task = e.task) => pool.push({
      id: e.id, conceptId: concept.id, form: e.type,
      make: () => {
        const options = shuffle([right, ...wrong], rng);
        return {
          id: e.id, conceptId: concept.id, category: words ? 'vocabulary' : 'grammar', focus: { name: concept.name, structure: '', task },
          prompt, options, answerIndex: options.indexOf(right), hint: e.hints[1], explanation: e.explain,
        };
      },
    });
    for (const e of concept.exercises) {
      if (e.mission) continue;
      if (e.type !== 'choice') {
        pool.push({
          id: `${e.id}:type`, conceptId: concept.id, form: e.type, typed: true,
          make: () => ({
            id: `${e.id}:type`, conceptId: concept.id, category: words ? 'vocabulary' : 'grammar', focus: { name: concept.name, structure: '', task: e.task },
            prompt: [e.prompt, e.source ?? e.cues?.join(' / ')].filter(Boolean).join('\n'), options: [shownAnswer(e)], answerIndex: 0,
            hint: e.hints[1], explanation: e.explain, typed: { exercise: e, checks: concept.checks },
          }),
        });
      }
      if (e.type === 'choice') add(e, e.answers[0]!, e.options!.map((o) => o.text).filter((t) => t !== e.answers[0]), e.prompt);
      else if (words && e.stage === 'apply') {
        const choice = concept.exercises.find((o) => o.type === 'choice' && o.answers[0] === e.answers[0])!;
        add(e, e.answers[0]!, choice.options!.map((o) => o.text).filter((t) => t !== e.answers[0]), e.prompt, 'Complete the sentence.');
      } else if (traps[e.id]) {
        if (e.type === 'gap') add(e, shownAnswer(e), traps[e.id]!, e.prompt);
        else {
          const right = shownAnswer(e).replace(/[.?]$/, '');
          const mark = ASKS_QUESTION.test(right) ? '?' : '.';
          add(e, right + mark, traps[e.id]!.map((t) => t + mark), `${e.prompt}\n${e.source ?? e.cues!.join(' / ')}`);
        }
      }
    }
    if (words) for (const v of content.vocabulary) pool.push({ id: `${v.id}:basic`, conceptId: concept.id, form: 'meaning', make: () => buildVocabularyQuestion(v, content.vocabulary, rng) });
  }
  return pool;
}

/**
 * Choosing and typing take turns, and so do topics: the one asked longest ago comes next, topics
 * learned in the Dojo first. Inside a topic it takes a question not seen lately, of another kind
 * than last time, not yet solved alone.
 * `want` lets the adventure choose the kind, or stay with some topics.
 * What was asked is kept in the saved progress, so a new match or a new day does not start over.
 */
export function nextArenaQuestion(pool: readonly ArenaItem[], progress: Pick<Progress, 'arena' | 'lessons' | 'answers'>, rng: () => number, want: { typed?: boolean; only?: (q: ArenaItem) => boolean } = {}): Question {
  const byId = new Map(pool.map((q) => [q.id, q]));
  const seen = progress.arena.filter((id) => byId.has(id));
  // The same exercise can be typed or chosen: having met one, the other is not new either.
  const exerciseOf = (id: string) => id.replace(/:type$/, '');
  const at = new Map(seen.map((id, i) => [exerciseOf(id), i]));
  const topicAt = new Map(seen.map((id, i) => [byId.get(id)!.conceptId, i]));
  const solved = new Set(progress.answers.filter(isIndependent).map((r) => r.exerciseId));
  const last = byId.get(seen.at(-1) ?? '');
  const typingNext = want.typed ?? (last !== undefined && !last.typed);
  const fits = pool.filter((q) => (want.only?.(q) ?? true));
  const same = fits.filter((q) => Boolean(q.typed) === typingNext);
  // A small group may have no question of the wanted kind.
  const from = same.length ? same : fits.length ? fits : pool;
  const rank = (q: ArenaItem) => [
    topicAt.get(q.conceptId) ?? -1, progress.lessons.includes(q.conceptId) ? 0 : 1,
    at.get(exerciseOf(q.id)) ?? -1, q.form === last?.form ? 1 : 0, solved.has(exerciseOf(q.id)) ? 1 : 0,
  ];
  const topics = shuffle([...new Set(from.map((q) => q.conceptId))], rng);
  const compare = (a: number[], b: number[]) => a.reduce((d, x, i) => d || x - b[i]!, 0);
  const [pick] = shuffle(from, rng)
    .map((q) => ({ q, r: rank(q) }))
    // Topics that tie are taken in a random order, whatever number of questions they have.
    .sort((a, b) => compare(a.r.slice(0, 2), b.r.slice(0, 2)) || topics.indexOf(a.q.conceptId) - topics.indexOf(b.q.conceptId) || compare(a.r, b.r));
  progress.arena = [...seen.filter((id) => id !== pick!.q.id), pick!.q.id];
  return pick!.q.make();
}
