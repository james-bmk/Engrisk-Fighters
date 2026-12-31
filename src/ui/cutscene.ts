import './cutscene.css';
import { CutscenePlayer, type Cutscene } from '../core/cutscene/cutscene';
import { SCENES } from '../game/cutscene/shots';
import { VIEW_H, VIEW_W } from '../game/pixelArt';
import { createCutsceneAudio } from './cutsceneAudio';
import { el } from './dom';

const TEXT = {
  names: { narrator: '', kai: 'Kai', hush: 'Hush', voice: '???' },
  next: 'Next (E)', skip: 'Skip (Esc)', translate: 'Tiếng Việt (V)', english: 'English only (V)',
  chapter: 'Chapter 1: The Silent Village', soon: 'To be continued', again: 'Watch again', menu: 'Main Menu',
};
const button = (label: string, testid: string, className: string, onclick: () => void) =>
  el('button', { type: 'button', testid, className, onclick: (e) => { e.stopPropagation(); onclick(); } }, label);

/** Plays a cutscene over the whole stage. `done` runs once, when it is skipped or closed. */
export function playCutscene(script: Cutscene, root: HTMLElement, soundOn: () => boolean, done: () => void, onward?: string) {
  const audio = createCutsceneAudio(soundOn);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let player = new CutscenePlayer(script);
  let vietnamese = false;
  let closed = false;
  let last = 0;
  let sounded = { shot: -1, after: false, typed: 0 };
  let drawn = '';

  const picture = el('canvas', { width: VIEW_W, height: VIEW_H, ariaHidden: 'true' });
  const c = picture.getContext('2d')!;
  const text = el('div');
  const translate = button(TEXT.translate, 'cine-vi', '', () => { vietnamese = !vietnamese; translate.blur(); words(); });
  const skip = button(TEXT.skip, 'cine-skip', '', () => close());
  const node = el('div', { className: 'cine', testid: 'cutscene', onclick: () => next() }, picture, text, el('div', { className: 'cine-top' }, translate, skip));

  function close() {
    if (closed) return;
    closed = true;
    audio.close();
    removeEventListener('keydown', keys, true);
    document.removeEventListener('visibilitychange', hidden);
    node.remove();
    done();
  }
  const atEnd = () => player.shotIndex === script.shots.length - 1;
  function next() {
    if (atEnd()) return;
    player.next();
    update();
  }
  function again() {
    player = new CutscenePlayer(script);
    sounded = { shot: -1, after: false, typed: 0 };
    update();
  }
  function keys(e: KeyboardEvent) {
    // While the story plays, no key may reach the game behind it.
    e.stopImmediatePropagation();
    if (e.code === 'Tab') return;
    const onButton = document.activeElement instanceof HTMLButtonElement && node.contains(document.activeElement);
    if (onButton && (e.code === 'Enter' || e.code === 'Space')) { if (e.repeat) e.preventDefault(); return; }
    if (!['KeyE', 'Enter', 'Space', 'ArrowRight', 'KeyV', 'Escape'].includes(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') close();
    else if (e.code === 'KeyV') translate.click();
    else next();
  }
  const hidden = () => audio.pause(document.hidden);

  /** Rebuilds the text only when something changed. */
  function words() {
    const line = player.current;
    translate.textContent = vietnamese ? TEXT.english : TEXT.translate;
    if (atEnd()) {
      const ending = player.ended || player.t > 0.8;
      const key = `end-${ending}`;
      if (drawn === key) return;
      drawn = key;
      translate.hidden = true;
      skip.hidden = true;
      text.className = '';
      text.replaceChildren(...(ending ? [el('div', { className: 'cine-end', testid: 'cine-end' },
        el('h1', {}, script.title.toUpperCase()),
        el('div', {}, el('p', {}, el('b', { className: 'gold' }, TEXT.chapter)), ...(onward ? [] : [el('p', {}, TEXT.soon)]),
          el('div', { className: 'row' }, button(onward ?? TEXT.menu, 'cine-menu', 'primary small', close), button(TEXT.again, 'cine-again', 'small', again))))] : []));
      text.querySelector('button')?.focus();
      return;
    }
    translate.hidden = skip.hidden = false;
    const key = `${player.shotIndex}-${player.line}-${player.typed}-${player.waiting}-${vietnamese}`;
    if (drawn === key) return;
    drawn = key;
    if (!line) { text.className = ''; text.removeAttribute('data-testid'); text.replaceChildren(); return; }
    text.className = `cine-text ${line.who}${line.shout ? ' shout' : ''}${player.waiting ? ' waiting' : ''}`;
    text.dataset.testid = 'cine-text';
    // The hidden rest keeps words from jumping to the next line while typing.
    text.replaceChildren(
      el('div', {}, ...(TEXT.names[line.who] ? [el('b', {}, TEXT.names[line.who])] : []),
        el('p', { className: 'en', lang: 'en' }, line.say.slice(0, player.typed), el('span', { className: 'rest' }, line.say.slice(player.typed))),
        ...(vietnamese ? [el('p', { className: 'vi', lang: 'vi' }, line.vi)] : [])),
      button(TEXT.next, 'cine-next', 'primary small', next));
  }
  function sounds() {
    if (sounded.shot !== player.shotIndex) {
      sounded = { shot: player.shotIndex, after: false, typed: 0 };
      audio.scene(player.shot.scene);
    }
    const isAfter = player.line >= player.shot.lines.length;
    if (isAfter && !sounded.after) { sounded.after = true; audio.after(player.shot.scene); }
    const step = Math.floor(player.typed / 3);
    if (player.current && step !== sounded.typed && !player.waiting) audio.letter(player.current.who);
    sounded.typed = step;
  }
  function update() {
    node.dataset.shot = player.shot.scene;
    words();
    sounds();
    const isAfter = player.shot.lines.length > 0 && player.line >= player.shot.lines.length;
    c.save();
    c.imageSmoothingEnabled = false;
    SCENES[player.shot.scene]!({ c, t: player.t, line: player.line, lineT: player.lineT, tail: isAfter ? player.lineT : -1, calm });
    c.restore();
    // Soft cut between shots.
    if (player.t < 0.25) { c.globalAlpha = 1 - player.t / 0.25; c.fillStyle = '#05030f'; c.fillRect(0, 0, VIEW_W, VIEW_H); c.globalAlpha = 1; }
  }
  function frame(now: number) {
    if (closed) return;
    // A hidden tab stops the frames, so the story waits too.
    player.tick(Math.min(0.1, last ? (now - last) / 1000 : 0));
    last = now;
    update();
    requestAnimationFrame(frame);
  }

  addEventListener('keydown', keys, true);
  document.addEventListener('visibilitychange', hidden);
  (document.activeElement as HTMLElement | null)?.blur();
  root.replaceChildren(node);
  void document.fonts.load("8px 'Press Start 2P'").catch(() => {});
  requestAnimationFrame(frame);
}
