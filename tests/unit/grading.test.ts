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
    const slipped = all.flatMap(({ concept, exercise: e }) =>
      [e.cues?.filter((c) => c !== '?').join(' '), e.source].filter((t) => t && grade(e, concept.checks, t).verdict !== 'incorrect').map((t) => `${e.id}: ${t}`));
    expect(slipped).toEqual([]);
  });

  it('shows a natural model answer without pattern symbols', () => {
    for (const { exercise: e } of all) expect(modelAnswer(e), e.id).not.toMatch(/[{}|]| {2}/);
  });

  it('links every open topic to the Skill Tree and every mission scene to real content', () => {
    const topics = content.branches.flatMap((b) => b.topics);
    for (const c of content.concepts) expect(topics.map((t) => t.id)).toContain(c.id);
    for (const t of topics) for (const a of t.after ?? []) expect(topics.map((x) => x.id)).toContain(a);
    for (const s of content.missions.flatMap((m) => m.steps).flatMap((x) => x.scenes)) {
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
    ['sb-c3', 'She walk to school with her brother every day.', 'thêm -s'],
    ['sb-c3', 'She walks school with her brother every day.', 'to school'],
    ['sb-c2', 'My sister do her homework every evening.', 'thêm -s'],
    ['sb-a2', "We doesn't watch TV in the morning.", "don't"],
    ['gt-c1', 'going to visit', 'thiếu am, is hoặc are'],
    ['gt-c1', 'are going to visit', 'He, she, it đi với is'],
    ['gt-c1', 'is going to visits', 'giữ nguyên động từ'],
    ['gt-c1', 'will visit', 'going to'],
    ['gt-c2', 'I am going to play golf school friends next weekend', 'từ nhỏ'],
    ['gt-c2', 'I am going to play golf with my school friends.', 'next weekend'],
    ['gt-c2', 'I am going to play golf with my school friends next weekand', 'weekand'],
    ['gt-c2', 'Im going to play golf with my school friends next weekend', 'dấu nháy'],
    ['gt-c4', 'You are going to join the karate club next month?', 'lên đầu'],
    ['gt-m2', 'It is going to raining soon', 'giữ nguyên động từ'],
    ['wl-c1', 'will to help', 'Bỏ "to"'],
    ['wl-c1', 'am going to help', 'luyện will'],
    ['wl-c3', 'I think robots will cleans our houses in the future', 'không thêm -s'],
    ['pv-c1', 'is spoke', 'V3'],
    ['pv-c1', 'is speaking', 'V3'],
    ['pv-c2', 'is made', 'is hay are'],
    ['pv-a1', 'The classroom was cleaned every day.', 'was, were'],
    ['pv-a1', 'The classroom is clean every day.', 'V3'],
    ['pv-a1', 'The classroom cleaned every day.', 'thiếu is hoặc are'],
    ['pv-a1', 'They are cleaned the classroom every day.', 'viết nó trước'],
    ['pv-a1', 'The classroom is cleaned.', 'every day'],
    ['pv-a2', 'The trees are watered every morning.', 'by the students'],
    ['pv-a2', 'The students are watered by the trees every morning.', 'viết nó trước'],
    ['pv-a3', 'This old bridge is used.', 'not'],
  ])('%s rejects "%s"', (id, answer, says) => {
    const g = check(id, answer);
    expect(g.verdict).toBe('incorrect');
    expect(g.feedback).toContain(says);
  });
});

