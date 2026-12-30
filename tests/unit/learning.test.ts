import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/ai/ai';
import { answer, createChallenge, POWER, showHint, timeUp } from '../../src/core/challenge/challenge';
import { buildVocabularyQuestion } from '../../src/core/questions/build';
import { createPicker } from '../../src/core/questions/picker';
import { localContentRepository } from '../../src/data/contentRepository';

const content = await localContentRepository.load();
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

  it('tells the learner which grammar point and structure a grammar question practises', () => {
    const next = createPicker(content, createRng(3));
    const [vocabulary, grammar] = [next(), next()];
    expect(vocabulary.focus).toBeUndefined();
    expect(grammar.focus).toEqual({ name: 'First Conditional', structure: content.topics[0]!.structure });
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

  it('alternates vocabulary and grammar and does not repeat within a deck', () => {
    const next = createPicker(content, createRng(3));
    const asked = Array.from({ length: 20 }, () => next());
    expect(asked.map((q) => q.category)).toEqual(Array.from({ length: 20 }, (_, i) => (i % 2 ? 'grammar' : 'vocabulary')));
    expect(new Set(asked.map((q) => q.id.split(':')[0])).size).toBe(20);
  });
});

describe('challenge power', () => {
  const make = () => createChallenge(createPicker(content, createRng(1))());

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

  it('still powers the Ultimate when time runs out, and never changes a finished answer', () => {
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
