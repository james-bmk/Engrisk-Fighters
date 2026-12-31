import type { Attempt } from '../core/learning/attempt';
import { shownAnswer } from '../core/learning/grade';
import { dueForRetain, fighterLevel, forTeacher, masteryOf, MASTERY_NAMES, toReview, type AnswerRecord, type Progress } from '../core/learning/progress';
import { STAGES, type Concept, type LessonCard, type SkillBranch, type Stage } from '../core/learning/types';
import type { Mission } from '../core/mission/mission';
import { portrait } from '../game/pixelArt';
import { el } from './dom';
import { STRINGS as S } from './strings';

export const button = (label: string, onclick: () => void, testid: string, className = '') =>
  el('button', { type: 'button', onclick, testid, className }, label);
const vi = (text: string, className = 'vi') => el('p', { className, lang: 'vi' }, text);
const face = (who: string) => { const c = portrait(who); c.className = 'face'; return c; };

export function homeScreen(progress: Progress, concepts: Concept[], badges: string[], warmup: 'ready' | 'done' | 'none', sound: boolean, on: { open(mode: 'adventure' | 'dojo' | 'arena' | 'notebook' | 'warmup' | 'story'): void; sound(): void }) {
  const card = (mode: 'adventure' | 'dojo' | 'arena') =>
    el('button', { type: 'button', className: `mode ${mode}`, testid: `mode-${mode}`, onclick: () => on.open(mode) }, el('i'), el('b', {}, S.modes[mode][0]), el('span', {}, S.modes[mode][1]));
  const known = concepts.filter((c) => masteryOf(c, progress).level >= 3).length;
  return el('div', { className: 'screen home', testid: 'home' },
    el('h1', { className: 'logo' }, 'ENGRISK', el('br'), 'FIGHTERS'),
    el('div', { className: 'modes' }, card('adventure'), card('dojo'), card('arena')),
    el('div', { className: 'row' }, button(S.story, () => on.open('story'), 'open-story', 'small'),
      ...(warmup === 'ready' ? [button(S.warmup, () => on.open('warmup'), 'open-warmup', 'primary small')] : warmup === 'done' ? [el('span', { className: 'gold done-today', testid: 'warmup-done' }, `✓ ${S.warmupDone}`)] : [])),
    el('div', { className: 'row status' },
      el('span', { testid: 'fighter-level' }, `${S.level} ${fighterLevel(progress.xp)}`),
      el('span', {}, `Strong topics: ${known} of ${concepts.length}`),
      ...(badges.length ? [el('span', { className: 'gold', testid: 'badge', title: badges.join(', ') }, `★ ${badges.length} ${badges.length > 1 ? 'badges' : 'badge'}`)] : []),
      button(S.notebook, () => on.open('notebook'), 'open-notebook', 'chip'),
      button(`${S.sound}: ${sound ? S.on : S.off}`, on.sound, 'home-sound', 'chip')),
  );
}

export function skillTreeScreen(branches: SkillBranch[], concepts: Concept[], progress: Progress, on: { topic(c: Concept): void; back(): void }) {
  return el('div', { className: 'screen page', testid: 'skill-tree' },
    el('header', {}, button(S.back, on.back, 'back', 'chip'), el('h1', {}, S.skillTree), el('span', {}, S.skillTreeSub)),
    el('div', { className: 'tree' }, ...branches.map((b) =>
      el('section', { className: 'branch', testid: `branch-${b.id}` }, el('h2', {}, b.name), ...b.topics.map((t) => {
        const concept = concepts.find((c) => c.id === t.id);
        if (!concept) {
          return el('div', { className: `node ${t.arena ? 'arena' : 'soon'}`, testid: `topic-${t.id}` }, el('i'), el('b', {}, t.name), el('small', {}, t.arena ? S.inArena : S.comingSoon));
        }
        const { level } = masteryOf(concept, progress);
        const node = button('', () => on.topic(concept), `topic-${t.id}`, `node open level-${level}`);
        node.append(el('i'), el('b', {}, t.name), el('small', {}, MASTERY_NAMES[level]!));
        return node;
      })))),
  );
}