describe('new topics', () => {
  it.each([
    ['ps-c1', 'watch', 'thêm -s'], ['ps-c2', "don't like", "doesn't"], ['ps-c2', "doesn't likes", 'giữ nguyên'], ['ps-c2', 'is not like', 'Bỏ am, is, are'],
    ['pc-c1', 'cooking', 'thiếu am, is'], ['pc-c2', 'is runing', '-ing'], ['pc-c1', 'are cooking', 'He, she, it đi với is'],
    ['pt-c1', 'clean', 'quá khứ'], ['pt-c2', 'buyed', 'quá khứ'], ['pt-c3', "didn't ate", 'giữ nguyên'], ['pt-c4', 'did you went', 'giữ nguyên'], ['pt-c1', 'was clean', 'Bỏ am, is'],
    ['pt-m3', 'Why did you took the drum?', 'giữ nguyên'], ['pt-m3', 'Why you took the drum?', 'Did đứng trước'],
    ['cm-c1', 'more taller than', 'một cách'], ['cm-c1', 'taller', 'than'], ['cm-c3', 'badder than', 'đặc biệt'], ['cm-c4', 'highest', 'the'],
    ['pr-c1', 'on', 'in + tháng'], ['pr-c4', 'in', 'on + ngày'], ['v-donate-c', 'recycle', 'Hint'],
  ])('%s explains "%s"', (id, answer, says) => {
    const g = check(id, answer);
    expect(g.verdict).toBe('incorrect');
    expect(g.feedback).toContain(says);
  });

  it.each([
    ['ps-c2', "doesn't like"], ['pc-c3', "'m not playing"], ['pt-c3', "didn't eat"], ['pt-m1', 'Last night, I saw the drum near the gate.'],
    ['pt-m4', "The cat didn't break the drum!"], ['cm-a2', 'My bag is lighter than yours.'], ['pr-a2', 'The party starts at 7 on Saturday.'],
    ['v-neighbour-c', 'neighbor'], ['v-popular-a', 'Popular'], ['pv-c7', 'Lunch is cooked at 11 every day.'],
  ])('%s accepts "%s"', (id, answer) => expect(check(id, answer).verdict).toBe('correct'));
});

