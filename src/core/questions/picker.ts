import { buildGrammarQuestion, buildVocabularyQuestion, shuffle } from './build';
import type { Category, GrammarQuestion, GrammarTopic, Question, VocabularyItem } from './types';

export interface QuestionContent {
  vocabulary: readonly VocabularyItem[];
  topics: readonly GrammarTopic[];
  grammar: readonly GrammarQuestion[];
}

/**
 * Session-only question selection for the prototype: alternates vocabulary and
 * grammar, and uses every item once before repeating any. Leitner replaces this
 * in Phase 5.
 */
export function createPicker(content: QuestionContent, rng: () => number) {
  let turn = 0;
  const decks: { vocabulary: VocabularyItem[]; grammar: GrammarQuestion[] } = { vocabulary: [], grammar: [] };
  return function next(): Question {
    const category: Category = turn++ % 2 === 0 ? 'vocabulary' : 'grammar';
    if (category === 'vocabulary') {
      if (decks.vocabulary.length === 0) decks.vocabulary = shuffle(content.vocabulary, rng);
      return buildVocabularyQuestion(decks.vocabulary.pop()!, content.vocabulary, rng);
    }
    if (decks.grammar.length === 0) decks.grammar = shuffle(content.grammar, rng);
    const q = decks.grammar.pop()!;
    const topic = content.topics.find((t) => t.id === q.topicId);
    if (!topic) throw new Error(`Unknown grammar topic: ${q.topicId}`);
    return buildGrammarQuestion(q, topic, rng);
  };
}
