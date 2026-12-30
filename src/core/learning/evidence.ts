import { contains, expand, readings } from './text';

/**
 * A rule in the content is written for the expected sentence, so breaking it does not
 * prove a mistake: "My older sister is..." has no "my sister is". These functions look
 * for the mistake itself. Without one, a sentence the learner wrote goes to Needs review.
 */
const BE = new Set(['am', 'is', 'are', 'was', 'were']);
const DO = new Set(['do', 'does', 'did']);
const isAux = (w?: string) => w !== undefined && (BE.has(w) || DO.has(w));
/** Other ways to build the verb, for example "gets cleaned" or "must be cleaned". */
const OTHER_BE = new Set(['be', 'been', 'being', 'get', 'gets', 'got', 'was', 'were']);
const STRUCTURE = new Set(['going', 'to', 'will', 'not', 'never']);
export const DETERMINERS = new Set(['a', 'an', 'the', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'this', 'that', 'these', 'those', 'some']);
export const PREPOSITIONS = new Set(['to', 'at', 'in', 'on', 'with', 'by', 'for', 'from', 'of', 'under', 'behind']);
const JOINS = new Set(['and', 'or', ...PREPOSITIONS]);
/** Words that never carry a missing idea on their own. */
const SMALL = new Set([...DETERMINERS, ...BE, ...DO, 'going', 'will', 'not', 'never', 'have', 'has']);
const TIME = ['at', 'on', 'in'];

/** "walks", "walked" and "walking" have the same base. */
const base = (w: string) => w.replace(/ies$/, 'y').replace(/^(go|.{3,}?)(es|s|ed|ing|e)$/, '$1').replace(/(.)\1$/, '$1');

function sameVerb(typed: string, right: string, slots: Record<string, string>) {
  if (base(typed) === base(right)) return true;
  const forms = [slots.verb, slots.past, slots.vs, slots.v3, slots.ing].filter((f) => f !== undefined);
  if (!forms.includes(right)) return false;
  // "wrote" for "written": an irregular verb in another form.
  const irregular = right === slots.v3 && !right.endsWith('ed') && typed.slice(0, 2) === right.slice(0, 2) && Math.abs(typed.length - right.length) <= 3;
  return irregular || forms.some((f) => base(f) === base(typed));
}

/** The word before position i, looking past "the", "my"... */
function before(words: string[], i: number) {
  let k = i - 1;
  while (DETERMINERS.has(words[k] ?? '')) k--;
  return words[k];
}

/** The right words are there side by side, but am/is/are/do/does/did or the verb form is not what the phrase needs. */
function wrongForm(words: string[], phrase: string[], slots: Record<string, string>) {
  if (phrase.includes('not') && words.includes('never')) return false;
  const hasAux = phrase.some(isAux);
  const isContent = (w: string) => !isAux(w) && !(hasAux && w === 'not');
  const content = phrase.filter(isContent);
  if (content.every((w) => STRUCTURE.has(w))) return !phrase.some((w) => BE.has(w)) || !words.some((w) => OTHER_BE.has(w));
  const endsInAux = !isContent(phrase.at(-1)!);
  const kept = words.flatMap((w, i) => (isContent(w) ? [i] : []));
  return kept.some((start, k) => {
    const at = kept.slice(k, k + content.length);
    const last = at.at(-1)!;
    const fits = at.length === content.length && at.every((i, n) => words[i] === content[n] || (n === content.length - 1 && !endsInAux && sameVerb(words[i]!, content[n]!, slots)));
    if (!fits) return false;
    const previous = before(words, start);
    if (endsInAux) {
      const next = words[last + 1];
      const needsBe = phrase.some((w) => BE.has(w));
      // "They are cleaned the classroom": the thing comes after the verb, with no verb of its own.
      const tooLate = needsBe && !isAux(previous) && words.slice(0, start).some((w) => BE.has(w)) && !words.slice(last).some((w) => isAux(w) || OTHER_BE.has(w));
      if (tooLate) return true;
      return !JOINS.has(previous ?? '') && (needsBe ? isAux(next) || next === 'not' : DO.has(next ?? '') || next === 'not');
    }
    // "My sister and I are", "a friend of my sister is", "There are two boys swimming".
    if (JOINS.has(previous ?? '') || (hasAux && !isAux(phrase[0]) && isAux(previous))) return false;
    // "He did go" and "He was going" are good English, only not the form in this lesson.
    const helper = words[last - 1] ?? '';
    return hasAux || !(DO.has(helper) || (BE.has(helper) && words[last]!.endsWith('ing')));
  });
}

