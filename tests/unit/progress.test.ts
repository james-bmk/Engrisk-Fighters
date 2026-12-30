import { describe, expect, it } from 'vitest';
import { askHint, startAttempt, submit } from '../../src/core/learning/attempt';
import { modelAnswer } from '../../src/core/learning/grade';
import { emptyProgress, fighterLevel, forTeacher, masteryOf, practiceOrder, toRecord, toReview, type AnswerRecord } from '../../src/core/learning/progress';
import { effectsBefore, interact } from '../../src/core/mission/mission';
import { findExercise, localLearningRepository } from '../../src/data/learningRepository';
import { createLocalProgressRepository } from '../../src/data/progressRepository';

const content = await localLearningRepository.load();
const { concept, exercise } = findExercise(content, 'gt-c1')!;
const DAY = 86_400_000;

describe('support used in an attempt', () => {
  const right = modelAnswer(exercise);
  const support = (hints: number, wrong: string[]) => {
    let a = startAttempt(exercise);
    for (const w of wrong) a = submit(a, concept.checks, w);
    for (let i = 0; i < hints; i++) a = askHint(a);
    return submit(a, concept.checks, right).done?.support;
  };
  it('separates alone, after a mistake, after a hint and after seeing the answer', () => {
    expect(support(0, [])).toBe('independent');
    expect(support(0, ['will visit'])).toBe('retry');
    expect(support(2, [])).toBe('hint');
    expect(support(4, [])).toBe('revealed');
  });
  it('does not count Vietnamese typing as a mistake', () => expect(support(0, ['ưill'])).toBe('independent'));
});

const record = (id: string, patch: Partial<AnswerRecord> = {}): AnswerRecord => {
  const { exercise: e, concept: c } = findExercise(content, id)!;
  const a = submit(startAttempt(e), c.checks, modelAnswer(e));
  return { ...toRecord(a, c.id, `${id}-${Math.random()}`, 0), ...patch };
};
const level = (answers: AnswerRecord[], lessons = ['be-going-to']) => masteryOf(concept, { ...emptyProgress(), lessons, answers }).level;

describe('English mastery', () => {
  it('needs two different exercises answered alone', () => {
    expect(level([], [])).toBe(0);
    expect(level([])).toBe(1);
    expect(level([record('gt-c1'), record('gt-c1')])).toBe(1);
    expect(level([record('gt-r1'), record('gt-r2')])).toBe(2);
    expect(level([record('gt-c1'), record('gt-c2')])).toBe(3);
  });
  it('ignores answers given after a hint, a retry or seeing the answer', () => {
    for (const support of ['hint', 'retry', 'revealed'] as const) {
      expect(level([record('gt-c1', { support }), record('gt-c2', { support })])).toBe(1);
    }
  });
  it('reaches "Remembers" only after days without the exercise', () => {
    const apply = [record('gt-a1'), record('gt-a2')];
    expect(level([...apply, record('gt-a1', { at: DAY })])).toBe(4);
    expect(level([...apply, record('gt-a1', { at: 3 * DAY })])).toBe(5);
    expect(level([...apply, record('gt-a1', { at: 3 * DAY, support: 'hint' })])).toBe(4);
  });
  it('is separate from Fighter Level', () => {
    expect(masteryOf(concept, { ...emptyProgress(), xp: 5000 }).level).toBe(0);
    expect([fighterLevel(0), fighterLevel(99), fighterLevel(100)]).toEqual([1, 1, 2]);
  });
});

describe('review list', () => {
  it('keeps helped answers until they are done alone, and unsure answers for the teacher', () => {
    const helped = record('gt-c1', { support: 'hint' });
    const unsure = record('gt-c2', { verdict: 'review' });
    const p = { ...emptyProgress(), answers: [helped, unsure] };
    expect(toReview(p).map((r) => r.exerciseId)).toEqual(['gt-c1']);
    expect(forTeacher(p).map((r) => r.exerciseId)).toEqual(['gt-c2']);
    expect(toReview({ ...p, answers: [...p.answers, record('gt-c1')] })).toEqual([]);
  });
  it('practises unsolved exercises first', () => {
    const p = { ...emptyProgress(), answers: [record('gt-r1')] };
    expect(practiceOrder(concept.exercises, p).at(-1)!.id).toBe('gt-r1');
  });
});

describe('local trial progress', () => {
  const memory = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage;
  };
  it('saves and loads, and survives damaged or blocked storage', async () => {
    const s = memory();
    const repo = createLocalProgressRepository(() => s);
    await repo.save({ ...emptyProgress(), xp: 40 });
    expect((await repo.load()).xp).toBe(40);
    s.setItem('engrisk-fighters:trial-progress:v1', '{broken');
    expect(await repo.load()).toEqual(emptyProgress());
    const blocked = createLocalProgressRepository(() => { throw new Error('blocked'); });
    await blocked.save(emptyProgress());
    expect(await blocked.load()).toEqual(emptyProgress());
  });
});

describe('mission', () => {
  const m = content.mission;
  it('moves on only at the right place and answers everywhere else', () => {
    m.steps.forEach((s, i) => {
      expect(interact(m, i, s.at).advance).toBe(true);
      for (const place of ['mia', 'robot', 'well', 'barrels', 'tree', 'bridge', 'gate', 'board']) {
        if (place !== s.at) expect(interact(m, i, place)).toMatchObject({ advance: false, scenes: [expect.anything()] });
      }
    });
  });
  it('explains a topic before the first exercise about it', () => {
    const seen = new Set<string>();
    for (const s of m.steps.flatMap((x) => x.scenes)) {
      if ('lesson' in s) seen.add(s.lesson);
      if ('exercise' in s) expect(seen).toContain(findExercise(content, s.exercise)!.concept.id);
    }
  });
  it('restores world changes when a saved mission is opened again', () => {
    expect(effectsBefore(m, 0)).toEqual([]);
    expect(effectsBefore(m, 5)).toEqual(['crystal', 'key', 'wake', 'lanterns', 'gate', 'clouds']);
  });
});
