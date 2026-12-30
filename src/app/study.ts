import { askHint, startAttempt, submit, type Attempt } from '../core/learning/attempt';
import { shownAnswer } from '../core/learning/grade';
import { emptyProgress, practiceOrder, dueForRetain, toRecord, toReview, type AnswerRecord, type Progress } from '../core/learning/progress';
import { dayOf, recallCard, schedule, warmupPicks, warmupReady } from '../core/learning/schedule';
import type { Question } from '../core/questions/types';
import type { Concept, Exercise, Stage } from '../core/learning/types';
import { findExercise, type LearningContent } from '../data/learningRepository';
import type { ProgressRepository } from '../data/progressRepository';
import { exerciseScreen, lessonScreen, notebookScreen, recallScreen, sessionScreen, skillTreeScreen, topicScreen, warmupEndScreen, welcomeScreen } from '../ui/study';

export interface Screen {
  show(node: HTMLElement | null): void;
  /** Puts something on top without closing what is open. */
  cover(node: HTMLElement | null): void;
  good(): void;
  bad(): void;
}

/** Short rounds: the next round brings the exercises that are still open. */
const ROUND = 6;
/** Fighter XP for coming back to review. */
const WARMUP_XP = 10;

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

/** Lessons, exercises and saved progress. Used by both the Dojo and Adventure. */
export function createStudy(content: LearningContent, repo: ProgressRepository, progress: Progress, screen: Screen) {
  const save = () => void repo.save(progress);

  /** Shows the lesson. Resolves false if the learner goes back. */
  function lesson(concept: Concept, canLeave: boolean, only?: number[]): Promise<boolean> {
    return new Promise((resolve) => {
      const cards = only ? only.map((i) => concept.lesson[i]!) : concept.lesson;
      const card = (i: number) => {
        if (i >= cards.length) {
          if (!only && !progress.lessons.includes(concept.id)) progress.lessons.push(concept.id);
          save();
          return resolve(true);
        }
        screen.show(lessonScreen(concept.name, cards, i, {
          next: () => card(i + 1),
          back: i > 0 ? () => card(i - 1) : canLeave ? () => resolve(false) : undefined,
        }));
      };
      card(0);
    });
  }

  /** Runs one exercise until it is solved, unsure or shown. Resolves null if the learner leaves. */
  function exercise(concept: Concept, ex: Exercise, heading: string, canLeave: boolean): Promise<Attempt | null> {
    return new Promise((resolve) => {
      let attempt = startAttempt(ex);
      let draft = '';
      let recorded = false;
      const record = () => {
        if (recorded) return;
        recorded = true;
        progress.answers.push(toRecord(attempt, concept.id, newId(), Date.now()));
        save();
      };
      const render = () => screen.show(exerciseScreen({ heading, attempt, draft }, {
        draft: (text) => { draft = text; },
        submit(answer) {
          attempt = submit(attempt, concept.checks, answer);
          if (attempt.done) record();
          if (attempt.last?.verdict === 'incorrect') screen.bad();
          else if (attempt.done) screen.good();
          render();
        },
        hint() {
          attempt = askHint(attempt);
          if (attempt.done) record();
          render();
        },
        next: () => resolve(attempt),
        quit: canLeave ? () => { if (attempt.wrong.length || attempt.hints) record(); resolve(null); } : undefined,
      }));
      render();
    });
  }

  async function session(concept: Concept, pool: () => Exercise[]): Promise<void> {
    const exercises = pool().slice(0, ROUND);
    const results: Attempt[] = [];
    for (const [i, ex] of exercises.entries()) {
      const a = await exercise(concept, ex, `${concept.name}  ${i + 1} / ${exercises.length}`, true);
      if (!a) return;
      results.push(a);
    }
    const again = await new Promise<boolean>((resolve) => screen.show(sessionScreen(concept, results, { again: () => resolve(true), done: () => resolve(false) })));
    if (again) await session(concept, pool);
  }

  function dojo(home: () => void) {
    screen.show(skillTreeScreen(content.branches, content.concepts, progress, { back: home, topic: (c) => topic(c) }));
    const topic = (concept: Concept) => {
      const reopen = () => topic(concept);
      const train = async (stage: Stage | 'retain') => {
        // New knowledge is always explained before it is asked about.
        if (!progress.lessons.includes(concept.id) && !(await lesson(concept, true))) return reopen();
        const pool = stage === 'retain' ? dueForRetain(concept, progress, Date.now()) : concept.exercises.filter((e) => e.stage === stage && !e.mission);
        await session(concept, () => practiceOrder(pool, progress));
        reopen();
      };
      screen.show(topicScreen(concept, content.branches, progress, Date.now(), {
        back: () => dojo(home),
        learn: () => void lesson(concept, true).then(reopen),
        train: (stage) => void train(stage),
      }));
    };
  }

  const warmupState = () => (progress.warmup === dayOf(Date.now()) ? 'done' : warmupReady(progress, Date.now()) ? 'ready' : 'none');

  /** A few old exercises before playing. The learner may always choose to do it later. */
  async function warmup(home: () => void) {
    const picks = warmupPicks(content.concepts, progress, Date.now());
    if (!picks.length) return home();
    const topics = [...new Set(picks.map((p) => p.concept.name))];
    const go = await new Promise<boolean>((resolve) => screen.show(welcomeScreen(topics, picks.length, { start: () => resolve(true), later: () => resolve(false) })));
    if (!go) return home();

    const recall = recallCard(picks, Date.now());
    if (recall) {
      const remembered = await new Promise<boolean>((resolve) => screen.show(recallScreen(recall, false, {
        done: resolve,
        show: () => screen.show(recallScreen(recall, true, { show: () => undefined, done: resolve })),
      })));
      if (!remembered) await lesson(recall.concept, false, [recall.concept.lesson.indexOf(recall.card)]);
    }
    let alone = 0;
    for (const [i, p] of picks.entries()) {
      const a = await exercise(p.concept, p.exercise, `${p.concept.name}  ${i + 1} / ${picks.length}`, true);
      if (!a) return home();
      if (a.done?.verdict === 'correct' && a.done.support === 'independent') alone += 1;
    }
    const today = dayOf(Date.now());
    progress.warmup = today;
    progress.xp += WARMUP_XP;
    save();
    const tomorrow = [...schedule(progress.answers).values()].filter((c) => c.due === today + 1).length;
    screen.show(warmupEndScreen(alone, picks.length, tomorrow, WARMUP_XP, home));
  }

  /** Battle Arena questions about topics learned in the Dojo, unsolved ones first. */
  function arenaPool(): Question[] {
    const learned = content.concepts.filter((c) => progress.lessons.includes(c.id));
    return practiceOrder(learned.flatMap((c) => c.exercises.filter((e) => e.type === 'choice')), progress).map((e) => {
      const { concept } = findExercise(content, e.id)!;
      return {
        id: e.id, conceptId: concept.id, category: concept.id.startsWith('vocabulary') ? 'vocabulary' : 'grammar',
        focus: { name: concept.name, structure: '', task: e.task }, prompt: e.prompt, options: e.options!.map((o) => o.text),
        answerIndex: e.options!.findIndex((o) => o.text === e.answers[0]), hint: e.hints[1], explanation: e.explain,
      };
    });
  }

  /** Answers given in the Arena count as evidence like any other. */
  function recordArena(question: Question, result: { correct: boolean; power: number }, picks: number[], firstTry: boolean) {
    const found = findExercise(content, question.id);
    if (!found) return;
    const { exercise: e, concept } = found;
    progress.answers.push({
      id: newId(), exerciseId: e.id, version: e.version, conceptId: concept.id, type: e.type, stage: e.stage,
      answer: result.correct ? e.answers[0]! : question.options[picks.at(-1)!] ?? '', wrong: picks.map((i) => question.options[i]!),
      verdict: result.correct ? 'correct' : 'incorrect', support: !result.correct ? 'revealed' : firstTry ? 'independent' : picks.length ? 'retry' : 'hint', at: Date.now(),
    });
    save();
  }

  function notebook(home: () => void) {
    const describe = (record: AnswerRecord) => {
      const found = findExercise(content, record.exerciseId);
      return found && { record, topic: found.concept.name, task: found.exercise.source ?? found.exercise.cues?.join(' / ') ?? found.exercise.prompt, model: shownAnswer(found.exercise), explain: found.exercise.explain };
    };
    screen.show(notebookScreen(progress, describe, {
      back: home,
      async practise() {
        for (const r of toReview(progress).slice(0, 8)) {
          const found = findExercise(content, r.exerciseId);
          if (found && !(await exercise(found.concept, found.exercise, found.concept.name, true))) break;
        }
        notebook(home);
      },
      reset() {
        Object.assign(progress, emptyProgress());
        save();
        notebook(home);
      },
    }));
  }

  return { progress, save, lesson, exercise, dojo, notebook, warmup, warmupState, arenaPool, recordArena };
}
export type Study = ReturnType<typeof createStudy>;
