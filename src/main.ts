import * as Phaser from 'phaser';
import arenaTraps from '../content/arena-traps.json';
import './ui/styles.css';
import combat from '../content/combat.json';
import opening from '../content/cutscenes/opening.json';
import { createAdventure } from './app/adventure';
import { createHush } from './app/hush';
import { WORLD } from './core/hush/content';
import { createKeyboardInput, createWalkInput, isTyping } from './app/input';
import { BOSSES, MatchController, type Settings } from './app/matchController';
import { createStudy, type Screen } from './app/study';
import { createRng } from './core/ai/ai';
import type { Challenge } from './core/challenge/challenge';
import { buildArenaPool, nextArenaQuestion } from './core/questions/arena';
import { localContentRepository } from './data/contentRepository';
import { localLearningRepository } from './data/learningRepository';
import { createLocalProgressRepository } from './data/progressRepository';
import { ArenaScene, HEIGHT, WIDTH } from './game/arenaScene';
import { VillageScene, ZOOM, type Place } from './game/villageScene';
import type { Cutscene } from './core/cutscene/cutscene';
import { playCutscene } from './ui/cutscene';
import { el } from './ui/dom';
import { createHud } from './ui/hud';
import { challengeScreen, menuScreen, pauseScreen, resultsScreen, showSecondsLeft } from './ui/screens';
import { createSound } from './ui/sound';
import { homeScreen, missionList, questHud } from './ui/study';

/** Fighter XP for finishing a match. It never changes English mastery. */
const MATCH_XP = { win: 20, other: 10 };

