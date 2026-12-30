import { DETERMINERS, misspellsEvery, onlyLeavesOut, PREPOSITIONS, provesMistake, saidAnotherWay } from './evidence';
import { contains, editDistance, expand, hasVietnameseTyping, missingApostrophe, readings } from './text';
import type { Check, Exercise } from './types';

export type Verdict = 'correct' | 'incorrect' | 'review';
export interface Grade {
  /** 'retype' means nothing was graded: the box was empty or a Vietnamese keyboard was on. */
  verdict: Verdict | 'retype';
  feedback: string;
}

export const GAP = '_____';

const fill = (text: string, slots: Record<string, string> = {}) =>
  text.replace(/\$(\w+)/g, (_, key: string) => {
    if (!(key in slots)) throw new Error(`Missing slot: ${key}`);
    return slots[key]!;
  });

/** The gap answer placed back into its sentence. Only the question loses its "(verb)" cue; the answer stays as typed. */
export function fullSentence(ex: Exercise, answer: string) {
  return ex.type === 'gap' ? ex.prompt.replace(/\s*\([^)]*\)/g, '').replace(GAP, () => answer) : answer;
}

export const modelAnswer = (ex: Exercise) => expand(ex.answers[0]!)[0]!;

/** The model answer as a finished sentence, for showing on screen. */
export const shownAnswer = (ex: Exercise) =>
  ex.type === 'build' || ex.type === 'transform' ? modelAnswer(ex) + (ex.cues?.includes('?') ? '?' : '.') : modelAnswer(ex);

/**
 * The first rule the answer breaks. In a gap the rest of the sentence is fixed, so a missing
 * phrase is enough. In the learner's own sentence the mistake itself must be there; `unsure`
 * says that something expected was missing without one.
 */
function brokenCheck(given: string[], checks: Check[], open: boolean, slots?: Record<string, string>) {
  let unsure = false;
  const broken = checks.find((c) => {
    if (c.needs !== undefined) {
      const needs = fill(c.needs, slots);
      if (!expand(needs).some((p) => given.some((g) => contains(g, p)))) {
        if (!open || provesMistake(given, needs, slots)) return true;
        unsure = true;
      }
    }
    return c.avoid !== undefined && expand(fill(c.avoid, slots)).some((p) => given.every((g) => contains(g, p)));
  });
  return { broken, unsure };
}

/** A single misspelt word, compared with the accepted sentences. Verb forms are left to the checks. */
function misspelt(given: string, accepted: string[], slots: Record<string, string> = {}) {
  const verbs = new Set(readings(Object.values(slots).join(' ')).flatMap((r) => r.split(' ')));
  const words = given.split(' ');
  for (const model of accepted) {
    const target = model.split(' ');
    if (target.length !== words.length) continue;
    const at = words.flatMap((w, i) => (w === target[i] ? [] : [i]));
    if (at.length !== 1) continue;
    const [typed, right] = [words[at[0]!]!, target[at[0]!]!];
    if (verbs.has(right) || right.length < 4 || DETERMINERS.has(typed) || PREPOSITIONS.has(typed)) continue;
    const inflected = (typed + 's' === right || right + 's' === typed);
    if (!inflected && editDistance(typed, right) <= (right.length > 6 ? 2 : 1)) return typed;
  }
  return null;
}

/** A preposition that every closest accepted answer has and the learner left out. */
function missingPreposition(given: string, accepted: string[]) {
  const words = given.split(' ');
  return accepted.some((model) => {
    const target = model.split(' ');
    if (target.length !== words.length + 1) return false;
    const i = target.findIndex((w, k) => w !== words[k]);
    return PREPOSITIONS.has(target[i]!) && target.slice(i + 1).join(' ') === words.slice(i).join(' ');
  });
}

export function grade(ex: Exercise, conceptChecks: Check[], raw: string): Grade {
  if (!raw.trim()) return { verdict: 'retype', feedback: 'Em hãy viết câu trả lời trước nhé.' };
  if (ex.type === 'choice') {
    const option = ex.options!.find((o) => o.text === raw);
    return raw === ex.answers[0]
      ? { verdict: 'correct', feedback: option?.why ?? ex.explain }
      : { verdict: 'incorrect', feedback: option?.why ?? '' };
  }
  if (hasVietnameseTyping(raw)) {
    return { verdict: 'retype', feedback: 'Em đang bật bộ gõ tiếng Việt nên chữ có dấu. Tắt đi rồi gõ lại nhé. Lần này không tính.' };
  }

  const accepted = [...new Set(ex.answers.flatMap(expand).flatMap((a) => readings(fullSentence(ex, a))))];
  // In a gap, typing the whole sentence is fine too.
  const candidates = ex.type === 'gap' ? [fullSentence(ex, raw), raw] : [raw];
  if (candidates.some((c) => readings(c).some((r) => accepted.includes(r)))) return { verdict: 'correct', feedback: ex.explain };

  const given = readings(candidates[0]!);
  const wrong = (feedback: string): Grade => ({ verdict: 'incorrect', feedback });

  const bare = missingApostrophe(raw);
  if (bare) return wrong(`"${bare}" thiếu dấu nháy đơn ('). Ví dụ: I'm, don't, she's.`);
  if (ex.source && given.some((g) => readings(ex.source!).includes(g))) return wrong('Đây vẫn là câu gốc. Em đọc lại đề rồi viết theo cách khác nhé.');
  const typo = given.map((g) => misspelt(g, accepted, ex.slots)).find(Boolean);
  if (typo) return wrong(`Gần đúng rồi! Em kiểm tra chính tả của từ "${typo}".`);
  const { broken, unsure } = brokenCheck(given, ex.checks ?? conceptChecks, ex.type !== 'gap', ex.slots);
  if (broken) return wrong(fill(broken.say, ex.slots));
  const lost = ex.must?.find((m) => !expand(m).some((p) => given.some((g) => contains(g, p))));
  if (lost && misspellsEvery(given, lost)) return wrong(`Em xem lại cách viết: "${expand(lost)[0]}". Viết tách hai từ và không thêm -s.`);
  if (lost && !saidAnotherWay(given, lost, unsure) && onlyLeavesOut(given, accepted, readings(ex.source ?? '')[0]!)) return wrong(`Câu của em còn thiếu: "${expand(lost)[0]}". Thêm vào nhé.`);
  if (ex.type === 'gap') return wrong('Từ này chưa hợp. Em đọc lại cả câu, hoặc bấm Hint để xem gợi ý nhé.');
  if (given.some((g) => missingPreposition(g, accepted))) return wrong('Câu còn thiếu một từ nhỏ, như to (đến), with (với), in (trong), at (lúc). Em đọc chậm lại xem thiếu ở đâu nhé.');
  return {
    verdict: 'review',
    feedback: 'Game chưa gặp cách viết này nên không dám nói đúng hay sai. Em so với câu mẫu nhé. Câu của em được giữ lại để thầy cô xem.',
  };
}
