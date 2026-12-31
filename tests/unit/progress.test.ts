import { describe, expect, it } from 'vitest';
import { askHint, startAttempt, submit } from '../../src/core/learning/attempt';
import { modelAnswer } from '../../src/core/learning/grade';
import { emptyProgress, fighterLevel, forTeacher, masteryOf, practiceOrder, toRecord, toReview, type AnswerRecord } from '../../src/core/learning/progress';
import { dayOf, schedule, warmupPicks, warmupReady } from '../../src/core/learning/schedule';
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
  it('an answer the game could not judge is kept, but never as done alone', () => {
    const open = findExercise(content, 'gt-a3')!;
    const answer = 'Tomorrow is the day when I am going to clean my room';
    const done = submit(startAttempt(open.exercise), open.concept.checks, answer);
    expect(done).toMatchObject({ answer, done: { verdict: 'review', support: 'unfinished' } });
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

describe('EF-003: mastery follows the evidence', () => {
  const build = [record('gt-c1'), record('gt-c2')];
  const use = [record('gt-a1'), record('gt-a2')];
  const wrong = (id: string, at: number) => record(id, { at, verdict: 'incorrect', support: 'revealed' });

  it('does not give the top level without application evidence', () => {
    expect(level([...build, record('gt-c1', { at: 4 * DAY })])).toBe(3);
    expect(level([...build, record('gt-a1'), record('gt-c1', { at: 4 * DAY })])).toBe(3);
    expect(level([...build, ...use, record('gt-c1', { at: 4 * DAY })])).toBe(5);
  });
  it('goes down after recent mistakes and comes back once they are fixed', () => {
    const top = [...build, ...use, record('gt-a1', { at: 4 * DAY })];
    expect(level([...top, wrong('gt-a1', 5 * DAY)])).toBe(3);
    expect(level([...top, wrong('gt-a3', 5 * DAY)])).toBe(3);
    expect(level([...top, wrong('gt-a3', 5 * DAY), record('gt-a3', { at: 6 * DAY })])).toBe(5);
    expect(level([...use, wrong('gt-c1', DAY)])).toBe(2);
  });
  it('an ungraded answer proves nothing, even when no help was used, and stays in the list for the teacher', () => {
    const unsure = [record('gt-c1', { verdict: 'review', answer: 'my own sentence' }), record('gt-c2', { verdict: 'review' }), record('gt-a1', { at: 4 * DAY, verdict: 'review' }), record('gt-a2', { at: 4 * DAY, verdict: 'review' })];
    expect(level(unsure)).toBe(1);
    const progress = { ...emptyProgress(), answers: unsure };
    expect(forTeacher(progress).map((r) => r.answer)).toContain('my own sentence');
    expect(toReview(progress)).toEqual([]);
  });
  it('is not changed by an answer the game could not judge', () => {
    expect(level([...build, record('gt-c1', { at: DAY, verdict: 'review' })])).toBe(3);
  });
  it('needs most of the words before vocabulary counts as mastered', () => {
    const vocabulary = content.concepts.find((c) => c.id === 'vocabulary-basic')!;
    const of = (stage: string, n: number, at = 0) => vocabulary.exercises.filter((e) => e.stage === stage).slice(0, n).map((e) => record(e.id, { at }));
    const vocabLevel = (answers: AnswerRecord[]) => masteryOf(vocabulary, { ...emptyProgress(), lessons: [vocabulary.id], answers }).level;
    expect(vocabLevel([...of('recognize', 2), ...of('construct', 2), ...of('apply', 2), ...of('apply', 1, 4 * DAY)])).toBe(1);
    expect(vocabLevel(of('construct', 15))).toBe(1);
    expect(vocabLevel(of('construct', 16))).toBe(3);
    expect(vocabLevel([...of('apply', 16), ...of('apply', 1, 4 * DAY)])).toBe(4);
    expect(vocabLevel([...of('apply', 16), ...of('apply', 10, 4 * DAY)])).toBe(5);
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

describe.each(content.missions)('mission $id', (m) => {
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
    expect(effectsBefore(m, 0)).toEqual(m.start ?? []);
    if (m.id === 'lantern-gate') expect(effectsBefore(m, 5)).toEqual(['crystal', 'key', 'wake', 'lanterns', 'gate', 'clouds']);
  });
});

describe('review schedule', () => {
  const at = (day: number) => new Date(2027, 0, 1 + day, 19).getTime();
  const card = (...answers: AnswerRecord[]) => schedule(answers).get('gt-c1')!;
  const start = dayOf(at(0));

  it('comes back after 1, 3, 7, 14 and 30 days when remembered', () => {
    const answers: AnswerRecord[] = [];
    let day = 0;
    for (const wait of [1, 3, 7, 14, 30, 30]) {
      answers.push(record('gt-c1', { at: at(day) }));
      expect(card(...answers).due).toBe(start + day + wait);
      day += wait;
    }
  });
  it('does not move up when practised early, and comes back tomorrow after needing help', () => {
    const first = record('gt-c1', { at: at(0) });
    expect(card(first, record('gt-c1', { at: at(0) }))).toMatchObject({ box: 1, due: start + 1 });
    expect(card(first, record('gt-c1', { at: at(1), support: 'hint' }))).toMatchObject({ box: 0, due: start + 2 });
  });
  it('picks weak and due exercises first and skips what is not due', () => {
    const p = { ...emptyProgress(), lessons: ['be-going-to'], answers: [record('gt-r1', { at: at(0) }), record('gt-c1', { at: at(0), support: 'retry' })] };
    const picks = warmupPicks(content.concepts, p, at(1)).map((x) => x.exercise.id);
    expect(picks).toHaveLength(5);
    expect(picks.slice(0, 2)).toEqual(['gt-c1', 'gt-r1']);
    expect(warmupPicks(content.concepts, p, at(0)).map((x) => x.exercise.id)).not.toContain('gt-r1');
  });
  it('mixes topics, never asks about unknown ones, and opens once on a new day', () => {
    const p = { ...emptyProgress(), lessons: ['be-going-to', 'will-future', 'past-simple'], answers: [record('gt-r1', { at: at(0) })] };
    const picks = warmupPicks(content.concepts, p, at(1));
    expect(new Set(picks.map((x) => x.concept.id)).size).toBe(3);
    expect(picks.some((x) => x.exercise.mission)).toBe(false);
    expect(warmupPicks(content.concepts, emptyProgress(), at(1))).toEqual([]);
    expect([warmupReady(p, at(0)), warmupReady(p, at(1)), warmupReady({ ...p, warmup: dayOf(at(1)) }, at(1))]).toEqual([false, true, false]);
  });
  it('EF-006: due exercises are never displaced by new ones', () => {
    const due = ['gt-r1', 'gt-r2', 'gt-c1', 'gt-c3', 'gt-c5'];
    const p = { ...emptyProgress(), lessons: ['be-going-to', 'will-future', 'past-simple'], answers: due.map((id) => record(id, { at: at(0) })) };
    expect(warmupPicks(content.concepts, p, at(1)).map((x) => x.exercise.id).sort()).toEqual([...due].sort());
    // Topics are still mixed among the due ones.
    const mixed = { ...p, answers: [...p.answers, record('wl-c1', { at: at(0) }), record('pt-c1', { at: at(0) })] };
    const picks = warmupPicks(content.concepts, mixed, at(1));
    expect(picks.map((x) => x.exercise.id)).toEqual(expect.arrayContaining(['wl-c1', 'pt-c1']));
    expect(picks.every((x) => [...due, 'wl-c1', 'pt-c1'].includes(x.exercise.id))).toBe(true);
  });
});
