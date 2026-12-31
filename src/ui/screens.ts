import type { Challenge } from '../core/challenge/challenge';
import { BOSSES, type MatchController, type Practised, type Settings } from '../app/matchController';
import { UNLOCKS } from '../core/arena/locks';
import { bossPicture } from '../game/pictures';
import { answerInput, el } from './dom';
import { STRINGS as S } from './strings';

const button = (label: string, onclick: () => void, testid: string, className = '') =>
  el('button', { type: 'button', onclick, testid, className }, label);

const controlsList = () =>
  el('dl', { className: 'controls' }, ...S.controls.flatMap(([key, what]) => [el('dt', {}, key), el('dd', {}, what)]));

export interface MenuActions {
  play(): void;
  /** To The Voice Thief, which opens the bosses. */
  story(): void;
  back(): void;
  change(patch: Partial<Settings & { sound: boolean }>): void;
}

export function menuScreen(settings: Settings, sound: boolean, beaten: string[], open: string[], actions: MenuActions) {
  const levels = (['easy', 'normal', 'hard'] as const).map((level) =>
    button(S.levels[level], () => actions.change({ difficulty: level }), `level-${level}`, settings.difficulty === level ? 'chip selected' : 'chip'),
  );
  const toggle = (label: string, value: boolean, set: () => void, testid: string) =>
    button(`${label}: ${value ? S.on : S.off}`, set, testid, value ? 'chip selected' : 'chip');
  const chosen = BOSSES.find((b) => b.id === settings.boss)!;
  const locked = !open.includes(chosen.id);
  const need = UNLOCKS[chosen.id]!;
  const cards = BOSSES.map((b) => {
    const picture = bossPicture(b.id);
    const card = el('button', { type: 'button', className: `boss ${b === chosen ? 'selected' : ''} ${open.includes(b.id) ? '' : 'locked'}`, testid: `boss-${b.id}`, onclick: () => actions.change({ boss: b.id }) },
      picture, el('b', {}, b.name), el('span', {}, b.title), el('small', {}, open.includes(b.id) ? b.about : `${S.chapter} ${UNLOCKS[b.id]!.chapter}: ${UNLOCKS[b.id]!.goal}`));
    card.style.setProperty('--tone', b.color);
    if (beaten.includes(b.id)) card.append(el('em', { testid: `beaten-${b.id}` }, `★ ${S.beaten}`));
    else if (!open.includes(b.id)) card.append(el('em', { testid: `locked-${b.id}` }, S.locked));
    return card;
  });
  return el(
    'div',
    { className: 'screen menu page arena-menu', testid: 'menu' },
    el('header', {}, button(S.back, actions.back, 'back', 'chip'), el('h1', {}, S.chooseBoss),
      el('div', { className: 'row options-row' },
        toggle(S.challenges, settings.challenges, () => actions.change({ challenges: !settings.challenges }), 'toggle-challenges'),
        toggle(S.sound, sound, () => actions.change({ sound: !sound }), 'toggle-sound'))),
    el('div', { className: 'bosses' }, ...cards),
    el('div', { className: 'boss-tip', testid: 'boss-tip' }, el('b', {}, locked ? S.toOpen(chosen.name, need.chapter, need.goal) : chosen.tip), el('p', { className: 'vi', lang: 'vi' }, locked ? S.toOpenVi(need.chapter, need.goalVi) : chosen.tipVi)),
    el('div', { className: 'row' }, el('span', {}, S.opponent), ...levels, locked ? button(S.toStory, actions.story, 'arena-story', 'primary') : button(S.play, actions.play, 'play', 'primary')),
    controlsList(),
    el('p', { className: 'vi muted colors', lang: 'vi' }, S.colorsVi),
  );
}

export function pauseScreen(resume: () => void, menu: () => void) {
  return el(
    'div',
    { className: 'screen dim', testid: 'pause' },
    el('h1', {}, S.paused),
    controlsList(),
    el('div', { className: 'row' }, button(S.resume, resume, 'resume', 'primary'), button(S.menu, menu, 'to-menu', 'chip')),
  );
}

/** Other words for the same question screen, when it opens a chest instead of an Ultimate. */
export interface ChallengeWords {
  title: string;
  /** After a right answer, and after a missed one. */
  good: string; missed: string;
  done: string; again: string;
  /** When the game cannot judge the answer, and one more question decides. */
  unsure: string; unsureVi: string;
  timed: boolean;
  lesson?: (() => void) | undefined;
  leave?: () => void;
}
export interface ChallengeActions {
  /** A number picks an option; a string is a typed answer. */
  answer(given: number | string): void;
  draft(text: string): void;
  hint(): void;
  done(): void;
}

/** Updates the clock in place, so the buttons keep their focus. */
export function showSecondsLeft(root: ParentNode, seconds: number, total: number) {
  const clock = root.querySelector<HTMLElement>('[data-testid=timer]');
  if (!clock || clock.textContent === String(seconds)) return;
  clock.textContent = String(seconds);
  clock.style.setProperty('--left', `${(seconds / total) * 100}%`);
  clock.classList.toggle('hurry', seconds <= 5);
}

