import skillTree from '../../content/skill-tree.json';
import lanternGate from '../../content/missions/lantern-gate.json';
import goldenDrum from '../../content/missions/golden-drum.json';
import vocabulary from '../../content/vocabulary.json';
import { vocabularyConcept } from '../core/learning/vocabulary';
import type { VocabularyItem } from '../core/questions/types';
import type { Concept, Exercise, SkillBranch } from '../core/learning/types';
import type { Mission } from '../core/mission/mission';

export interface LearningContent {
  concepts: Concept[];
  branches: SkillBranch[];
  missions: Mission[];
}

/** The only way the game reads lessons and exercises. Phase 3 adds a Supabase version. */
export interface LearningRepository {
  load(): Promise<LearningContent>;
}

// Every JSON file in this folder is a topic. Adding one opens it in the Skill Tree.
const files = import.meta.glob<Concept>('../../content/learning/*.json', { eager: true, import: 'default' });

export const localLearningRepository: LearningRepository = {
  async load() {
    return {
      concepts: [...Object.values(files), vocabularyConcept('vocabulary-basic', '20 Starter Words', vocabulary as VocabularyItem[])],
      branches: skillTree as SkillBranch[],
      missions: [lanternGate as Mission, goldenDrum as Mission],
    };
  },
};

export function findExercise(content: LearningContent, id: string): { concept: Concept; exercise: Exercise } | null {
  for (const concept of content.concepts) {
    const exercise = concept.exercises.find((e) => e.id === id);
    if (exercise) return { concept, exercise };
  }
  return null;
}
