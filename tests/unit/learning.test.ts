import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/ai/ai';
import { answer, answerText, createChallenge, POWER, showHint, timeUp } from '../../src/core/challenge/challenge';
import { buildVocabularyQuestion } from '../../src/core/questions/build';
import { buildArenaPool, nextArenaQuestion } from '../../src/core/questions/arena';
import { grade } from '../../src/core/learning/grade';
import { emptyProgress } from '../../src/core/learning/progress';
import { localLearningRepository } from '../../src/data/learningRepository';
import trapList from '../../content/arena-traps.json';
import { localContentRepository } from '../../src/data/contentRepository';

const content = await localContentRepository.load();
const { concepts } = await localLearningRepository.load();
const traps: Record<string, string[]> = trapList;
const wrong = (answerIndex: number) => [0, 1, 2, 3].filter((i) => i !== answerIndex) as [number, number, number];

describe('seed content', () => {
  it('has 20 unique words and one grammar topic', () => {
    expect(content.vocabulary).toHaveLength(20);
    expect(new Set(content.vocabulary.map((v) => v.word)).size).toBe(20);
    expect(new Set(content.vocabulary.map((v) => v.meaningVi)).size).toBe(20);
    expect(content.topics).toHaveLength(1);
  });

  it('never gives the word away in its own definition', () => {
    for (const v of content.vocabulary) expect(v.definitionEn.toLowerCase()).not.toContain(v.word);
  });

  it('has grammar questions whose answer is exactly one of four distinct options', () => {
    for (const q of content.grammar) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options.filter((o) => o === q.answer)).toHaveLength(1);
    }
  });
});

describe('questions', () => {
  // EF-001: "If it rains, we stay" is also correct English (zero conditional).
  it('never offers a present-tense result as a distractor for a "will" answer', () => {
    const results = content.grammar.filter((q) => q.answer.startsWith('will '));
    expect(results.length).toBeGreaterThan(0);
    for (const q of results) {
      const verb = q.answer.slice('will '.length);
      const present = verb === 'be' ? ['am', 'is', 'are', 'be'] : verb === 'have' ? ['have', 'has'] : [verb, `${verb}s`];
      expect(q.options.filter((o) => present.includes(o)), q.id).toEqual([]);
    }
  });

  it('builds four distinct options with a correct answer for every word', () => {
    const rng = createRng(7);
    for (let round = 0; round < 20; round++) {
      for (const item of content.vocabulary) {
        const q = buildVocabularyQuestion(item, content.vocabulary, rng);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options[q.answerIndex]).toBe(q.id.endsWith(':word') ? item.word : item.meaningVi);
      }
    }
  });

});

