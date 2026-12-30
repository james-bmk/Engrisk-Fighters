import type { VocabularyItem } from '../questions/types';
import { GAP } from './grade';
import type { Concept, Exercise } from './types';

const PER_CARD = 4;

/** Turns the word list into a Dojo topic, so a new word needs no hand-written exercises. */
export function vocabularyConcept(id: string, name: string, words: readonly VocabularyItem[]): Concept {
  const cards = Array.from({ length: Math.ceil(words.length / PER_CARD) }, (_, i) => words.slice(i * PER_CARD, (i + 1) * PER_CARD));
  return {
    id,
    name,
    summary: 'Hiểu nghĩa, viết đúng và dùng được từng từ.',
    lesson: cards.map((group, i) => ({
      title: `Words ${i * PER_CARD + 1} to ${i * PER_CARD + group.length}`,
      text: 'Đọc to từng từ và câu ví dụ. Thử nhớ nghĩa trước khi nhìn tiếng Việt.',
      examples: group.map((w) => ({ en: `${w.word}: ${w.example}`, vi: w.meaningVi })),
    })),
    checks: [],
    words: words.length,
    exercises: words.flatMap((w, i) => exercisesFor(w, i, words)),
  };
}

function exercisesFor(w: VocabularyItem, i: number, words: readonly VocabularyItem[]): Exercise[] {
  // Wrong options from the same word class first, always the same ones for a word.
  const others = [...words.slice(i + 1), ...words.slice(0, i)];
  const wrong = [...others.filter((o) => o.partOfSpeech === w.partOfSpeech), ...others.filter((o) => o.partOfSpeech !== w.partOfSpeech)].slice(0, 3);
  const options = wrong.map((o) => ({ text: o.word, why: `"${o.word}" nghĩa là "${o.meaningVi}".` }));
  options.splice(i % 4, 0, { text: w.word, why: `Đúng rồi! "${w.word}" nghĩa là "${w.meaningVi}".` });
  const letters = `Từ này bắt đầu bằng "${w.word[0]}" và có ${w.word.length} chữ cái.`;
  const explain = `${w.word}: ${w.meaningVi}. Ví dụ: ${w.example}`;
  const base = { version: 1, answers: [w.word], explain };
  return [
    { ...base, id: `${w.id}-r`, type: 'choice', stage: 'recognize', task: 'Which word is it?', prompt: w.definitionEn, options, hints: [`Chủ đề của từ này: ${w.topic}.`, `Nghĩa tiếng Việt: ${w.meaningVi}.`, letters] },
    { ...base, id: `${w.id}-c`, type: 'gap', stage: 'construct', task: 'Type the missing word.', prompt: `${w.example.replace(new RegExp(`\\b${w.word}\\b`, 'i'), GAP)} (${w.meaningVi})`, hints: [w.definitionEn, letters, `${w.word.slice(0, Math.ceil(w.word.length / 2))}...`] },
    { ...base, id: `${w.id}-a`, type: 'gap', stage: 'apply', task: 'Type the missing word. This is a new sentence.', prompt: `${w.use} (${w.word[0]}..., ${w.word.length} letters)`, hints: [w.definitionEn, `Nghĩa tiếng Việt: ${w.meaningVi}.`, `${w.word.slice(0, Math.ceil(w.word.length / 2))}...`] },
  ];
}
