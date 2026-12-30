/**
 * Text comparison for typed answers. It only removes differences that never
 * change the grammar: case, spacing, punctuation, contractions, UK/US spelling, each/every, daily/every day.
 */
const SPELLING: Record<string, string> = {
  color: 'colour', colors: 'colours', favorite: 'favourite', center: 'centre', theater: 'theatre',
  organize: 'organise', organizes: 'organises', organized: 'organised', neighbor: 'neighbour', neighbors: 'neighbours',
  traveling: 'travelling', traveled: 'travelled', gray: 'grey', program: 'programme', lighted: 'lit', each: 'every', daily: 'every day',
};
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const MISSING_APOSTROPHE = new Set(['im', 'ill', 'ive', 'youre', 'theyre', 'hes', 'shes', 'dont', 'doesnt', 'didnt', 'isnt', 'arent', 'wasnt', 'wont', 'cant', 'thats']);

/** Every way to read the text once contractions are opened ("he's" is "he is" or "he has"). */
export function readings(text: string): string[] {
  const base = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[‘’ʼ`´]/g, "'")
    .replace(/\s+'(?=(?:m|re|ll|ve|s|d)\b)/g, "'")
    .replace(/(?<!\d)[.,:]|[.,:](?!\d)|[!?;"“”()…]/g, (m) => (m === '.' ? '' : ' '))
    .replace(/[-–—]/g, ' ')
    .replace(/\bwon't\b/g, 'will not')
    .replace(/\bcan't\b|\bcannot\b/g, 'can not')
    .replace(/n't\b/g, ' not')
    .replace(/'m\b/g, ' am')
    .replace(/'re\b/g, ' are')
    .replace(/'ll\b/g, ' will')
    .replace(/'ve\b/g, ' have');
  const words = base.split(/\s+/).filter(Boolean).map((w) => SPELLING[w] ?? (/^\d+$/.test(w) ? NUMBERS[Number(w)] ?? w : w));
  let out: string[][] = [[]];
  for (const w of words) {
    const m = /^(.+)'(s|d)$/.exec(w);
    const forms = !m ? [[w]] : m[2] === 's' ? [[m[1]!, 'is'], [m[1]!, 'has'], [w]] : [[m[1]!, 'would'], [m[1]!, 'had']];
    out = out.flatMap((sentence) => forms.map((f) => [...sentence, ...f])).slice(0, 81);
  }
  return out.map((s) => s.join(' '));
}

/** Opens {a|b|} alternatives. Groups do not nest. */
export function expand(pattern: string): string[] {
  const m = /\{([^{}]*)\}/.exec(pattern);
  if (!m) return [pattern.replace(/\s+/g, ' ').trim()];
  const [before, after] = [pattern.slice(0, m.index), pattern.slice(m.index + m[0].length)];
  return m[1]!.split('|').flatMap((option) => expand(before + option + after));
}

export const contains = (reading: string, phrase: string) =>
  readings(phrase).some((p) => ` ${reading} `.includes(` ${p} `));

export function hasVietnameseTyping(text: string) {
  return /[\u0300-\u036fđ]/i.test(text.normalize('NFD'));
}

export function missingApostrophe(text: string): string | null {
  return text.toLowerCase().match(/[a-z']+/g)?.find((w) => MISSING_APOSTROPHE.has(w)) ?? null;
}

/** Number of single-letter edits; two swapped neighbours count as one. */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  }
  return d[a.length]![b.length]!;
}