export function topicScreen(concept: Concept, branches: SkillBranch[], progress: Progress, now: number, on: { learn(): void; train(stage: Stage | 'retain'): void; back(): void }) {
  const m = masteryOf(concept, progress);
  const topics = branches.flatMap((b) => b.topics);
  const first = topics.find((t) => t.id === concept.id)?.after?.map((id) => topics.find((t) => t.id === id)?.name) ?? [];
  const due = dueForRetain(concept, progress, now).length;
  const step = (name: string, state: string, done: boolean, action: HTMLElement | string, about: string) =>
    el('li', { className: done ? 'done' : '' }, el('i', {}, done ? '★' : ''), el('b', {}, name), el('span', { lang: 'vi' }, about), el('em', {}, state), action);
  const about: Record<Stage, string> = { recognize: 'Chọn đáp án đúng', construct: 'Tự gõ từ, tự viết câu', apply: 'Dùng trong tình huống mới' };
  return el('div', { className: 'screen page', testid: 'topic' },
    el('header', {}, button(S.back, on.back, 'back', 'chip'), el('h1', {}, concept.name), el('span', { testid: 'topic-level' }, MASTERY_NAMES[m.level]!)),
    vi(concept.summary, 'vi big'),
    ...(first.length ? [el('p', { className: 'muted' }, `${S.after}: ${first.join(', ')}`)] : []),
    el('ol', { className: 'path' },
      step(S.stages.learn, m.learned ? '✓' : '', m.learned, button(S.readLesson, on.learn, 'learn', m.learned ? 'chip' : 'primary small'), 'Đọc giải thích và ví dụ'),
      ...STAGES.map((s) => step(S.stages[s], `${Math.min(m.stages[s], m.needed)}/${m.needed}`, m.stages[s] >= m.needed, button(S.train, () => on.train(s), `train-${s}`, 'chip'), about[s])),
      step(S.stages.retain, due ? `${due}` : '', m.retained, due ? button(S.train, () => on.train('retain'), 'train-retain', 'chip') : '', 'Sau 3 ngày làm lại, vẫn nhớ')),
    vi(`Để qua một bước, em cần tự làm đúng ${m.needed} ${concept.words ? 'từ' : 'bài'} ngay lần đầu, không xem gợi ý. Bài nào sai thì làm lại cho đúng nhé.`, 'vi muted'),
  );
}

function lessonBody(card: LessonCard) {
  return [
    el('h2', {}, card.title),
    vi(card.text, 'vi big'),
    ...(card.parts ? [el('div', { className: 'parts' }, ...card.parts.map((p) => el('span', { className: p.role }, p.text)))] : []),
    ...(card.examples ?? []).map((e) => el('div', { className: 'example' }, el('b', {}, e.en), el('span', { lang: 'vi' }, e.vi))),
    ...(card.mistake ? [el('div', { className: 'mistake' }, el('p', { className: 'wrong' }, `✗ ${card.mistake.wrong}`), el('p', { className: 'right' }, `✓ ${card.mistake.right}`), vi(card.mistake.why))] : []),
  ];
}

export function lessonScreen(name: string, cards: LessonCard[], index: number, on: { next(): void; back?: (() => void) | undefined }) {
  return el('div', { className: 'screen dim', testid: 'lesson' },
    el('div', { className: 'window lesson' },
      el('div', { className: 'title' }, el('span', {}, `${S.stages.learn}: ${name}`), el('span', {}, `${index + 1} / ${cards.length}`)),
      ...lessonBody(cards[index]!),
      el('div', { className: 'row end' }, ...(on.back ? [button(S.back, on.back, 'lesson-back', 'chip')] : []), button(S.continueKey, on.next, 'lesson-next', 'primary small'))),
  );
}