function wrongComparison(words: string[], phrase: string, comp: string) {
  if (words.includes('as')) return false;
  const most = comp.startsWith('most ') || comp.endsWith('est');
  if (phrase === comp) {
    const plain = (w: string) => w.replace(/(er|est)$/, '');
    const word = plain(comp.split(' ').at(-1)!);
    return words.some((w) => plain(w) === word) && (words.includes('than') !== most || !words.some((w) => BE.has(w)));
  }
  const at = ` ${words.join(' ')} `.split(` ${comp} `);
  if (at.length < 2) return false;
  return most ? BE.has(at[0]!.split(' ').at(-1)!) : ['then', 'that', 'from'].includes(at[1]!.split(' ')[0]!);
}

/** True when the answer shows a real mistake against a phrase it should have. */
export function provesMistake(given: string[], pattern: string, slots: Record<string, string> = {}) {
  const all = expand(pattern).flatMap(readings);
  // In "{went|did}" the verb is what tells a mistake from another good sentence.
  const withVerb = all.filter((p) => p.split(' ').some((w) => !isAux(w) && !STRUCTURE.has(w)));
  const phrases = withVerb.length ? withVerb : all;
  return given.every((g) => {
    const words = g.split(' ');
    return phrases.some((p) => {
      if (slots.comp && p.includes(slots.comp)) return wrongComparison(words, p, slots.comp);
      if (slots.phrase && TIME.includes(p.split(' ')[0]!)) return TIME.some((t) => ` ${g} `.includes(` ${p.replace(/^\w+/, t)} `));
      return wrongForm(words, p.split(' '), slots);
    });
  });
}

/**
 * A required idea was not found word for word. It may still be there in other words:
 * "our classroom" for "the classroom", or "to her school" for "to school".
 */
export function saidAnotherWay(given: string[], pattern: string, unsure: boolean) {
  return expand(pattern).flatMap(readings).some((p) => {
    const need = p.split(' ').filter((w) => !DETERMINERS.has(w) && !PREPOSITIONS.has(w));
    const same = (a: string, b: string) => a === b || (need.length === 1 && base(a) === base(b));
    return given.some((g) => {
      const words = g.split(' ');
      if (!need.every((n) => words.some((w) => same(w, n)))) return false;
      if (unsure || !PREPOSITIONS.has(p.split(' ')[0]!)) return true;
      const at = words.findIndex((w) => same(w, need[0]!));
      return words.slice(Math.max(0, at - 3), at).some((w) => PREPOSITIONS.has(w));
    });
  });
}

/** "every mornings" and "everyday" for "every morning" and "every day": the idea is there, written wrong. */
export function misspellsEvery(given: string[], pattern: string) {
  return expand(pattern).some((p) => p.startsWith('every ') && given.some((g) => contains(g, `${p}s`) || contains(g, p.replace(' ', ''))));
}

/**
 * True when the answer only leaves words out of an accepted answer. Any other word, or one more
 * preposition ("in the morning" for "every morning"), may carry the missing idea, so then the game
 * cannot say it was left out. Words copied from the question's own sentence are not a new idea.
 */
export function onlyLeavesOut(given: string[], accepted: string[], source: string) {
  const ideas = (text: string) => text.split(' ').filter((w) => !SMALL.has(w)).map(base);
  const copied = new Set(ideas(source));
  return given.some((g) => accepted.some((a) => {
    const left = ideas(a);
    return ideas(g).every((w) => {
      const at = left.indexOf(w);
      if (at >= 0) left.splice(at, 1);
      return at >= 0 || copied.has(w);
    });
  }));
}