async function start() {
  const content = await localContentRepository.load();
  const learning = await localLearningRepository.load();
  const progressRepo = createLocalProgressRepository(() => localStorage);
  const progress = await progressRepo.load();
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed')) || Date.now();
  const arenaRng = createRng(seed);
  const arenaPool = buildArenaPool(content, learning.concepts, arenaTraps, arenaRng);
  const nextQuestion = () => {
    const question = nextArenaQuestion(arenaPool, progress, arenaRng);
    study.save();
    return question;
  };
  const budget = params.get('questions');
  const settings: Settings = {
    boss: BOSSES.find((b) => !progress.bosses.includes(b.id))?.id ?? BOSSES[0]!.id,
    difficulty: 'easy',
    mode: params.get('mode') === 'quick' ? 'quick' : 'standard',
    challenges: true,
    questionBudget: budget !== null && Number.isInteger(Number(budget)) ? Math.max(0, Number(budget)) : null,
  };

  const input = createKeyboardInput();
  const sound = createSound();
  const hud = createHud();
  const quest = questHud();
  const layer = el('div');
  const cover = el('div');
  const game = el('div', { id: 'game' });
  const stage = el('div', { id: 'stage' }, game, hud.node, quest.node, layer, cover);
  const frame = el('div', { id: 'frame' }, stage);
  document.body.append(frame);

  const fit = () => {
    const scale = Math.min(innerWidth / WIDTH, innerHeight / HEIGHT);
    stage.style.transform = `scale(${scale})`;
    frame.style.width = `${WIDTH * scale}px`;
    frame.style.height = `${HEIGHT * scale}px`;
  };
  addEventListener('resize', fit);
  fit();

  let controller: MatchController | null = null;
  let paused = false;
  let overlay: 'menu' | 'pause' | 'challenge' | 'results' | null = null;
  let matches = 0;

  const show = (name: typeof overlay, node?: HTMLElement) => {
    overlay = name;
    layer.replaceChildren(...(node ? [node] : []));
    // Never carry a held key or queued press across a screen change.
    input.clear();
  };

  const walk = createWalkInput();
  let near: Place | null = null;

  /** Lessons, exercises and the mission use the same layer, and put the cursor where it is needed. */
  const screen: Screen = {
    show(node) {
      show(null, node ?? undefined);
      walk.clear();
      const target = layer.querySelector<HTMLElement>('[data-testid=answer]:enabled')
        ?? layer.querySelector<HTMLElement>('.window .primary, .dialogue .primary, .notice .primary, .hush-chapter .primary, [data-testid=wake]');
      if (target) target.focus();
      else (document.activeElement as HTMLElement | null)?.blur();
    },
    cover(node) {
      cover.replaceChildren(...(node ? [node] : []));
      layer.inert = Boolean(node);
      walk.clear();
    },
    good: () => sound.beep(660, 160, 'square', 990),
    bad: () => sound.beep(300, 160, 'square', 260),
  };
  const study = createStudy(learning, progressRepo, progress, screen);

  const world = (name: 'village' | 'arena' | 'hush') => {
    const all = { village, arena: scene, hush: hush.scene };
    for (const [key, s] of Object.entries(all)) if (key !== name) s.scene.sleep();
    all[name].scene.wake();
  };

  /** The main menu. */
  const home = () => {
    hush.stop();
    controller = null;
    paused = false;
    hud.node.hidden = true;
    scene.resetEffects();
    world('village');
    village.reset(['wake', 'lanterns', 'gate']);
    screen.show(homeScreen(progress, learning.concepts, learning.missions.filter((m) => progress.mission[m.id]?.done).map((m) => m.badge), study.warmupState(), sound.enabled, {
      open(mode) {
        if (mode === 'adventure') screen.show(missionList(learning.missions, progress, { start: (m) => adventure.start(m), back: home }));
        else if (mode === 'warmup') void study.warmup(home);
        else if (mode === 'dojo') study.dojo(home);
        else if (mode === 'story') story();
        else if (mode === 'hush') hush.open();
        else if (mode === 'notebook') study.notebook(home);
        else menu();
      },
      sound() {
        sound.enabled = !sound.enabled;
        home();
      },
    }));
  };

  /** The opening of the story. It covers everything and gives the screen back at the end. */
  const story = (then = home) => {
    screen.show(null);
    layer.inert = true;
    playCutscene(opening as Cutscene, cover, () => sound.enabled, () => {
      layer.inert = false;
      then();
    });
  };

  const hush = createHush({ progress, study, screen, cover, layer, pool: arenaPool, concepts: learning.concepts, rng: arenaRng, sound, home, wake: () => world('hush') });
  stage.insertBefore(hush.node, layer);

  const village = new VillageScene({
    ready: () => village.scene.launch('hush').launch('arena'),
    canMove: () => adventure.canMove(),
    move: () => walk.direction(),
    near(place) {
      near = place;
      quest.near(place, ZOOM);
    },
  });
  const adventure = createAdventure(learning, study, village, quest, screen, { home, dojo: () => { home(); study.dojo(home); }, arena: () => menu() });

  const menu = () => {
    world('arena');
    show('menu', menuScreen(settings, sound.enabled, progress.bosses, {
      play,
      back: home,
      change({ sound: soundOn, ...patch }) {
        if (soundOn !== undefined) sound.enabled = soundOn;
        Object.assign(settings, patch);
        menu();
      },
    }));
  };

  const play = () => {
    controller = new MatchController({ ...settings }, nextQuestion, seed + ++matches);
    paused = false;
    scene.prepare(controller.boss);
    hud.start(controller);
    hud.node.hidden = false;
    show(null);
    (document.activeElement as HTMLElement | null)?.blur();
  };

  let shown: Challenge | null = null;
  let draft = '';
  const renderChallenge = () => {
    const c = controller?.challenge;
    if (c?.question !== shown?.question) draft = '';
    shown = c ?? null;
    if (!c) return show(null);
    show('challenge', challengeScreen(c, draft, {
      answer(given) {
        if (typeof given === 'string') controller?.answerText(given);
        else controller?.answer(given);
        const result = controller?.challenge?.result;
        if (result) study.recordArena(controller!.challenge!);
        const fine = result?.correct || result?.review;
        sound.beep(fine ? 660 : 300, 160, 'square', fine ? 990 : 260);
        renderChallenge();
      },
      draft(text) { draft = text; },
      hint() {
        controller?.hint();
        renderChallenge();
      },
      done() {
        controller?.finishChallenge();
        show(null);
      },
    }));
    showSecondsLeft(layer, controller!.secondsLeft, controller!.rules.answerSeconds);
    layer.querySelector<HTMLElement>(c.result ? '[data-testid=unleash]' : '[data-testid=answer]')?.focus();
  };

  const pause = () => {
    if (!controller || overlay !== null || controller.state.phase === 'over') return;
    paused = true;
    show('pause', pauseScreen(resume, home));
  };
  const resume = () => {
    paused = false;
    show(null);
  };

  const scene = new ArenaScene({
    ready: () => {
      const begin = () => {
        home();
        // The first thing after opening the game on a new day.
        if (study.warmupState() === 'ready') void study.warmup(home);
      };
      // A direct link for showing the opening: ?cutscene=opening
      if (params.get('cutscene') === opening.id) story(begin);
      else begin();
    },
    controller: () => controller,
    paused: () => paused,
    tick() {
      if (!controller) return [];
      const events = controller.tick(input.frame(controller.playerCanAct));
      events.forEach((e) => sound.event(e));
      const c = controller.challenge;
      if (c && c !== shown) {
        // Running out of time says nothing about English unless a wrong answer was picked first.
        if (c.result?.timeUp) {
          if (c.wrongPicks.length || c.wrongTexts.length) study.recordArena(c);
          sound.beep(300, 160, 'square', 260);
        }
        renderChallenge();
      } else if (c) showSecondsLeft(layer, controller.secondsLeft, controller.rules.answerSeconds);
      return events;
    },
    rendered() {
      if (!controller) return;
      hud.update(controller);
      const { state } = controller;
      // Give the KO pose a moment before the results appear.
      if (state.phase === 'over' && overlay === null && state.player.actionTick > 95) {
        const { id } = controller.boss;
        if (state.winner === 'player' && !progress.bosses.includes(id)) progress.bosses.push(id);
        progress.xp += state.winner === 'player' ? MATCH_XP.win : MATCH_XP.other;
        study.save();
        show('results', resultsScreen(controller, play, menu));
      }
    },
  });

  // Holding Enter must not skip the feedback that appears after an answer.
  addEventListener('keydown', (e) => { if (e.repeat && e.key === 'Enter') e.preventDefault(); }, true);
  addEventListener('keydown', (e) => {
    if (hush.active) return hush.key(e);
    const press = (id: string) => layer.querySelector<HTMLButtonElement>(`[data-testid=${id}]`)?.click();
    if (e.code === 'Escape') {
      if (!controller) adventure.togglePause();
      else if (overlay === 'pause') resume();
      else pause();
    } else if (overlay === 'challenge' && !e.repeat && !isTyping(e)) {
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1];
      if (digit) layer.querySelector<HTMLButtonElement>(`[data-testid=option-${Number(digit) - 1}]`)?.click();
      else if (e.code === 'KeyH') layer.querySelector<HTMLButtonElement>('[data-testid=hint-button]')?.click();
    } else if (overlay === null && !adventure.paused && !e.repeat && !isTyping(e)) {
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1];
      if (digit) press(`option-${Number(digit) - 1}`);
      else if (e.code === 'KeyV') press('translate');
      else if (e.code === 'KeyE') {
        if (layer.querySelector('.dialogue')) press('talk-next');
        else if (near && !controller) void adventure.use(near.id);
      }
    }
  });
  addEventListener('blur', () => {
    input.clear();
    walk.clear();
    hush.blur();
    pause();
  });

  // Canvas text keeps the font it was first drawn with, so the font must be there first.
  await Promise.allSettled([500, 700].map((weight) => document.fonts.load(`${weight} 20px 'Be Vietnam Pro'`)));
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: game,
    width: WIDTH,
    height: HEIGHT,
    pixelArt: true,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false },
    scene: [village, hush.scene, scene],
  });

  // Test hook, compiled only into the end-to-end test build.
  if (import.meta.env.MODE === 'e2e') {
    Object.assign(window, {
      __test: {
        hush: hush.test,
        topics: () => learning.concepts.map((c) => c.id),
        places: () => WORLD.flatMap((a) => a.props.filter((p) => p.type === 'exit' || p.type === 'camp').map((p) => [a.id, p.id])),
        village: () => ({ ...village.player, near: near?.id ?? null }),
        teleport: (x: number, y: number) => Object.assign(village.player, { x, y }),
        progress: () => progress,
        state: () => controller?.state,
        challenge: () => controller?.challenge,
        setAnswerTicks: (n: number) => controller && Object.assign(controller, { answerTicks: n }),
        fillUltimate: () => controller && (controller.state.player.energy = combat.energy.max),
        setHp: (side: 'player' | 'opponent', hp: number) => controller && (controller.state[side].hp = hp),
      },
    });
  }
}

void start();
