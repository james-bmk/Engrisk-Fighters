import type { Challenge } from '../core/challenge/challenge';
import type { MatchController, Practised, Settings } from '../app/matchController';
import { el } from './dom';
import { STRINGS as S } from './strings';

const button = (label: string, onclick: () => void, testid: string, className = '') =>
  el('button', { type: 'button', onclick, testid, className }, label);

const controlsList = () =>
  el('dl', { className: 'controls' }, ...S.controls.flatMap(([key, what]) => [el('dt', {}, key), el('dd', {}, what)]));

export interface MenuActions {
  play(): void;
  back(): void;
  change(patch: Partial<Settings & { sound: boolean }>): void;
}

export function menuScreen(settings: Settings, sound: boolean, actions: MenuActions) {
  const levels = (['easy', 'normal', 'hard'] as const).map((level) =>
    button(S.levels[level], () => actions.change({ difficulty: level }), `level-${level}`, settings.difficulty === level ? 'chip selected' : 'chip'),
  );
  const toggle = (label: string, value: boolean, set: () => void, testid: string) =>
    button(`${label}: ${value ? S.on : S.off}`, set, testid, value ? 'chip selected' : 'chip');
  return el(
    'div',
    { className: 'screen menu', testid: 'menu' },
    el('h1', {}, S.modes.arena[0]),
    button(S.play, actions.play, 'play', 'primary'),
    el('div', { className: 'row' }, el('span', {}, S.opponent), ...levels),
    el(
      'div',
      { className: 'row' },
      toggle(S.challenges, settings.challenges, () => actions.change({ challenges: !settings.challenges }), 'toggle-challenges'),
      toggle(S.sound, sound, () => actions.change({ sound: !sound }), 'toggle-sound'),
    ),
    el('h2', {}, S.howTo),
    controlsList(),
    el('p', {}, S.tip),
    button(S.back, actions.back, 'back', 'chip'),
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

export interface ChallengeActions {
  answer(index: number): void;
  hint(): void;
  done(): void;
}

export function challengeScreen(c: Challenge, actions: ChallengeActions) {
  const { question, result } = c;
  const options = question.options.map((option, i) => {
    const b = button(`${i + 1}. ${option}`, () => actions.answer(i), `option-${i}`, 'option');
    if (result && i === question.answerIndex) b.classList.add('correct');
    if (c.wrongPicks.includes(i)) b.classList.add('wrong');
    b.disabled = Boolean(result) || c.wrongPicks.includes(i);
    return b;
  });
  const card = el(
    'div',
    { className: 'card' },
    el('h2', {}, S.challengeTitle[question.category]),
    ...(question.focus
      ? [el('p', { className: 'focus', testid: 'focus' }, `${S.practising}: ${question.focus.name}. ${question.focus.task ?? `${S.useStructure}: ${question.focus.structure}`}`)]
      : []),
    el('p', { className: 'prompt', testid: 'prompt' }, question.prompt),
    el('div', { className: 'options' }, ...options),
  );
  if (c.hintShown && !result) card.append(el('p', { className: 'hint', testid: 'hint' }, `${S.hintLabel}: ${question.hint}`));
  if (result) {
    const praise = !result.correct ? S.missed : result.power === 1 ? S.firstTry : S.withHint;
    card.append(
      el('p', { className: 'praise', testid: 'feedback' }, `${praise} (${Math.round(result.power * 100)}%)`),
      el('p', {}, `${S.answerIs}: ${question.options[question.answerIndex]}`),
      el('p', { className: 'hint', lang: 'vi' }, question.explanation),
      button(S.unleash, actions.done, 'unleash', 'primary'),
    );
  } else if (!c.hintShown) {
    card.append(button(S.hint, actions.hint, 'hint-button', 'chip'));
  }
  return el('div', { className: 'screen dim', testid: 'challenge' }, card);
}

export function resultsScreen(controller: MatchController, again: () => void, menu: () => void) {
  const { winner } = controller.state;
  const title = winner === 'player' ? S.win : winner === 'draw' ? S.draw : S.lose;
  const review = (p: Practised) =>
    el('li', {}, el('strong', {}, `${p.question.prompt} → ${p.question.options[p.question.answerIndex]}`), el('span', { lang: 'vi' }, p.question.explanation));
  const screen = el('div', { className: 'screen dim', testid: 'results' }, el('h1', {}, title));
  if (winner === 'opponent') screen.append(el('p', {}, S.loseSub));
  if (controller.practised.length) {
    screen.append(el('h2', {}, S.learned), el('ul', { className: 'review' }, ...controller.practised.map(review)));
  }
  screen.append(el('div', { className: 'row' }, button(S.again, again, 'again', 'primary'), button(S.menu, menu, 'to-menu', 'chip')));
  return screen;
}
