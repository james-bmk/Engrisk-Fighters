import type { GrammarQuestion, GrammarTopic, Question, VocabularyItem } from './types';

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function withOptions(answer: string, distractors: string[], rng: () => number) {
  const options = shuffle([answer, ...distractors], rng);
  return { options, answerIndex: options.indexOf(answer) };
}

const explain = (v: VocabularyItem) => `${v.word} (${v.partOfSpeech}): ${v.meaningVi}. Ví dụ: ${v.example}`;

/** Vocabulary questions are generated from the word list, so no one has to write them by hand. */
export function buildVocabularyQuestion(
  item: VocabularyItem,
  pool: readonly VocabularyItem[],
  rng: () => number,
): Question {
  const others = pool.filter((v) => v.id !== item.id);
  const samePos = others.filter((v) => v.partOfSpeech === item.partOfSpeech);
  const rest = others.filter((v) => v.partOfSpeech !== item.partOfSpeech);
  const distractors = [...shuffle(samePos, rng), ...shuffle(rest, rng)].slice(0, 3);
  const base = { conceptId: item.id, category: 'vocabulary' as const, explanation: explain(item) };
  if (rng() < 0.5) {
    return {
      ...base,
      id: `${item.id}:meaning`,
      prompt: `What does "${item.word}" mean?`,
      ...withOptions(item.meaningVi, distractors.map((v) => v.meaningVi), rng),
      hint: item.example,
    };
  }
  return {
    ...base,
    id: `${item.id}:word`,
    prompt: `Which word means "${item.meaningVi}"?`,
    ...withOptions(item.word, distractors.map((v) => v.word), rng),
    hint: item.definitionEn,
  };
}

export function buildGrammarQuestion(q: GrammarQuestion, topic: GrammarTopic, rng: () => number): Question {
  return {
    id: q.id,
    conceptId: topic.id,
    category: 'grammar',
    focus: { name: topic.name, structure: topic.structure },
    prompt: q.prompt,
    ...withOptions(q.answer, q.options.filter((o) => o !== q.answer), rng),
    hint: q.hintVi,
    explanation: `${q.explanationVi} Cấu trúc: ${topic.structure}`,
  };
}
