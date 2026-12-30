/** Learning content. Everything here comes from content/learning/*.json. */
export type ExerciseType = 'choice' | 'gap' | 'build' | 'transform';
/** Learn is the lesson and Retain is measured over time, so exercises only cover these three. */
export type Stage = 'recognize' | 'construct' | 'apply';
export const STAGES: readonly Stage[] = ['recognize', 'construct', 'apply'];

/**
 * One rule about the answer, written as data. `needs` must appear in the answer,
 * `avoid` must not. Both accept {a|b} alternatives and $slot values.
 */
export interface Check {
  needs?: string;
  avoid?: string;
  /** Feedback in Vietnamese when the rule is broken. */
  say: string;
}

export interface Exercise {
  id: string;
  version: number;
  type: ExerciseType;
  stage: Stage;
  /** English task line. For open typing tasks it names the target structure. */
  task: string;
  /** Situation, question or sentence with a _____ gap. */
  prompt: string;
  cues?: string[];
  source?: string;
  options?: { text: string; why: string }[];
  /** Accepted answers. {a|b|} lists alternatives; the first one is the model answer. */
  answers: string[];
  /** Ideas that must be in the sentence. {a|b} lists alternatives. */
  must?: string[];
  slots?: Record<string, string>;
  /** Used instead of the concept's checks when present. */
  checks?: Check[];
  /** Topic, then structure, then the missing part. The fourth step shows the answer. */
  hints: [string, string, string];
  explain: string;
  /** Mission exercises are not listed in the Dojo, but count as evidence. */
  mission?: boolean;
}

export interface LessonCard {
  title: string;
  text: string;
  parts?: { text: string; role: 'who' | 'verb' | 'what' | 'extra' }[];
  examples?: { en: string; vi: string }[];
  mistake?: { wrong: string; right: string; why: string };
}

export interface Concept {
  id: string;
  name: string;
  summary: string;
  lesson: LessonCard[];
  checks: Check[];
  /** Size of a word list. Mastery then needs most of the words, not two exercises. */
  words?: number;
  exercises: Exercise[];
}

export interface SkillBranch {
  id: string;
  name: string;
  topics: { id: string; name: string; after?: string[]; arena?: boolean }[];
}
