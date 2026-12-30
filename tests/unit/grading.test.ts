import { describe, expect, it } from 'vitest';
import { fullSentence, GAP, grade, modelAnswer } from '../../src/core/learning/grade';
import { expand, readings } from '../../src/core/learning/text';
import { STAGES } from '../../src/core/learning/types';
import { findExercise, localLearningRepository } from '../../src/data/learningRepository';

const content = await localLearningRepository.load();
const all = content.concepts.flatMap((concept) => concept.exercises.map((exercise) => ({ concept, exercise })));
const check = (id: string, answer: string) => {
  const { concept, exercise } = findExercise(content, id)!;
  return grade(exercise, concept.checks, answer);
};

describe('exercise content', () => {
  it('has unique ids, three hints, an explanation and every stage in each topic', () => {
    expect(new Set(all.map((x) => x.exercise.id)).size).toBe(all.length);
    for (const { exercise: e } of all) {
      expect(e.hints.filter(Boolean), e.id).toHaveLength(3);
      expect(e.explain, e.id).toBeTruthy();
      if (e.type === 'gap') expect(e.prompt, e.id).toContain(GAP);
      if (e.type === 'build') expect(e.cues!.length, e.id).toBeGreaterThan(1);
      if (e.type === 'transform') expect(e.source, e.id).toBeTruthy();
      if (e.type === 'choice') {
        expect(new Set(e.options!.map((o) => o.text)).size, e.id).toBe(4);
        expect(e.options!.filter((o) => o.text === e.answers[0]), e.id).toHaveLength(1);
      }
    }
    for (const c of content.concepts) {
      expect(c.lesson.length, c.id).toBeGreaterThan(1);
      for (const s of STAGES) expect(c.exercises.filter((e) => e.stage === s && !e.mission).length, `${c.id} ${s}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('accepts every listed answer, and no accepted answer breaks its own rules', () => {
    for (const { concept, exercise: e } of all) {
      for (const answer of e.answers.flatMap(expand)) {
        expect(grade(e, concept.checks, answer).verdict, `${e.id}: ${answer}`).toBe('correct');
        if (e.type === 'choice') continue;
        // With the list removed, the rules alone must not call it wrong.
        const alone = grade({ ...e, type: 'build', answers: ['zzz'], source: undefined }, concept.checks, fullSentence(e, answer));
        expect(alone.verdict, `${e.id}: ${answer}: ${alone.feedback}`).toBe('review');
      }
    }
  });

  it('never accepts the bare cues or the original sentence', () => {
    for (const { concept, exercise: e } of all) {
      if (e.cues) expect(grade(e, concept.checks, e.cues.join(' ')).verdict, e.id).toBe('incorrect');
      if (e.source) expect(grade(e, concept.checks, e.source).verdict, e.id).toBe('incorrect');
    }
  });

  it('shows a natural model answer without pattern symbols', () => {
    for (const { exercise: e } of all) expect(modelAnswer(e), e.id).not.toMatch(/[{}|]| {2}/);
  });

  it('links every open topic to the Skill Tree and every mission scene to real content', () => {
    const topics = content.branches.flatMap((b) => b.topics);
    for (const c of content.concepts) expect(topics.map((t) => t.id)).toContain(c.id);
    for (const t of topics) for (const a of t.after ?? []) expect(topics.map((x) => x.id)).toContain(a);
    for (const s of content.mission.steps.flatMap((x) => x.scenes)) {
      if ('exercise' in s) expect(findExercise(content, s.exercise), s.exercise).not.toBeNull();
      if ('lesson' in s) expect(content.concepts.some((c) => c.id === s.lesson)).toBe(true);
    }
  });
});

describe('differences that must not matter', () => {
  it.each([
    ['gt-c2', 'i am going to play golf with my school friends next weekend'],
    ['gt-c2', "  I'm going to   play golf with my school friends next weekend. "],
    ['gt-c2', 'I’m going to play golf with my school friends next weekend!'],
    ['gt-c2', 'Next weekend, I am going to play golf with my school friends.'],
    ['gt-c1', "'s going to visit"],
    ['gt-c1', 'My sister is going to visit our uncle this Sunday. She has her ticket.'],
    ['gt-c3', "aren't going to watch"],
    ['gt-c3', "'re not going to watch"],
    ['gt-c4', 'Are you going to join the karate club next month?'],
    ['wl-c1', "'ll help"],
    ['wl-c2', "won't forget"],
    ['pv-c3', 'The school gate is opened at 6 every morning.'],
    ['pv-c3', "The school gate's opened at six o'clock every morning."],
    ['pv-a1', 'The classroom is cleaned every day.'],
    ['pv-a3', "This old bridge isn't used."],
    ['pv-m1', 'The lanterns are lighted by Mia every night.'],
    ['sb-a2', "We don't watch TV in the morning."],
  ])('%s accepts "%s"', (id, answer) => expect(check(id, answer).verdict).toBe('correct'));

  it('accepts all three future forms only when the task allows them', () => {
    for (const form of ['will play', 'am going to play', 'am playing']) {
      expect(check('gt-a2', `I ${form} badminton with my brother this weekend.`).verdict).toBe('correct');
      expect(check('gt-c2', `I ${form} golf with my school friends next weekend.`).verdict).toBe(form === 'am going to play' ? 'correct' : 'incorrect');
    }
  });

  it('treats UK and US spelling as the same word', () => {
    expect(readings('My favorite color')).toEqual(readings('my favourite colour'));
  });
});

describe('mistakes that must be caught and explained', () => {
  it.each([
    ['sb-c3', 'She walk to school with her brother every day.', '-s/-es'],
    ['sb-c3', 'She walks school with her brother every day.', 'to school'],
    ['sb-c2', 'My sister do her homework every evening.', 'AI + LÀM GÌ'],
    ['sb-a2', "We doesn't watch TV in the morning.", 'do not'],
    ['gt-c1', 'going to visit', 'Thiếu am / is / are'],
    ['gt-c1', 'are going to visit', 'I am, he/she/it is'],
    ['gt-c1', 'is going to visits', 'nguyên mẫu'],
    ['gt-c1', 'will visit', 'going to'],
    ['gt-c2', 'I am going to play golf school friends next weekend', 'giới từ'],
    ['gt-c2', 'I am going to play golf with my school friends.', 'next weekend'],
    ['gt-c2', 'I am going to play golf with my school friends next weekand', 'weekand'],
    ['gt-c2', 'Im going to play golf with my school friends next weekend', 'dấu nháy'],
    ['gt-c4', 'You are going to join the karate club next month?', 'be lên trước'],
    ['gt-m2', 'It is going to raining soon', 'nguyên mẫu'],
    ['wl-c1', 'will to help', 'không có to'],
    ['wl-c1', 'am going to help', 'luyện will'],
    ['wl-c3', 'I think robots will cleans our houses in the future', '-s'],
    ['pv-c1', 'is spoke', 'V3'],
    ['pv-c1', 'is speaking', 'V3'],
    ['pv-c2', 'is made', 'số ít hay số nhiều'],
    ['pv-a1', 'The classroom was cleaned every day.', 'was / were'],
    ['pv-a1', 'The classroom is clean every day.', 'V3'],
    ['pv-a1', 'The classroom cleaned every day.', 'be'],
    ['pv-a1', 'They are cleaned the classroom every day.', 'đứng đầu'],
    ['pv-a1', 'The classroom is cleaned.', 'every day'],
    ['pv-a2', 'The trees are watered every morning.', 'by the students'],
    ['pv-a2', 'The students are watered by the trees every morning.', 'đứng đầu'],
    ['pv-a3', 'This old bridge is used.', 'not'],
  ])('%s rejects "%s"', (id, answer, says) => {
    const g = check(id, answer);
    expect(g.verdict).toBe('incorrect');
    expect(g.feedback).toContain(says);
  });
});

describe('uncertain answers', () => {
  it.each([
    ['gt-c2', 'I am going to play golf with my best school friends next weekend.'],
    ['wl-a1', 'I will share this big lunch with you.'],
    ['pv-a1', 'The classroom is cleaned by the students every day.'],
  ])('%s sends "%s" to review instead of calling it wrong', (id, answer) => expect(check(id, answer).verdict).toBe('review'));

  it('does not grade an empty box or Vietnamese typing', () => {
    expect(check('gt-c1', '  ').verdict).toBe('retype');
    expect(check('wl-c1', 'ưill help').verdict).toBe('retype');
  });
});
