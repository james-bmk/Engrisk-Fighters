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

/** A ready-to-show Multiple Choice question. */
export interface Question {
  id: string;
  conceptId: string;
  category: Category;
  prompt: string;
  options: string[];
  answerIndex: number;
  hint: string;
  explanation: string;
  /** The grammar point being practised, shown with the question. */
  focus?: { name: string; structure: string; task?: string };
}