export function challengeScreen(c: Challenge, draft: string, actions: ChallengeActions, words?: ChallengeWords) {
  const { question, result } = c;
  const input = question.typed && answerInput(draft, Boolean(result), actions.draft, actions.answer);
  const options = question.typed ? [] : question.options.map((option, i) => {
    const b = button(`${i + 1}. ${option}`, () => actions.answer(i), `option-${i}`, 'option');
    if (result && i === question.answerIndex) b.classList.add('correct');
    if (c.wrongPicks.includes(i)) b.classList.add('wrong');
    b.disabled = Boolean(result) || c.wrongPicks.includes(i);
    return b;
  });
  const card = el(
    'div',
    { className: 'card' },
    el('h2', {}, words?.title ?? S.challengeTitle[question.category]),
    ...(question.focus
      ? [el('p', { className: 'focus', testid: 'focus' }, `${S.practising}: ${question.focus.name}. ${question.focus.task ?? `${S.useStructure}: ${question.focus.structure}`}`)]
      : []),
    el('p', { className: 'prompt', testid: 'prompt' }, question.prompt),
    input ?? el('div', { className: 'options' }, ...options),
  );
  if (!result && (words?.timed ?? true)) card.prepend(el('div', { className: 'timer', testid: 'timer', role: 'timer', ariaLabel: S.secondsLeft }));
  if (c.note && !result) card.append(el('p', { className: 'note', testid: 'note', lang: 'vi' }, c.note));
  if (c.hintShown && !result) card.append(el('p', { className: 'hint', testid: 'hint' }, `${S.hintLabel}: ${question.hint}`));
  if (result) {
    const praise = words && !words.timed ? (result.review ? words.unsure : result.correct ? words.good : words.missed) : result.timeUp ? S.timeUp : result.review ? (words ? S.cannotJudgeWeak : S.cannotJudge) : !result.correct ? S.missed : result.power === 1 ? S.firstTry : S.withHint;
    card.append(
      el('p', { className: result.timeUp ? 'praise late' : 'praise', testid: 'feedback' }, result.timeUp || (words && !words.timed) ? praise : `${praise} (${Math.round(result.power * 100)}%)`),
      ...(c.text && !result.timeUp ? [el('p', {}, `${S.yourAnswer}: ${c.text}`)] : []),
      el('p', {}, `${S.answerIs}: ${question.options[question.answerIndex]}`),
      el('p', { className: 'hint', lang: 'vi' }, result.review ? (words && !words.timed ? words.unsureVi : S.cannotJudgeVi) : question.explanation),
      el('div', { className: 'row' },
        ...(words?.lesson && !result.correct && !result.review ? [button(S.readLesson, words.lesson, 'read-lesson', 'small')] : []),
        button(words && !words.timed ? (result.correct ? words.done : words.again) : result.timeUp ? S.brace : S.unleash, actions.done, 'unleash', 'primary')),
    );
  } else {
    card.append(el('div', { className: 'row' },
      ...(c.hintShown ? [] : [button(input ? S.hintButton : S.hint, actions.hint, 'hint-button', 'chip')]),
      ...(input ? [button(S.check, () => actions.answer(input.value), 'check', 'primary small')] : []),
      ...(words?.leave ? [button(S.quit, words.leave, 'leave-question', 'chip')] : [])));
  }
  return el('div', { className: 'screen dim', testid: 'challenge' }, card);
}

export function resultsScreen(controller: MatchController, again: () => void, menu: () => void) {
  const { winner } = controller.state;
  const title = winner === 'player' ? S.win : winner === 'draw' ? S.draw : S.lose;
  const review = (p: Practised) =>
    el('li', {}, el('strong', {}, `${p.question.prompt} → ${p.question.options[p.question.answerIndex]}`), el('span', { lang: 'vi' }, p.question.explanation));
  const screen = el('div', { className: 'screen dim', testid: 'results' }, el('h1', {}, title));
  if (winner !== 'player') {
    screen.append(el('p', {}, S.loseSub), el('div', { className: 'boss-tip', testid: 'lose-tip' }, el('b', {}, `${S.bossTip}: ${controller.boss.tip}`), el('p', { className: 'vi', lang: 'vi' }, controller.boss.tipVi)));
  } else screen.append(el('p', { className: 'gold' }, `${controller.boss.name} · ${S.beaten} ★`));
  if (controller.practised.length) {
    screen.append(el('h2', {}, S.learned), el('ul', { className: 'review' }, ...controller.practised.map(review)));
  }
  screen.append(el('div', { className: 'row' }, button(S.again, again, 'again', 'primary'), button(S.otherBoss, menu, 'to-bosses', 'chip')));
  return screen;
}