export interface ExerciseView { heading: string; attempt: Attempt; draft: string }
export function exerciseScreen({ heading, attempt: a, draft }: ExerciseView, on: { submit(answer: string): void; hint(): void; next(): void; draft(text: string): void; quit?: (() => void) | undefined }) {
  const e = a.exercise;
  const done = a.done;
  const typed = e.type !== 'choice';
  const input = el('input', {
    type: 'text', value: draft, testid: 'answer', disabled: Boolean(done), placeholder: S.typeHere, spellcheck: false, maxLength: 200,
    oninput: () => on.draft(input.value),
    onkeydown: (ev) => { if (ev.key === 'Enter' && !ev.isComposing && !ev.repeat) { ev.preventDefault(); on.submit(input.value); } },
  });
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('aria-label', S.typeHere);
  const verdict = done && (done.verdict === 'review' ? S.verdict.review : S.verdict[done.support as keyof typeof S.verdict]);
  const tone = !done ? 'bad' : done.verdict === 'review' ? 'unsure' : done.verdict === 'correct' ? 'good' : 'shown';
  return el('div', { className: 'screen dim', testid: 'exercise' },
    el('div', { className: 'window exercise' },
      el('div', { className: 'title' }, el('span', {}, heading), ...(on.quit && !done ? [button(S.quit, on.quit, 'quit', 'chip tiny')] : [])),
      el('p', { className: 'task', testid: 'task' }, e.task),
      ...(e.source ? [el('p', { className: 'source' }, e.source)] : []),
      el('p', { className: e.type === 'choice' || e.type === 'gap' ? 'prompt' : 'vi', testid: 'prompt' }, e.prompt),
      ...(e.cues ? [el('div', { className: 'cues', testid: 'cues' }, ...e.cues.map((c) => el('span', {}, c)))] : []),
      typed ? input : el('div', { className: 'options' }, ...e.options!.map((o, i) => {
        const b = button(`${i + 1}. ${o.text}`, () => on.submit(o.text), `option-${i}`, 'option');
        if (done && o.text === e.answers[0]) b.classList.add('correct');
        if (a.wrong.includes(o.text)) b.classList.add('wrong');
        b.disabled = Boolean(done) || a.wrong.includes(o.text);
        return b;
      })),
      ...(!done && a.hints ? [el('ul', { className: 'hints', testid: 'hints', lang: 'vi' }, ...e.hints.slice(0, a.hints).map((h) => el('li', {}, h)))] : []),
      ...(a.last && !done ? [el('div', { className: `result ${a.last.verdict === 'retype' ? 'unsure' : tone}`, testid: 'feedback' }, ...(a.last.verdict === 'incorrect' ? [el('b', {}, S.notYet)] : []), vi(a.last.feedback))] : []),
      ...(done ? [el('div', { className: `result ${tone}`, testid: 'feedback' },
        el('b', { testid: 'verdict' }, verdict!),
        ...(typed && a.answer && done.support !== 'revealed' ? [el('p', {}, `${S.yourAnswer}: ${a.answer}`)] : []),
        ...(typed || done.support === 'revealed' ? [el('p', { testid: 'model' }, `${S.model}: ${shownAnswer(e)}`)] : []),
        vi(done.verdict === 'review' ? a.last!.feedback : e.type === 'choice' && a.last?.verdict === 'correct' ? a.last.feedback : e.explain))] : []),
      el('div', { className: 'row end' },
        ...(done ? [button(S.continueKey, on.next, 'continue', 'primary small')]
          : [button(S.hintN(a.hints), on.hint, 'hint', 'chip'), ...(typed ? [button(S.check, () => on.submit(input.value), 'check', 'primary small')] : [])]))),
  );
}

/* Daily warm-up. */
export function welcomeScreen(topics: string[], count: number, on: { start(): void; later(): void }) {
  return el('div', { className: 'screen dim', testid: 'welcome' },
    el('div', { className: 'window' },
      el('div', { className: 'title' }, el('span', {}, S.warmup)),
      el('div', { className: 'welcome' }, face('Mia'), el('div', {}, el('h2', {}, S.welcome),
        vi(`Trước khi chơi, mình nhớ lại bài cũ một chút nhé. Chỉ ${count} câu thôi, khoảng 3 phút.`, 'vi big'),
        el('p', { className: 'muted' }, topics.join('  ·  ')))),
      el('div', { className: 'row end' }, button(S.later, on.later, 'warmup-later', 'chip'), button(S.warmupStart, on.start, 'warmup-start', 'primary small'))));
}

/** Say it aloud first, then check. Not graded: it only wakes the memory up. */
export function recallScreen(sentence: { en: string; vi: string }, shown: boolean, on: { show(): void; done(remembered: boolean): void }) {
  return el('div', { className: 'screen dim', testid: 'recall' },
    el('div', { className: 'window' },
      el('div', { className: 'title' }, el('span', {}, S.remember)),
      vi('Nói to câu này bằng tiếng Anh, rồi bấm nút để xem em nói đúng chưa.'),
      el('p', { className: 'source', lang: 'vi' }, sentence.vi),
      ...(shown ? [el('p', { className: 'source right', testid: 'recall-answer' }, sentence.en)] : []),
      el('div', { className: 'row end' }, ...(shown
        ? [button(S.forgot, () => on.done(false), 'recall-no', 'chip'), button(S.gotIt, () => on.done(true), 'recall-yes', 'primary small')]
        : [button(S.showIt, on.show, 'recall-show', 'primary small')]))));
}

