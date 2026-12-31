import type { Check, Exercise } from '../learning/types';

export type Category = 'vocabulary' | 'grammar';

export interface VocabularyItem {
  id: string;
  word: string;
  partOfSpeech: 'noun' | 'verb' | 'adjective';
  meaningVi: string;
  definitionEn: string;
  example: string;
  /** A second, new sentence with a _____ gap. */
  use: string;
  topic: string;
}

export interface GrammarTopic {
  id: string;
  name: string;
  structure: string;
  explanationVi: string;
}

export interface GrammarQuestion {
  id: string;
  topicId: string;
  prompt: string;
  options: string[];
  answer: string;
  hintVi: string;
  explanationVi: string;
}

/** A ready-to-show question: Multiple Choice, or typed when `typed` is set. */
export interface Question {
  id: string;
  conceptId: string;
  category: Category;
  prompt: string;
  options: string[];
  answerIndex: number;
  /** The learner types the answer. `options` then holds only the model answer. */
  typed?: { exercise: Exercise; checks: Check[] };
  hint: string;
  explanation: string;
  /** The grammar point being practised, shown with the question. */
  focus?: { name: string; structure: string; task?: string };
}