describe('Arena questions', () => {
  const pool = () => buildArenaPool(content, concepts, traps, createRng(3));
  const fresh = (lessons: string[] = []) => ({ ...emptyProgress(), lessons });
  const ask = (n: number, progress = fresh()) => { const rng = createRng(5); const p = pool(); return Array.from({ length: n }, () => nextArenaQuestion(p, progress, rng)); };

  it('covers every topic and exercise type, each with four different options', () => {
    const p = pool();
    expect(new Set(p.map((q) => q.conceptId)).size).toBe(concepts.length + 1);
    expect([...new Set(p.map((q) => q.form))].sort()).toEqual(['build', 'choice', 'gap', 'meaning', 'transform']);
    for (const item of p) {
      const q = item.make();
      if (q.typed) { expect(grade(q.typed.exercise, q.typed.checks, q.options[0]!).verdict, q.id).toBe('correct'); continue; }
      expect(new Set(q.options).size, q.id).toBe(4);
      expect(q.answerIndex, q.id).toBeGreaterThanOrEqual(0);
    }
  });

  it('has wrong options for every typed grammar exercise, and none of them is accepted as correct', () => {
    const typed = concepts.filter((c) => !c.words).flatMap((c) => c.exercises.filter((e) => e.type !== 'choice' && !e.mission).map((e) => ({ c, e })));
    expect(Object.keys(traps).sort()).toEqual(typed.map(({ e }) => e.id).sort());
    for (const { c, e } of typed) for (const t of traps[e.id]!) expect(grade(e, c.checks, t).verdict, `${e.id}: ${t}`).not.toBe('correct');
  });

  it('asks about all topics before one comes back, and repeats no question for a long time', () => {
    const topics = concepts.length + 1;
    const asked = ask(60);
    for (let i = 0; i + topics <= 60; i += topics) expect(new Set(asked.slice(i, i + topics).map((q) => q.conceptId)).size).toBeGreaterThanOrEqual(topics - 1); // one topic has no typed questions and waits a turn
    expect(new Set(asked.map((q) => q.id.split(':')[0] + q.prompt)).size).toBe(60);
  });

  it('takes turns between choosing and typing, starting with choosing', () => {
    const typed = ask(12, fresh(['past-simple'])).map((q) => Boolean(q.typed));
    expect(typed).toEqual(typed.map((_, i) => i % 2 === 1));
  });

  it('grades typed answers like the Dojo: retyping is free, three misses end it, and an unknown answer is not wrong', () => {
    const q = pool().find((i) => i.id === 'gt-a3:type')!.make();
    const c = createChallenge(q);
    expect(answerText(c, 'I am going to clean my room tomorrow.').result).toEqual({ correct: true, power: POWER.firstTry });
    expect(answerText(c, '  ')).toMatchObject({ result: null, wrongTexts: [], hintShown: false });
    expect(answerText(c, 'Tôi dọn phòng')).toMatchObject({ result: null, wrongTexts: [] });
    const once = answerText(c, 'I going to clean my room tomorrow');
    expect(once).toMatchObject({ result: null, hintShown: true });
    expect(answerText(once, 'I am going to clean my room tomorrow').result?.power).toBe(POWER.withHint);
    const twice = answerText(once, 'I is going to clean my room tomorrow');
    expect(twice.result).toBeNull();
    expect(answerText(twice, 'I going to clean my room tomorrow').result).toEqual({ correct: false, power: POWER.missed });
    expect(answerText(c, 'Tomorrow is the day when I am going to clean my room').result).toEqual({ correct: false, power: POWER.withHint, review: true });
  });

  const NONSENSE = ['banana banana banana', 'asdf qwer zxcv', 'I like pizza', 'yes', 'hello my friend 123', 'I do not know'];
  it('never counts a nonsense answer as right, whatever the question', () => {
    let ungraded = 0;
    for (const item of pool().filter((i) => i.typed)) for (const text of NONSENSE) {
      const { result } = answerText(createChallenge(item.make()), text);
      expect(result?.correct ?? false, `${item.id}: ${text}`).toBe(false);
      if (result) { expect(result.review, `${item.id}: ${text}`).toBe(true); ungraded++; }
    }
    // Some of them cannot be judged. That is why "ungraded" must not mean "right".
    expect(ungraded).toBeGreaterThan(0);
  });

  it('does not call another good sentence a mistake: no try is lost and the Ultimate keeps its power', () => {
    const c = answerText(createChallenge(pool().find((i) => i.id === 'gt-a3:type')!.make()), 'Tomorrow is the day when I am going to clean my room');
    expect(c).toMatchObject({ wrongTexts: [], result: { review: true, power: POWER.withHint } });
  });

  it('has a guided question for every typed one: Multiple Choice, same topic, another exercise', () => {
    const p = pool();
    for (const item of p.filter((i) => i.typed)) {
      const others = p.filter((q) => !q.typed && q.conceptId === item.conceptId && q.id !== item.id.replace(/:type$/, ''));
      expect(others.length, item.id).toBeGreaterThan(1);
    }
  });

  it('starts with topics learned in the Dojo, and remembers after closing the page', () => {
    const progress = fresh(['past-simple']);
    const first = ask(1, progress)[0]!;
    expect(first.conceptId).toBe('past-simple');
    const later = ask(1, JSON.parse(JSON.stringify(progress)))[0]!;
    expect(later.conceptId).not.toBe('past-simple');
  });
});

describe('challenge power', () => {
  const make = () => createChallenge(nextArenaQuestion(buildArenaPool(content, concepts, traps, createRng(1)), emptyProgress(), createRng(1)));

  it('gives full power on a first-try correct answer', () => {
    const c = make();
    expect(answer(c, c.question.answerIndex).result).toEqual({ correct: true, power: POWER.firstTry });
  });

  it('gives reduced power after using the hint', () => {
    const c = showHint(make());
    expect(answer(c, c.question.answerIndex).result).toEqual({ correct: true, power: POWER.withHint });
  });

  it('shows the hint after one miss and allows one retry', () => {
    const c = make();
    const once = answer(c, wrong(c.question.answerIndex)[0]);
    expect(once.result).toBeNull();
    expect(once.hintShown).toBe(true);
    expect(answer(once, c.question.answerIndex).result?.power).toBe(POWER.withHint);
  });

  it('ends with half power when time runs out, and never changes a finished answer', () => {
    const c = make();
    expect(timeUp(c).result).toEqual({ correct: false, power: POWER.missed, timeUp: true });
    const done = answer(c, c.question.answerIndex);
    expect(timeUp(done)).toBe(done);
  });

  it('still powers the Ultimate after two misses, and ignores repeat clicks', () => {
    const c = make();
    const [a, b] = wrong(c.question.answerIndex);
    const once = answer(c, a);
    expect(answer(once, a)).toBe(once);
    const done = answer(once, b);
    expect(done.result).toEqual({ correct: false, power: POWER.missed });
    expect(answer(done, c.question.answerIndex)).toBe(done);
  });
});