export function warmupEndScreen(alone: number, all: number, tomorrow: number, xp: number, next: () => void) {
  return el('div', { className: 'screen dim', testid: 'warmup-end' },
    el('div', { className: 'window' },
      el('div', { className: 'title' }, el('span', {}, S.warmupEnd)),
      el('p', { className: 'prompt' }, `${S.aloneCount(alone, all)}  ·  +${xp} XP`),
      vi(alone === all ? 'Em nhớ hết! Những câu này sẽ quay lại sau vài ngày để xem em còn nhớ không.' : 'Câu nào cần gợi ý sẽ quay lại vào ngày mai. Gặp lại vài lần là em nhớ thôi.'),
      ...(tomorrow ? [vi(`Ngày mai có ${tomorrow} câu chờ em ôn lại.`)] : []),
      el('div', { className: 'row end' }, button(S.continueKey, next, 'warmup-close', 'primary small'))));
}

export function missionList(missions: Mission[], progress: Progress, on: { start(m: Mission): void; back(): void }) {
  return el('div', { className: 'screen page', testid: 'missions' },
    el('header', {}, button(S.back, on.back, 'back', 'chip'), el('h1', {}, S.chooseMission)),
    el('div', { className: 'missions' }, ...missions.map((m, i) => {
      const saved = progress.mission[m.id];
      return el('section', { className: 'branch' }, el('small', {}, `Chapter ${i + 1}`), el('h2', {}, m.name), el('p', {}, m.about),
        el('p', { className: 'muted' }, `${S.practises}: ${m.practises}`),
        el('p', { className: 'gold' }, saved?.done ? `★ ${m.badge}` : ''),
        button(saved?.step ? S.continueMission : saved?.done ? S.replay : S.startMission, () => on.start(m), `mission-${m.id}`, 'primary small'));
    })));
}

export function sessionScreen(concept: Concept, results: Attempt[], on: { again(): void; done(): void }) {
  const alone = results.filter((r) => r.done?.verdict === 'correct' && r.done.support === 'independent').length;
  return el('div', { className: 'screen dim', testid: 'session-done' },
    el('div', { className: 'window' },
      el('div', { className: 'title' }, el('span', {}, `${S.sessionDone}: ${concept.name}`)),
      el('p', { className: 'prompt' }, S.aloneCount(alone, results.length)),
      vi(alone === results.length ? 'Em tự làm đúng tất cả. Vài ngày nữa quay lại thử xem còn nhớ không nhé.' : 'Những câu cần gợi ý đã nằm trong Notebook. Làm lại một lần nữa là em sẽ nhớ lâu hơn.'),
      el('div', { className: 'row end' }, button(S.again, on.again, 'again', 'chip'), button(S.continueKey, on.done, 'session-continue', 'primary small'))));
}

export interface NotebookEntry { record: AnswerRecord; task: string; model: string; explain: string; topic: string }
export function notebookScreen(progress: Progress, describe: (r: AnswerRecord) => NotebookEntry | null, on: { back(): void; practise(): void; reset(): void }) {
  const review = toReview(progress).flatMap((r) => describe(r) ?? []);
  const teacher = forTeacher(progress).flatMap((r) => describe(r) ?? []);
  const text = teacher.map((t) => `[${t.topic}] ${t.task}\nStudent: ${t.record.answer}\nExample: ${t.model}`).join('\n\n');
  const box = el('textarea', { readOnly: true, value: text, testid: 'teacher-text', rows: 5 });
  const copy = button(S.copy, () => {
    box.select();
    navigator.clipboard?.writeText(text).then(() => { copy.textContent = S.copied; }, () => undefined);
  }, 'copy-teacher', 'chip');
  const reset = button(S.reset, () => { if (reset.dataset.sure) on.reset(); else { reset.dataset.sure = '1'; reset.textContent = S.resetSure; } }, 'reset', 'chip tiny');
  return el('div', { className: 'screen page', testid: 'notebook' },
    el('header', {}, button(S.back, on.back, 'back', 'chip'), el('h1', {}, S.notebook), el('span', {}, `${S.level} ${fighterLevel(progress.xp)} (${progress.xp} XP)`)),
    el('div', { className: 'row' }, el('h2', {}, S.reviewTitle), ...(review.length ? [button(S.practiseAgain, on.practise, 'practise-again', 'primary small')] : [])),
    review.length ? el('ul', { className: 'review', testid: 'review-list' }, ...review.map((r) => el('li', {},
      el('small', {}, r.topic),
      ...(r.record.wrong.length ? [el('p', { className: 'wrong' }, `✗ ${r.record.wrong.at(-1)}`)] : []),
      el('p', { className: 'right' }, `✓ ${r.model}`), el('span', { lang: 'vi' }, r.explain)))) : el('p', {}, S.reviewEmpty),
    ...(teacher.length ? [el('div', { className: 'row' }, el('h2', {}, S.teacherTitle), copy), box] : []),
    el('div', { className: 'row trial' }, el('span', { testid: 'trial-note' }, S.trialSave), reset),
  );
}