describe('EF-004: a correct sentence is never called wrong', () => {
  it.each([
    ['gt-c2', 'My friends from school and I are going to play golf next weekend.'],
    ['gt-c2', 'Next weekend, my school friends and I are going to play golf.'],
    ['gt-c2', 'My friends from my school and I are going to play golf next weekend.'],
    ['gt-a2', 'This weekend, my brother and I are going to play badminton.'],
    ['sb-c2', 'My sister does her homework each evening.'],
  ])('%s accepts "%s"', (id, answer) => expect(check(id, answer).verdict).toBe('correct'));

  it.each([
    ['gt-c2', 'Two school friends and I are going to play golf next weekend.'],
    ['gt-c2', 'We are going to play golf with our school friends next weekend.'],
    ['gt-c2', 'I am really going to play golf with my school friends next weekend.'],
    ['gt-c7', 'My older sister is going to learn guitar this summer.'],
    ['gt-c7', 'My sister and I are going to learn guitar this summer.'],
    ['gt-c7', 'My sister is going to start to learn guitar this summer.'],
    ['gt-a1', 'The boy is going to fall.'],
    ['gt-a1', 'He is going to slip and fall.'],
    ['gt-a2', 'I plan to play badminton with my brother this weekend.'],
    ['sb-c2', 'My younger sister does her homework every evening.'],
    ['sb-c3', 'She often walks to school with her brother every day.'],
    ['sb-a1', 'My father always drinks coffee in the kitchen every morning.'],
    ['sb-a2', 'We never watch TV in the morning.'],
    ['sb-a3', 'My mother rides her bike to the market every morning.'],
    ['ps-c4', 'Lan always reads a book before bed.'],
    ['ps-c5', 'Does your little sister like cats?'],
    ['pc-a1', 'The boys are swimming in the river.'],
    ['pc-a1', 'There are two boys swimming in the river.'],
    ['pc-a2', 'She is making a cake at the moment.'],
    ['gt-a5', 'The little girl is going to start crying.'],
    ['pv-a3', 'This old bridge is never used.'],
    ['pt-a1', 'He was going to the library yesterday.'],
    ['pt-a1', 'He did go to the library yesterday.'],
    ['pt-c5', 'Lan and her mother made a cake last night.'],
    ['pt-c5', 'A cake was made by Lan for her mother last night.'],
    ['pt-m4', 'The cat never broke the drum.'],
    ['pv-a1', 'The classroom in our school is cleaned every day.'],
    ['pv-a1', 'The classroom gets cleaned every day.'],
    ['pv-a1', 'The classroom is always cleaned every day.'],
    ['pv-a1', 'Our classroom is cleaned every day.'],
    ['pv-m1', 'The lanterns in the village are lit by Mia every night.'],
    ['cm-c5', 'Cats are not as big as tigers.'],
    ['cm-c5', 'Tigers are bigger than cats.'],
    ['cm-a1', 'Volt is not as fast as Blaze.'],
    ['cm-a3', 'I find English the most interesting subject.'],
    ['cm-a3', 'English is more interesting than other subjects.'],
    ['pr-c5', 'We have English every Tuesday.'],
    ['pr-a1', 'My grandmother gets up at about five in the morning.'],
    ['wl-a3', 'I will close the window because you are cold.'],
    ['wl-a3', 'I will close the window because you are going to catch a cold.'],
    ['wl-c3', 'I think robots will be able to clean our houses in the future.'],
    ['wl-c3', 'I think most robots will clean our houses in the future.'],
  ])('%s sends "%s" to review', (id, answer) => {
    const g = check(id, answer);
    expect(g.verdict, g.feedback).toBe('review');
  });

  it.each([
    ['gt-c7', 'My sister are going to learn guitar this summer.', 'He, she, it đi với is'],
    ['gt-c7', 'My older sister is going to learns guitar this summer.', 'giữ nguyên động từ'],
    ['gt-c2', 'My school friends and I is going to play golf next weekend.', 'đi với are'],
    ['gt-c2', 'I am going to play golf to my school friends next weekend.', 'with'],
    ['sb-c5', 'They plays football in the park after school.', 'Xem lại'],
    ['sb-a2', 'We not watch TV in the morning.', "don't"],
    ['sb-a3', 'My mother go to the market by bike every morning.', 'thêm -s'],
    ['pc-a1', 'Two boys is swimming in the river.', 'He, she, it đi với is'],
    ['pc-a2', 'She is make a cake now.', '-ing'],
    ['pc-c4', 'What you are doing now?', 'lên tr'],
    ['ps-c5', 'Do your sister like cats?', 'Does'],
    ['ps-a1', "My friends doesn't like horror films.", "don't"],
    ['pt-a1', 'He goes to the library yesterday.', 'quá khứ'],
    ['pt-a2', "They didn't saw the robot.", 'giữ nguyên'],
    ['pt-m3', 'Why you took the drum?', 'Did đứng trước'],
    ['pv-a2', 'The trees is watered by the students every morning.', 'is hay are'],
    ['pv-a5', 'This letter is wrote by a robot every month.', 'V3'],
    ['cm-c5', 'Cats are more small than tigers.', 'so sánh'],
    ['cm-a3', 'English is most interesting subject.', 'cần the'],
    ['pr-c5', 'We have English in Tuesday.', 'on + ngày'],
    ['wl-c3', 'I think robots will cleaning our houses in the future.', 'giữ nguyên'],
  ])('%s still rejects "%s"', (id, answer, says) => {
    const g = check(id, answer);
    expect(g.verdict).toBe('incorrect');
    expect(g.feedback).toContain(says);
  });
});

