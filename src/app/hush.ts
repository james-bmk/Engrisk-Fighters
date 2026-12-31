import opening from '../../content/cutscenes/opening.json';
import { answer, answerText, createChallenge, POWER, showHint, timeUp, type Challenge } from '../core/challenge/challenge';
import { openBosses } from '../core/arena/locks';
import { areaSpec, ELEMENTS, elementSpec, FOES, ITEMS, QUESTS, STORY, type Quest, type TalkLine } from '../core/hush/content';
import { createWorld, dropLoot, heal, placeProps, releaseUltimate, step, TPS, type GameEvent, type HeroInfo, type World } from '../core/hush/engine';
import { addToBag, BAG_SIZE, breakDown, buyPotion, chestLoot, claimChest, heroStats, monsterLoot, nameOf, questItem, sell, takeOff, upgrade, wear, type Loot } from '../core/hush/loot';
import { buildArea, centre, TILE } from '../core/hush/map';
import { acceptQuest, countKill, finishQuest, questCount, questState, running } from '../core/hush/quests';
import { activeRanks, advanceStory, allTrue, flagOf, gainXp, has, isOpen, newSave, noteTopic, setFlag, unlockSkill, upgradeSkill, weakTopics, type HushSave } from '../core/hush/save';
import type { Element, Item, Prop, SkillKey, Step } from '../core/hush/types';
import type { Cutscene } from '../core/cutscene/cutscene';
import type { Progress } from '../core/learning/progress';
import type { Concept } from '../core/learning/types';
import { nextArenaQuestion, type ArenaItem } from '../core/questions/arena';
import { shuffle } from '../core/questions/build';
import type { Question } from '../core/questions/types';
import { HushScene } from '../game/hush/scene';
import { playCutscene } from '../ui/cutscene';
import { bagScreen, chapterCard, createHero, creditsScreen, endingScreen, fallenScreen, hushHud, mapScreen, markOf, pauseHush, portraitOf, questsScreen, rewardScreen, skillFound, skillsScreen, T, talkedTo, tellScreen, type AskKind, type Mark, type Panel } from '../ui/hush';
import { challengeScreen, showSecondsLeft } from '../ui/screens';
import type { createSound } from '../ui/sound';
import { dialogue } from '../ui/study';
import { createHushInput, isTyping } from './input';
import type { Screen, Study } from './study';

const HURT = { easy: 0.6, normal: 1, hard: 1.4 } as const;
/** How often a question is typed instead of chosen. It grows with the chapters; every topic is used in all of them. */
const TYPED = [0.3, 0.5, 0.65];
const ULTIMATE_SECONDS = 30;
/** A campfire fills the potions up to this many. */
const REFILL = 3;

interface Deps {
  progress: Progress; study: Study; screen: Screen; cover: HTMLElement; layer: HTMLElement; pool: ArenaItem[]; concepts: Concept[]; rng: () => number;
  sound: ReturnType<typeof createSound>; /** Puts the adventure's scene on stage. */
  wake(): void; home(): void; seconds?: number;
}