/* Adventure overlays. */
export function dialogue(who: string, text: string, viText: string | undefined, showVi: boolean, on: { next(): void; translate(): void }) {
  return el('div', { className: 'dialogue', testid: 'dialogue' }, face(who),
    el('div', { className: 'speech' }, el('b', {}, who), el('p', { testid: 'speech' }, text), ...(showVi && viText ? [vi(viText)] : [])),
    el('div', { className: 'talk-buttons' }, button(S.talkNext, on.next, 'talk-next', 'primary small'),
      ...(viText ? [button(showVi ? S.english : S.translate, on.translate, 'translate', 'chip tiny')] : [])));
}

export function noticeScreen(notice: Mission['notice'], close: () => void) {
  return el('div', { className: 'screen dim', testid: 'notice' },
    el('div', { className: 'notice' }, el('h2', {}, notice.title), ...notice.lines.map((l) => el('p', {}, l)), vi(notice.words), button(S.continueKey, close, 'notice-close', 'primary small')));
}

export function questHud() {
  const goal = el('p', { testid: 'goal' });
  const plan = el('p', { className: 'plan', testid: 'plan' });
  const prompt = el('div', { className: 'use', testid: 'use', hidden: true });
  const node = el('div', { className: 'quest', hidden: true }, el('div', { className: 'goal' }, el('b', {}, S.goal), goal, plan), prompt, el('div', { className: 'help' }, S.villageControls));
  return {
    node,
    update(mission: Mission, step: number, sentences: string[]) {
      goal.textContent = mission.steps[step]?.goal ?? '';
      plan.textContent = sentences[0] ? `You said: ${sentences[0]}` : '';
      plan.hidden = !sentences[0];
    },
    near(place: { label: string; x: number; y: number } | null, zoom: number) {
      prompt.hidden = !place;
      if (!place) return;
      prompt.textContent = `E: ${place.label}`;
      prompt.style.left = `${Math.min(850, Math.max(110, place.x * zoom))}px`;
      prompt.style.top = `${place.y * zoom + 14}px`;
    },
  };
}

export function missionPause(mission: Mission, on: { resume(): void; menu(): void }) {
  return el('div', { className: 'screen dim', testid: 'pause' },
    el('h1', {}, S.paused), el('p', {}, S.villageControls), el('h2', {}, S.usefulWords), vi(mission.words, 'vi big narrow'),
    el('div', { className: 'row' }, button(S.resume, on.resume, 'resume', 'primary'), button(S.menu, on.menu, 'to-menu', 'chip')));
}

export function missionDone(mission: Mission, sentences: string[], xp: number, total: number, on: { fight(): void; dojo(): void; menu(): void }) {
  return el('div', { className: 'screen finish', testid: 'mission-done' },
    el('div', { className: 'window' },
      el('h1', {}, S.missionDone),
      el('div', { className: 'badge' }, el('i'), el('b', {}, mission.badge), el('span', { testid: 'mission-xp' }, `+${xp} XP  ·  ${S.level} ${fighterLevel(total)}`)),
      el('h2', {}, S.sentences),
      el('ul', { className: 'made', testid: 'made' }, ...sentences.map((s) => el('li', {}, s))),
      vi('Những câu này đã làm thay đổi cả ngôi làng. Vào Dojo luyện thêm để nhớ lâu hơn nhé.'),
      el('div', { className: 'row end' }, button(S.menu, on.menu, 'to-menu', 'chip'), button(S.modes.dojo[0], on.dojo, 'to-dojo', 'chip'), button(S.fightBoss, on.fight, 'fight-boss', 'primary small'))));
}
