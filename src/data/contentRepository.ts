import type { QuestionContent } from '../core/questions/picker';
import grammar from '../../content/grammar.json';
import vocabulary from '../../content/vocabulary.json';
import type { VocabularyItem } from '../core/questions/types';

/** The only way the game reads learning content. Phase 3 adds a Supabase version. */
export interface ContentRepository {
  load(): Promise<QuestionContent>;
}

export const localContentRepository: ContentRepository = {
  async load() {
    return {
      vocabulary: vocabulary as VocabularyItem[],
      topics: grammar.topics,
      grammar: grammar.questions,
    };
  },
};
