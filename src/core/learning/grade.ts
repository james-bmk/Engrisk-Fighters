import { contains, editDistance, expand, hasVietnameseTyping, missingApostrophe, readings } from './text';
import type { Check, Exercise } from './types';

export type Verdict = 'correct' | 'incorrect' | 'review';
export interface Grade {
  /** 'retype' means nothing was graded: the box was empty or a Vietnamese keyboard was on. */
  verdict: Verdict | 'retype';
  feedback: string;
}

export const GAP = '_____';
const PREPOSITIONS = new Set(['to', 'at', 'in', 'on', 'with', 'by', 'for', 'from', 'of', 'under', 'behind']);

const fill = (text: string, slots: Record<string, string> = {}) =>
  text.replace(/\$(\w+)/g, (_, key: string) => {
    if (!(key in slots)) throw new Error(`Missing slot: ${key}`);
    return slots[key]!;
  });

/** The gap answer placed back into its sentence, without the "(verb)" cue. */
export function fullSentence(ex: Exercise, answer: string) {
  return ex.type === 'gap' ? ex.prompt.replace(GAP, answer).replace(/\s*\([^)]*\)/g, '') : answer;
}

export const modelAnswer = (ex: Exercise) => expand(ex.answers[0]!)[0]!;

/** The model answer as a finished sentence, for showing on screen. */
export const shownAnswer = (ex: Exercise) =>
  ex.type === 'build' || ex.type === 'transform' ? modelAnswer(ex) + (ex.cues?.includes('?') ? '?' : '.') : modelAnswer(ex);

function brokenCheck(given: string[], checks: Check[], slots?: Record<string, string>) {
  return checks.find((c) => {
    if (c.needs !== undefined && !expand(fill(c.needs, slots)).some((p) => given.some((g) => contains(g, p)))) return true;
    return c.avoid !== undefined && expand(fill(c.avoid, slots)).some((p) => given.every((g) => contains(g, p)));
  });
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
    if (verbs.has(right) || right.length < 4) continue;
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
    return { verdict: 'retype', feedback: 'Bộ gõ tiếng Việt đang bật nên chữ bị thêm dấu. Em chuyển sang tiếng Anh rồi gõ lại nhé (lần này không tính).' };
  }

  const accepted = [...new Set(ex.answers.flatMap(expand).flatMap((a) => readings(fullSentence(ex, a))))];
  // In a gap, typing the whole sentence is fine too.
  const candidates = ex.type === 'gap' ? [fullSentence(ex, raw), raw] : [raw];
  if (candidates.some((c) => readings(c).some((r) => accepted.includes(r)))) return { verdict: 'correct', feedback: ex.explain };

  const given = readings(candidates[0]!);
  const wrong = (feedback: string): Grade => ({ verdict: 'incorrect', feedback });

  const bare = missingApostrophe(raw);
  if (bare) return wrong(`"${bare}" thiếu dấu nháy đơn ('). Ví dụ: I'm, don't, she's.`);
  if (ex.source && given.some((g) => readings(ex.source!).includes(g))) return wrong('Đây vẫn là câu gốc. Em hãy viết lại theo cấu trúc đề bài yêu cầu.');
  const typo = given.map((g) => misspelt(g, accepted, ex.slots)).find(Boolean);
  if (typo) return wrong(`Gần đúng rồi! Em kiểm tra chính tả của từ "${typo}".`);
  const broken = brokenCheck(given, ex.checks ?? conceptChecks, ex.slots);
  if (broken) return wrong(fill(broken.say, ex.slots));
  const lost = ex.must?.find((m) => !expand(m).some((p) => given.some((g) => contains(g, p))));
  if (lost) return wrong(`Câu còn thiếu ý: "${expand(lost)[0]}". Em hãy dùng hết các gợi ý và giữ đúng dạng của từ.`);
  if (ex.type === 'gap') return wrong('Chưa khớp với câu này. Em đọc lại cả câu và xem gợi ý nhé.');
  if (given.some((g) => missingPreposition(g, accepted))) return wrong('Câu còn thiếu một giới từ (to, with, in, at, by...). Em đọc lại từng cụm xem thiếu ở đâu.');
  return {
    verdict: 'review',
    feedback: 'Câu của em dùng đúng cấu trúc cần luyện, nhưng cách viết này chưa có trong danh sách đáp án nên game không dám chắc. Em so với câu tham khảo nhé. Thầy cô có thể xem lại câu này.',
  };
}