describe('EF-004: a missing required phrase is not proof of a mistake', () => {
  it.each([
    ['pv-a1', 'The classroom is cleaned daily.'],
    ['pv-a1', 'The classroom is cleaned daily by them.'],
    ['pv-c7', "Lunch is cooked at eleven o'clock daily."],
    ['pv-a2', 'The trees are watered every morning by the pupils.'],
    ['pv-a2', 'Every morning, the trees are watered by the pupils.'],
    ['pr-a1', "Every morning my grandmother gets up at five o'clock."],
    ['pr-a1', 'My grandmother gets up at 5 every morning.'],
    ['pr-a1', "In the morning, my grandmother gets up at five o'clock."],
  ])('%s accepts "%s"', (id, answer) => {
    const g = check(id, answer);
    expect(g.verdict, g.feedback).toBe('correct');
  });

  it.each([
    ['pv-a1', 'The classroom is cleaned on a daily basis.'],
    ['pv-a2', 'The trees are watered by the schoolchildren every morning.'],
    ['pv-a2', 'The trees are watered by the students at sunrise.'],
    ['pv-a4', 'The bikes are repaired by my uncle on Saturdays and Sundays.'],
    ['pv-m1', 'The lanterns are lit by Mia nightly.'],
    ['gt-m1', 'I am going to open the festival gate this evening.'],
    ['pt-a1', 'He went to the library last Monday.'],
    ['pr-a1', 'My grandma gets up at five in the morning.'],
    ['pr-a1', 'My grandmother wakes up at five in the morning.'],
    ['pr-a1', 'My grandmother and I get up at five in the morning.'],
    ['pr-a2', 'The party begins at seven on Saturday.'],
    ['sb-a1', 'My father drinks coffee in the kitchen in the morning.'],
    ['gt-c7', 'My sister is going to learn guitar in the summer holidays.'],
  ])('%s sends "%s" to review', (id, answer) => {
    const g = check(id, answer);
    expect(g.verdict, g.feedback).toBe('review');
  });

  it.each([
    ['pv-a1', 'The classroom is clean daily.', 'V3'],
    ['pv-a1', 'The classroom are cleaned daily.', 'is hay are'],
    ['pv-a1', 'They clean the classroom daily.', 'câu gốc'],
    ['pv-a2', 'The trees is watered every morning by the pupils.', 'is hay are'],
    ['pv-a2', 'The pupils water the trees every morning.', 'is hoặc are'],
    ['pv-a2', 'The trees are watered every morning.', 'by the students'],
    ['pr-a1', "Every morning my grandmother get up at five o'clock.", 'thêm -s'],
    ['pr-a1', "Every morning my grandmother gets up in five o'clock.", 'at + giờ'],
    ['pr-a1', "My grandmother gets up at five o'clock.", 'in the morning'],
    ['gt-m1', 'I am going to open the festival gate.', 'tonight'],
    ['gt-m1', 'I will open the festival gate this evening.', 'going to'],
    ['sb-a3', 'My mother goes market by bike every morning.', 'to the market'],
    ['pv-a1', 'The classroom is cleaned everyday.', 'tách hai từ'],
    ['sb-c2', 'My sister does her homework every evenings.', 'không thêm -s'],
    ['pr-a2', 'The party start at seven on Saturday.', 'thêm -s'],
    ['pr-c5', 'We has English on Tuesday.', 'have'],
    ['pr-a3', 'We plays chess in the evening.', 'play'],
    ['pt-a1', 'He went to the library every day.', 'yesterday'],
    ['pc-a2', 'She is making a cake every day.', 'now'],
  ])('%s still rejects "%s"', (id, answer, says) => {
    const g = check(id, answer);
    expect(g.verdict, g.feedback).toBe('incorrect');
    expect(g.feedback).toContain(says);
  });
});

describe('EF-005: brackets in the learner answer', () => {
  it('strips the cue from the question only', () => {
    const { exercise } = findExercise(content, 'gt-c1')!;
    expect(fullSentence(exercise, 'is going to visit (maybe)')).toBe('My sister is going to visit (maybe) our uncle this Sunday. She has her ticket.');
    expect(fullSentence(exercise, '$& (x)')).toContain('$& (x)');
  });
  it.each([['gt-c1', 'is going to visit (will visit)'], ['ps-c1', 'watches (watch)'], ['pr-c1', 'in (on)']])('%s does not accept "%s"', (id, answer) =>
    expect(check(id, answer).verdict).toBe('incorrect'));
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