/** Runs the adventure: joins the fight, the story, the English and the screens. */
export function createHush(d: Deps) {
  const { progress, screen } = d;
  const input = createHushInput();
  const hud = hushHud();
  let world: World | null = null;
  let save: HushSave = progress.hush ?? newSave('', 'fire');
  let active = false;
  /** Something is on top of the game: a talk, a question or a panel. */
  let busy = false;
  let paused = false;
  let panel: Panel | 'shop' | null = null;
  let selected: number | null = null;
  let showVi = false;
  let near: Prop | null = null;
  /** True once the hero has stepped away from the way they came in. */
  let armed = false;
  /** Groups beaten during this visit. They stay beaten if the hero falls. */
  let fallen = new Set<string>();
  /** The Ultimate question on screen, and its clock. */
  let clock: { left: number; tick(): void } | null = null;
  /** Restarting or leaving ends every talk that still waits. */
  let visit = 0;
  let queue: Promise<void> = Promise.resolve();
  let waiting = 0;
  /** Defeats in a row in one area. After the second, monsters hit softer. */
  let falls = 0;

  const area = () => world!.area.spec;
  const questOf = (id: string) => QUESTS.find((q) => q.id === id)!;
  const visible = (p: Prop) => allTrue(save, p.when) && (p.type !== 'find' || questState(save, questOf(p.quest!)) === 'on');
  const persist = () => {
    if (world) save.area = area().id;
    progress.hush = save;
    d.study.save();
  };
  const isDone = (p: Prop, a = area().id): boolean => {
    switch (p.type) {
      case 'camp': return save.camps.includes(`${a}/${p.id}`);
      case 'captive': return has(save, `free:${p.id}`);
      case 'stone': return has(save, `stone:${p.id}`);
      case 'crystal': return has(save, `crystal:${p.id}`);
      case 'shrine': return p.id === 'shrine-u2' ? has(save, 'ultimate:back') : save.ranks[p.skill!] > 0;
      case 'boss': return has(save, `boss:${p.foe}`);
      case 'foes': return fallen.has(`${a}/${p.id}`);
      case 'door': return isOpen(save, a, p);
      case 'exit': return allTrue(save, p.needs);
      default: return has(save, flagOf(a, p));
    }
  };
  const info = (): HeroInfo => ({ element: elementSpec(save.element), ranks: activeRanks(save), stats: heroStats(save) });

  /** Tests can move the game's time themselves, so that every run is the same. */
  let manual = false;
  const scene = new HushScene({
    tick: () => (manual ? null : tick()),
    world: () => (active ? world : null),
    prop: (p) => ({ visible: visible(p), on: p.type === 'npc' ? true : isDone(p), sign: signOf(p) }),
    goal: () => (busy || paused || world?.foes.some((f) => f.spec.boss && f.state !== 'sleep') ? null : goalPoint()),
    companion: () => (has(save, 'ultimate:stolen') ? 'none' : 'echo'),
    rendered() {
      if (!world) return;
      hud.update(world, save, world.info, marks);
      const cam = scene.cameras.main;
      if (busy || paused || !near) return hud.prompt(null);
      const { x, y } = world.hero;
      hud.prompt(`E: ${promptOf(near)}`, (x - cam.worldView.x) * cam.zoom, (y - cam.worldView.y) * cam.zoom + 30);
    },
  });
  scene.items = ITEMS;

  /** Yellow: has a side quest. Green: waits for the hero to come back, or for a message. */
  function signOf(p: Prop): string | undefined {
    if (p.type !== 'npc' && !(p.type === 'captive' && isDone(p))) return undefined;
    const me = `${area().id}/${p.id}`;
    if (QUESTS.some((q) => 'to' in q.target && q.target.to === me && questState(save, q) === 'on')) return '#8ff09a';
    const mine = QUESTS.find((q) => q.giver === me);
    const state = mine && questState(save, mine);
    return state === 'new' ? '#ffd166' : state === 'ready' ? '#8ff09a' : undefined;
  }
  function promptOf(p: Prop) {
    if (p.type === 'camp' && isDone(p)) return T.rest;
    if (p.type === 'captive' && isDone(p)) return T.uses.npc!;
    if (p.type === 'chest' && save.held?.[`${area().id}/${p.id}`]) return T.take;
    return T.uses[p.type] ?? 'Look';
  }

  /* ---- Places ---- */
  /** The way to the goal: the thing itself, or the exit that leads there. */
  let arrow = '';
  function goalProp(): Prop | null {
    const now = STORY.steps[save.step];
    if (!now || !world) return null;
    const here = area().id;
    const list = [now.prop ?? []].flat();
    const target = () => {
      const props = list.map((id) => areaSpec(now.area).props.find((p) => p.id === id)!).filter((p) => allTrue(save, p.when) && !(p.type !== 'exit' && isDone(p, now.area)));
      if (['free', 'stones', 'lights', 'fight'].includes(now.id)) {
        const h = world!.hero;
const far = (p: Prop) => Math.hypot(centre(p).x - h.x, centre(p).y - h.y);
        const [nearest] = props.sort((a, b) => far(a) - far(b));
        // The arrow stays on one goal, unless another is much nearer. It must not jump to and fro on a river bank.
        const kept = props.find((p) => p.id === arrow);
        const best = nearest && kept && far(nearest) > far(kept) * 0.6 ? kept : nearest;
        arrow = best?.id ?? '';
        return best ?? null;
      }
      return props[0] ?? null;
    };
    if (now.area === here) return target();
    // A short search over the exits of all areas.
    const from = new Map<string, string>([[here, '']]);
    const queue = [here];
    for (const id of queue) for (const p of areaSpec(id).props) if (p.type === 'exit' && !from.has(p.to!)) { from.set(p.to!, from.get(id) || p.id); queue.push(p.to!); }
    return area().props.find((p) => p.id === from.get(now.area)) ?? null;
  }
  const goalPoint = () => { const p = goalProp(); return p ? { x: (p.x + (p.w ?? 1) / 2) * TILE, y: centre(p).y } : null; };
  function marks(): Mark[] {
    const list = area().props.filter(visible).map((p) => markOf(p, isDone(p))).filter((m): m is Mark => m !== null);
    for (const p of area().props) { const color = signOf(p); if (color) list.push({ x: p.x + 0.5, y: p.y + 0.5, color, size: 1.3 }); }
    const g = goalPoint();
    return g ? [...list, { x: g.x / TILE, y: g.y / TILE, color: '#ff5ad0', size: 1.6 }] : list;
  }

  const hurtBy = () => HURT[save.difficulty] * Math.max(0.5, 1 - 0.12 * Math.max(0, falls - 1));
  function enter(id: string, at: string, o: { hp?: number; energy?: number; quiet?: boolean } = {}) {
    if (!world || area().id !== id) { fallen = new Set(); if (world?.hero.action !== 'dead') falls = 0; }
    const spec = areaSpec(id);
    const p = spec.props.find((x) => x.id === at) ?? spec.props[0]!;
    const built = buildArea(spec);
    const c = { x: (p.x + (p.w ?? 1) / 2) * TILE, y: centre(p).y };
    // Step out of the doorway, into the open side.
    const down = p.type !== 'exit' ? 1.3 : p.look && p.look !== 'stairs' ? 1.4 : p.y < spec.h / 2 ? 2.6 : -2.2;
    const stats = heroStats(save);
    world = createWorld({ area: built, at: { x: c.x, y: c.y + down * TILE }, info: info(), hp: o.hp ?? stats.maxHp, energy: o.energy ?? 0, foes: FOES, elements: ELEMENTS, hurtBy: hurtBy(), ally: has(save, 'boss:kai'), take, rng: d.rng });
    world.hero.fy = Math.sign(down);
    armed = false;
    near = null;
    place();
    scene.setWeapon(ITEMS, save.equip.weapon);
    scene.open(world, world.info.element);
    hud.start(save);
    input.settle();
    setFlag(save, `been:${id}`);
    if (!o.quiet) hud.place(spec.name, spec.vi);
    persist();
  }
  const place = () => placeProps(world!, visible, (p) => isOpen(save, area().id, p), (p) => (p.type === 'boss' ? has(save, `boss:${p.foe}`) : fallen.has(`${area().id}/${p.id}`)));
  /** After anything that changes doors, people or the hero. */
  function refresh() {
    if (!world) return;
    progress.hush = save;
    for (const name of openBosses(progress)) hud.toast(`Boss Arena: ${name} is open!`, 'r2');
    const before = world.info.stats.maxHp;
    world.info = info();
    world.hero.hp = Math.min(world.info.stats.maxHp, world.hero.hp + Math.max(0, world.info.stats.maxHp - before));
    place();
    scene.refresh(world);
    scene.setWeapon(ITEMS, save.equip.weapon);
    hud.start(save);
    showGoal();
    persist();
  }
  function showGoal() {
    const side = running(save);
    const first = side.find((q) => questState(save, q) === 'ready') ?? side.at(-1);
    hud.side(first ? sideText(first) + (side.length > 1 ? `  +${side.length - 1} (Q)` : '') : null);
    const now = STORY.steps[save.step];
    if (!now) return hud.goal(0, STORY.after.goal, STORY.after.vi);
    const count = now.done.map((r) => /^(\w+)>=(\d+)$/.exec(r)).find(Boolean);
    const have = count ? (count[1] === 'kills' ? save.stepKills : save.flags.filter((f) => f.startsWith(`${count[1]}:`)).length) : 0;
    hud.goal(now.chapter, count ? `${now.goal} (${Math.min(have, Number(count[2]))}/${count[2]})` : now.goal, now.vi);
  }

  function sideText(q: Quest) {
    const [have, need] = questCount(save, q);
    return have >= need ? `${q.name}: ${T.questReady} ${giverOf(q).name}` : `${q.name}${need > 1 ? ` ${have}/${need}` : ''}`;
  }
  const giverOf = (q: Quest) => { const [a, id] = q.giver.split('/') as [string, string]; return areaSpec(a).props.find((p) => p.id === id)!; };
  /** Tells how far a side quest is. */
  function questNews(q: Quest) {
    const ready = questState(save, q) === 'ready';
    hud.toast(sideText(q), ready ? 'up' : '');
    if (ready) d.sound.beep(660, 220, 'triangle', 990);
    refresh();
  }

  /* ---- Story ---- */
  const fill = (text: string) => text.replaceAll('{hero}', save.name);
  /** Runs one thing at a time over the game, and gives the keys back afterwards. */
  function hold(run: () => Promise<void>): Promise<void> {
    const mine = visit;
    busy = true;
    waiting++;
    input.settle();
    // Two things can start in the same moment. They wait for each other.
    return (queue = queue.then(async () => {
      await run();
      if (mine !== visit) return new Promise<void>(() => {});
      screen.show(null);
      input.settle();
      if (--waiting) return;
      busy = false;
      panel = null;
    }));
  }
  /** Waits for the screen, but never goes on when the player has left. */
  const wait = <R>(show: (done: (r: R) => void) => void) => { const mine = visit; return new Promise<R>((resolve) => show((r) => { if (mine === visit) resolve(r); })); };

  const pauseFor = (ms: number) => wait<void>((done) => setTimeout(() => done(), ms));

  async function talk(lines: readonly TalkLine[]) {
    for (const line of lines) {
      if (line.do && world) scene.act(line.do, world);
      const who = fill(line.who);
      await wait<void>((done) => {
        const render = () => screen.show(dialogue(who, fill(line.say), fill(line.vi), showVi, { next: () => done(), translate: () => { showVi = !showVi; render(); } }, portraitOf(who, save.element)));
        render();
        d.sound.beep(who === 'Hush' || who === 'Masked Kai' ? 150 : who === 'Echo' ? 880 : 420, 60, 'triangle');
      });
    }
  }
  /** Checks the goals, then plays what the next step says. */
  async function story() {
    const chapter = STORY.steps[save.step]?.chapter;
    const begun = advanceStory(save, STORY.steps);
    showGoal();
    if (!begun.length && !pendingEnding()) return;
    refresh();
    await hold(async () => {
      for (const s of begun) await begin(s, chapter);
      if (pendingEnding()) await ending();
    });
    refresh();
    // A talk may have lasted while the next goal was already done.
    if (STORY.steps[save.step] && allTrue(save, STORY.steps[save.step]!.done)) await story();
  }
  async function begin(s: Step, before: number | undefined) {
    if (s.start) await talk(STORY.talks[s.start]!);
    if (s.gives) await wait<void>((done) => screen.show(skillFound(save, s.gives!, () => done())));
    if (s.chapter !== before && STORY.steps[STORY.steps.indexOf(s) - 1]?.chapter !== s.chapter) await wait<void>((done) => screen.show(chapterCard(s.chapter, () => done())));
  }
  const pendingEnding = () => save.step >= STORY.steps.length && save.ending === null;

  async function ending() {
    await talk(STORY.talks['after-hush']!);
    const order = shuffle([0, 1, 2], d.rng);
    let missed: { which: 'destroy' | 'name'; text: string } | null = null;
    for (;;) {
      const [which, option] = await wait<['destroy' | 'name', number]>((done) => screen.show(endingScreen(missed, order, (w, o) => done([w, o]))));
      if (option === 0) { save.ending = which; break; }
      screen.bad();
      missed = { which, text: STORY.ending[which].why };
    }
    persist();
    screen.good();
    if (world) scene.sparks(world.hero.x, world.hero.y - 40, save.ending === 'name' ? '#ffd166' : '#d08cff', 60);
    await talk(STORY.talks[`end-${save.ending}`]!);
    const go = await wait<'stay' | 'menu' | 'other'>((done) => screen.show(creditsScreen(save, { stay: () => done('stay'), menu: () => done('menu'), other: () => done('other') })));
    if (go === 'other') { save.ending = null; persist(); return ending(); }
    if (go === 'menu') leave();
  }

  /* ---- English ---- */
  function pickQuestion(only?: string, unsure?: Question) {
    if (unsure) {
      // The model answer was just shown, so the guided question is another exercise of the same topic.
      const met = unsure.id.replace(/:type$/, '');
      const guided = nextArenaQuestion(d.pool, progress, d.rng, { typed: false, only: (q) => !q.typed && q.conceptId === unsure.conceptId && q.id !== met });
      return { question: guided, topic: unsure.conceptId };
    }
    const weak = weakTopics(save);
    const useWeak = !only && weak.length > 0 && d.rng() < 0.4;
    const chapter = STORY.steps[save.step]?.chapter ?? 3;
    const question = nextArenaQuestion(d.pool, progress, d.rng, { typed: d.rng() < TYPED[chapter - 1]!, ...(only ? { only: (q: ArenaItem) => q.conceptId === only } : useWeak ? { only: (q: ArenaItem) => weak.includes(q.conceptId) } : {}) });
    const topic = d.pool.find((q) => q.id === progress.arena.at(-1))!.conceptId;
    return { question, topic };
  }

  /**
   * Asks until an answer is checked and right, or until the player leaves. An answer the game
   * cannot judge is not a mistake, but it opens nothing: one guided question decides. A miss shows the answer and
   * offers the short lesson, and nothing is lost. The Ultimate asks once, with a clock.
   */
  async function ask(kind: AskKind): Promise<Challenge | null> {
    let only: string | undefined;
    let unsure: Question | undefined;
    for (;;) {
      const { question, topic } = pickQuestion(only, unsure);
      const concept = d.concepts.find((c) => c.id === topic && c.lesson.length > 0);
      // The question that decides after an ungraded answer comes with its hint.
      let c = unsure ? showHint(createChallenge(question)) : createChallenge(question);
      unsure = undefined;
      asking = c;
      let draft = '';
      const timed = kind === 'ultimate';
      const seconds = d.seconds ?? ULTIMATE_SECONDS;
      const out = await wait<'done' | 'lesson' | 'leave'>((done) => {
        const set = (next: Challenge) => {
          const ended = !c.result && next.result;
          // An Ultimate gets no more from an answer nobody could check than from a missed one.
          if (ended && timed && next.result?.review) next = { ...next, result: { ...next.result, power: POWER.missed } };
          c = asking = next;
          if (ended) {
            clock = null;
            const { correct: right, power } = c.result!;
            // Time running out alone says nothing about English.
            if (!c.result!.timeUp || c.wrongPicks.length || c.wrongTexts.length) {
              d.study.recordArena(c);
              // A right answer after help, or one nobody could check, says nothing about the topic.
              if (power === POWER.firstTry || (!right && !c.result!.review)) noteTopic(save, topic, right);
            }
            // After the topic is noted: closing the page now must not lose the result or the question history.
            persist();
            if (right || c.result!.review) screen.good(); else screen.bad();
          }
          render();
        };
        const render = () => {
          screen.show(challengeScreen(c, draft, {
            answer: (given) => set(typeof given === 'string' ? answerText(c, given) : answer(c, given)),
            draft: (text) => { draft = text; }, hint: () => set(showHint(c)), done: () => done('done'),
          }, {
            title: T.ask[kind], good: T.good[kind], missed: T.missed, done: T.done[kind], again: T.again, unsure: T.unsure, unsureVi: T.unsureVi, timed,
            lesson: !timed && concept ? () => done('lesson') : undefined, ...(timed ? {} : { leave: () => done('leave') }),
          }));
          if (timed) showSecondsLeft(d.layer, Math.ceil((clock?.left ?? 0) / TPS), seconds);
          d.layer.querySelector<HTMLElement>(c.result ? '[data-testid=unleash]' : '[data-testid=answer]')?.focus();
        };
        if (timed) clock = { left: seconds * TPS, tick() { if (--this.left <= 0) set(timeUp(c)); else showSecondsLeft(d.layer, Math.ceil(this.left / TPS), seconds); } };
        render();
      });
      if (out === 'leave') return null;
      if (out === 'lesson') { await d.study.lesson(concept!, true); only = topic; continue; }
      if (timed || c.result?.correct) return c;
      only = undefined;
      if (c.result?.review) unsure = question;
    }
  }
  let asking: Challenge | null = null;

  /* ---- Things in the world ---- */
  /** Picks up what lies on the ground, or refuses when the bag is full. */
  function take(loot: Loot): boolean {
    if ('item' in loot) {
      if (!addToBag(save, loot.item)) { if (world!.tick % 120 === 0) hud.toast('Your bag is full (B)'); return false; }
      hud.toast(`+ ${nameOf(ITEMS, loot.item).name}`, `r${loot.item.rarity}`);
    } else if ('potions' in loot) { save.potions = Math.min(ITEMS.potion.max, save.potions + loot.potions); hud.toast(`+ ${loot.potions} potion${loot.potions > 1 ? 's' : ''}`); }
    else { save.coins += loot.coins; hud.toast(`+ ${loot.coins} coins`); }
    d.sound.beep(700, 90, 'triangle', 1200);
    persist();
    return true;
  }

  async function use(p: Prop) {
    const a = area().id;
    const h = world!.hero;
    if (p.type === 'camp') {
      const first = !isDone(p);
      if (first) save.camps.push(`${a}/${p.id}`);
      save.camp = `${a}/${p.id}`;
      setFlag(save, `camp:${a}`);
      heal(world!, 9999);
      save.potions = Math.max(save.potions, REFILL);
      hud.toast(first ? `Campfire: ${p.name}` : 'You feel strong again', 'up');
      d.sound.beep(330, 260, 'triangle', 660);
      refresh();
      return story();
    }
    if (p.type === 'key') { setFlag(save, flagOf(a, p)); save.keys += 1; hud.toast('+ Key', 'r2'); screen.good(); return refresh(); }
    if (p.type === 'crystal') return hud.toast('Hit it with J!');
    if (p.type === 'shop') return openPanel('shop');
    if (p.type === 'door' && p.lock === 'key' && save.keys > 0) { save.keys -= 1; setFlag(save, flagOf(a, p)); screen.good(); return refresh(); }
    if ((p.type === 'door' && !allTrue(save, p.needs)) || (p.type === 'door' && p.lock === 'key') || p.type === 'exit') {
      return hold(() => talk([{ who: save.name, say: p.shut ?? 'It is closed.', vi: p.shutVi ?? 'Đóng rồi.' }]));
    }
    if (p.type === 'sign') return hold(() => talk(STORY.talks[p.talk!]!));
    if (p.type === 'stone') { await hold(() => talk(STORY.talks[p.talk!]!)); setFlag(save, `stone:${p.id}`); refresh(); return story(); }
    if (p.type === 'shrine') {
      if (p.id === 'shrine-u2') setFlag(save, 'ultimate:back'); else unlockSkill(save, p.skill!);
      heal(world!, 9999);
      screen.good();
      scene.sparks(h.x, h.y - 12, world!.info.element.color, 30);
      await hold(async () => { await wait<void>((done) => screen.show(skillFound(save, p.skill!, () => done()))); });
      refresh();
      return story();
    }
    if (p.type === 'find') {
      if (p.talk) return hold(() => talk(STORY.talks[p.talk!]!));
      setFlag(save, flagOf(a, p));
      screen.good();
      scene.sparks(centre(p).x, centre(p).y - 6, '#b8ff9f', 16);
      return questNews(questOf(p.quest!));
    }
    if ((p.type === 'npc' || (p.type === 'captive' && isDone(p))) && (await quest(`${a}/${p.id}`))) return;
    if (p.type === 'npc') return;
    if (p.type === 'captive' && isDone(p)) { const line = talkedTo(save, p.id); if (line) return hold(() => talk([{ who: p.name!, say: line[1], vi: line[2] }])); return; }
    if (p.type === 'captive') {
      let right = false;
      await hold(async () => {
        right = Boolean(await ask('captive'));
        if (!right) return;
        setFlag(save, `free:${p.id}`);
        reward(12);
        refresh();
        scene.sparks(centre(p).x, centre(p).y - 12, '#ffe08a', 24);
        await talk(STORY.talks[`free-${p.id}`]!);
      });
      if (right) { refresh(); await story(); }
      return;
    }
    if (p.type === 'door') { await hold(async () => { if (await ask('door')) { setFlag(save, flagOf(a, p)); reward(15); } }); return refresh(); }
    if (p.type === 'chest') {
      if (isDone(p)) return;
      await hold(async () => {
        const kept = save.held?.[`${a}/${p.id}`];
        // An item that did not fit was already earned: no second question, no second XP.
        if (!kept && !(await ask('chest'))) return;
        const loot: Loot = kept ? { item: kept } : chestLoot(ITEMS, Math.max(save.level, area().level), save.nextUid++, d.rng);
        const note = claimChest(save, ITEMS, `${a}/${p.id}`, loot) === 'held' ? T.bagFull : null;
        if (!kept) reward(15);
        // Saved before it is shown, so closing the page here loses nothing.
        refresh();
        await wait<void>((done) => screen.show(rewardScreen(loot, note, () => done())));
      });
      return refresh();
    }
  }

  /** Talks about side quests with somebody. False when there is nothing to say about one. */
  async function quest(me: string): Promise<boolean> {
    const message = QUESTS.find((q) => 'to' in q.target && q.target.to === me && questState(save, q) === 'on');
    if (message) {
      await hold(async () => {
        const order = shuffle([0, 1, 2], d.rng);
        for (let missed = false; ; missed = true) {
          if ((await wait<number>((done) => screen.show(tellScreen(message, order, missed, done)))) === 0) break;
          screen.bad();
        }
        screen.good();
        setFlag(save, `told:${message.id}`);
        questNews(message);
        await talk(message.tell!.heard);
      });
      return true;
    }
    const q = QUESTS.find((x) => x.giver === me);
    if (!q) return false;
    const state = questState(save, q);
    if (state === 'new') {
      await hold(() => talk(q.start));
      acceptQuest(save, q);
      hud.toast(`${T.questOpen}: ${q.name}`, 'r2');
      questNews(q);
    } else if (state === 'on') await hold(() => talk(q.busy));
    else if (state === 'done') await hold(() => talk([{ who: giverOf(q).name!, say: q.after[0], vi: q.after[1] }]));
    else await hold(async () => {
      // The reward must fit first, so nothing can be lost.
      if (q.reward.item && save.bag.length >= BAG_SIZE) return talk([{ who: giverOf(q).name!, say: T.questBag, vi: T.questBagVi }]);
      if (q.ask && !(await ask('quest'))) return;
      const item = q.reward.item ? questItem(ITEMS, Math.max(save.level, area().level), save.nextUid++, d.rng) : null;
      if (item) addToBag(save, item);
      finishQuest(save, q);
      save.coins += q.reward.coins;
      save.dust += q.reward.dust ?? 0;
      reward(q.reward.xp);
      hud.toast(`+ ${q.reward.coins} coins${q.reward.dust ? `, ${q.reward.dust} dust` : ''}, ${q.reward.xp} XP`, 'r2');
      // Saved before it is shown, so closing the page here loses nothing.
      refresh();
      await talk(q.end);
      if (item) await wait<void>((done) => screen.show(rewardScreen({ item }, null, () => done())));
    });
    refresh();
    return true;
  }

  /** XP for monsters and for English. A new level heals and gives a skill point. */
  function reward(xp: number) {
    const gained = gainXp(save, xp);
    progress.xp += Math.ceil(xp / 10);
    if (!gained || !world) return;
    refresh();
    heal(world, 9999);
    hud.toast(`LEVEL ${save.level}! +${gained} skill point (T)`, 'up');
    scene.number(world.hero.x, world.hero.y - 34, 'LEVEL UP!', '#8ff09a', 16, 1300);
    scene.sparks(world.hero.x, world.hero.y - 10, '#8ff09a', 26);
    d.sound.beep(520, 300, 'square', 1040);
  }

  /* ---- Every tick ---- */
  function tick(): GameEvent[] | null {
    if (!world || !active) return null;
    if (clock && !paused) clock.tick();
    if (busy || paused) return null;
    const w = world;
    const h = w.hero;
    const ready = h.action === 'free';
    const events = step(w, input.frame(ready));
    for (const e of events) handle(e, w);
    if (world !== w || busy) return events;

    near = null;
    let best = 27;
    let inWay = false;
    for (const p of area().props) {
      if (p.type === 'exit') {
        const c = { x: (p.x + (p.w ?? 1) / 2) * TILE, y: centre(p).y };
        const [dx, dy] = [Math.abs(h.x - c.x), Math.abs(h.y - c.y)];
        const [rx, ry] = p.look ? [13, p.look === 'stairs' ? 12 : 9] : [((p.w ?? 1) * TILE) / 2 + 8, 18];
        if (dx > rx || dy > ry) continue;
        inWay = true;
        if (!armed) continue;
        armed = false;
        if (allTrue(save, p.needs)) { travel(p.to!, p.at!); return events; }
        void use(p);
        return events;
      }
      if (!T.uses[p.type] || !visible(p)) continue;
      if (isDone(p) && !['camp', 'captive', 'sign', 'shop', 'stone'].includes(p.type)) continue;
      const c = centre(p);
      const x = p.type === 'door' ? Math.max(p.x * TILE, Math.min((p.x + (p.w ?? 1)) * TILE, h.x)) : c.x;
      const dist = Math.hypot(x - h.x, c.y - h.y);
      if (dist < best) { best = dist; near = p; }
    }
    if (!inWay) armed = true;
    return events;
  }

  function travel(to: string, at: string) {
    const { hp, energy } = world!.hero;
    enter(to, at, { hp, energy });
    void story();
  }

  function handle(e: GameEvent, w: World) {
    if (e.type === 'swing') d.sound.beep(420, 50, 'triangle', 200);
    else if (e.type === 'hit') d.sound.beep(e.crit ? 240 : 170, 70, 'square', 70);
    else if (e.type === 'hurt') d.sound.beep(e.blocked ? 600 : 140, 120, e.blocked ? 'triangle' : 'sawtooth', e.blocked ? 480 : 60);
    else if (e.type === 'perfect') d.sound.beep(900, 160, 'triangle', 1500);
    else if (e.type === 'cast') d.sound.beep(300, 220, 'sawtooth', 900);
    else if (e.type === 'break') d.sound.beep(700, 300, 'square', 120);
    else if (e.type === 'boss') {
      if (busy) return;
      const { foe } = e;
      void hold(() => talk(STORY.talks[`boss-${foe.kind}`]!)).then(() => { if (world === w) { foe.state = 'move'; foe.wait = 50; hud.toast(foe.spec.tip ?? ''); } });
    } else if (e.type === 'crystal') {
      if (has(save, `crystal:${e.id}`)) return;
      setFlag(save, `crystal:${e.id}`);
      d.sound.beep(660, 400, 'triangle', 1320);
      hud.toast('The crystal wakes up!', 'up');
      refresh();
      void story();
    } else if (e.type === 'clear') { setFlag(save, `clear:${e.group}`); d.sound.beep(440, 300, 'triangle', 880); refresh(); for (const q of running(save)) if ('clear' in q.target && q.target.clear === e.group) questNews(q); }
    else if (e.type === 'kill') killed(e.foe, w);
    else if (e.type === 'ultimate') void hold(async () => { const c = await ask('ultimate'); releaseUltimate(w, c?.result?.power ?? 0.5, c?.result?.timeUp ?? false); });
    else if (e.type === 'dead') void hold(async () => {
      await pauseFor(900);
      falls++;
      save.potions = Math.max(save.potions, REFILL);
      await wait<void>((done) => screen.show(fallenScreen(falls > 1, () => done())));
      const [id, at] = save.camp.split('/') as [string, string];
      enter(id, at);
    }).then(() => story());
  }

  function killed(foe: World['foes'][number], w: World) {
    save.kills += 1;
    save.stepKills += 1;
    save.coins += foe.spec.coins;
    if (foe.prop && !w.foes.some((o) => o.prop === foe.prop && o !== foe && o.hp > 0)) fallen.add(`${area().id}/${foe.prop}`);
    if (!foe.spec.boss) { const loot = monsterLoot(ITEMS, Math.max(save.level, area().level), save.nextUid++, d.rng); if (loot) dropLoot(w, foe.x, foe.y, loot); }
    reward(Math.round(foe.spec.xp * 1.15 * (1 + 0.12 * (area().level - 1))));
    if (foe.spec.boss) {
      setFlag(save, `boss:${foe.kind}`);
      if (foe.kind === 'kai') w.ally = { x: foe.x, y: foe.y, fx: 1, t: 60, moving: false };
      refresh();
      falls = 0;
      void hold(() => pauseFor(1100)).then(() => story());
    } else {
      const counted = countKill(save, foe.kind);
      if (counted.length) counted.forEach(questNews); else persist();
      if (STORY.steps[save.step]?.done.some((r) => r.startsWith('kills'))) { showGoal(); if (!busy) void story(); }
    }
  }

  /* ---- Panels ---- */
  function openPanel(name: Panel | 'shop') {
    if (!world || (busy && !panel)) return;
    busy = true;
    panel = name;
    input.settle();
    renderPanel();
  }
  function closePanel() {
    panel = null;
    busy = false;
    screen.show(null);
    refresh();
  }
  function renderPanel() {
    const tab = (name: Panel) => openPanel(name);
    const redraw = () => { refresh(); renderPanel(); };
    if (panel === 'bag' || panel === 'shop') {
      screen.show(bagScreen(save, selected, panel === 'shop', {
        select(uid) { selected = uid; renderPanel(); },
        wear(uid) { wear(save, ITEMS, uid); d.sound.beep(500, 80, 'triangle', 800); redraw(); },
        off(slot) { takeOff(save, slot); redraw(); },
        breakDown(uid) { breakDown(save, uid); selected = null; redraw(); },
        sell(uid) { sell(save, uid); selected = null; redraw(); },
        upgrade(item: Item) { if (upgrade(save, item)) screen.good(); redraw(); },
        drink() { drink(); renderPanel(); }, buy() { if (buyPotion(save, ITEMS)) screen.good(); redraw(); }, tab, close: closePanel,
      }));
    } else if (panel === 'skills') screen.show(skillsScreen(save, { improve(k: SkillKey) { if (upgradeSkill(save, k)) screen.good(); redraw(); }, tab, close: closePanel }));
    else if (panel === 'quests') screen.show(questsScreen(save, { tab, close: closePanel }));
    else if (panel === 'map') {
      const h = world!.hero;
      const danger = world!.foes.some((f) => f.spec.boss && f.state !== 'sleep');
      screen.show(mapScreen(save, world!.area, [...marks(), { x: h.x / TILE, y: h.y / TILE, color: '#ffffff', size: 1.4 }], !danger, {
        travel(camp) { const [id, at] = camp.split('/') as [string, string]; const { hp, energy } = h; closePanel(); enter(id, at, { hp, energy }); void story(); }, tab, close: closePanel,
      }));
    }
  }
  function drink() {
    if (!world || save.potions < 1 || world.hero.hp >= world.info.stats.maxHp || world.hero.action === 'dead') return;
    save.potions -= 1;
    heal(world, world.info.stats.maxHp * ITEMS.potion.heal);
    d.sound.beep(500, 200, 'triangle', 900);
    persist();
  }

  /* ---- Start, pause, leave ---- */
  function play() {
    visit++;
    queue = Promise.resolve();
    waiting = 0;
    d.wake();
    active = true;
    busy = false;
    paused = false;
    panel = null;
    clock = null;
    world = null;
    hud.node.hidden = false;
    screen.show(null);
    (document.activeElement as HTMLElement | null)?.blur();
    const [id, at] = save.camp.split('/') as [string, string];
    enter(id, at);
    showGoal();
    if (save.step === 0 && !save.flags.includes('told:wake')) {
      setFlag(save, 'told:wake');
      void hold(async () => { await wait<void>((done) => screen.show(chapterCard(1, () => done()))); await talk(STORY.talks.wake!); }).then(() => story());
    } else void story();
  }
  function chooseHero(element: Element | null = null, name = '') {
    screen.show(createHero(element, name, {
      pick: (e, n) => chooseHero(e, n),
      start(n) {
        if (!element) return hint('element-fire');
        save = newSave(n, element);
        progress.hush = save;
        play();
      },
      back: d.home,
    }));
    if (element && !name) d.layer.querySelector<HTMLInputElement>('[data-testid=hero-name]')?.focus();
  }
  const hint = (id: string) => d.layer.querySelector<HTMLElement>(`[data-testid=${id}]`)?.focus();
  function create() {
    d.layer.inert = true;
    screen.show(null);
    playCutscene(opening as Cutscene, d.cover, () => d.sound.enabled, () => { d.layer.inert = false; chooseHero(); }, 'Choose your hero');
  }
  function stop() {
    visit++;
    queue = Promise.resolve();
    waiting = 0;
    active = false;
    world = null;
    clock = null;
    paused = false;
    busy = false;
    hud.node.hidden = true;
    screen.cover(null);
    input.clear();
  }
  function leave() { persist(); stop(); d.home(); }
  function pause() {
    if (!active) return;
    paused = !paused;
    input.settle();
    if (!paused) return screen.cover(null);
    const again = () => { paused = false; pause(); };
    screen.cover(pauseHush(save, d.sound.enabled, {
      resume: pause, menu: leave, level(l) { save.difficulty = l; if (world) world.hurtBy = hurtBy(); again(); }, sound() { d.sound.enabled = !d.sound.enabled; again(); },
      restart() { stop(); progress.hush = null; d.study.save(); create(); },
    }));
  }

  function key(e: KeyboardEvent) {
    const press = (id: string) => d.layer.querySelector<HTMLButtonElement>(`[data-testid=${id}]`)?.click();
    if (e.code === 'Escape') { if (e.repeat) return; if (panel && !paused) closePanel(); else pause(); return; }
    if (paused || e.repeat || isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (busy && !panel) {
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1];
      if (digit) press(`option-${Number(digit) - 1}`);
      else if (e.code === 'KeyH') press('hint-button');
      else if (e.code === 'KeyV') press('translate');
      else if (e.code === 'KeyE') press('talk-next');
      return;
    }
    const wanted = ({ KeyB: 'bag', KeyT: 'skills', KeyM: 'map', KeyQ: 'quests' } as const)[e.code as 'KeyB'];
    if (wanted) { if (panel === wanted) closePanel(); else openPanel(wanted); }
    else if (panel) return;
    else if (e.code === 'KeyR') drink();
    else if (e.code === 'KeyE' && near) void use(near);
  }

  return {
    scene, node: hud.node, key,
    get active() { return active; },
    blur() { input.clear(); if (active && !paused && (!busy || clock)) pause(); },
    /** From the main menu. */
    open() { if (progress.hush) { save = progress.hush; play(); } else create(); },
    stop,
    /** For the end-to-end tests. */
    test: {
      /** Runs the game without waiting for the screen. */
      step: (n: number) => { for (let i = 0; i < n && tick(); i++); },
      manual: (on: boolean) => { manual = on; },
      goal: () => goalProp()?.id ?? null, done: (id: string) => isDone(area().props.find((p) => p.id === id)!), shown: () => area().props.filter(visible).map((p) => p.id), near: () => near?.id ?? null,
      clock: () => clock?.tick(),
      world: () => world, save: () => save, busy: () => busy, asking: () => asking,
      enter: (id: string, at: string) => { enter(id, at); void story(); },
      use: (id: string) => use(area().props.find((p) => p.id === id)!),
      begin: (element: Element, patch: Partial<HushSave> = {}) => { save = { ...newSave('Test', element), ...patch }; progress.hush = save; play(); },
      story,
    },
  };
}
