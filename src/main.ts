import * as Phaser from 'phaser';
import './ui/styles.css';
import combat from '../content/combat.json';
import { createKeyboardInput } from './app/input';
import { MatchController, type Settings } from './app/matchController';
import { createRng } from './core/ai/ai';
import { createPicker } from './core/questions/picker';
import { localContentRepository } from './data/contentRepository';
import { ArenaScene, HEIGHT, WIDTH } from './game/arenaScene';
import { el } from './ui/dom';
import { createHud } from './ui/hud';
import { challengeScreen, menuScreen, pauseScreen, resultsScreen } from './ui/screens';
import { createSound } from './ui/sound';

async function start() {
  const content = await localContentRepository.load();
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed')) || Date.now();
  // One picker per browser session, so questions do not repeat across rematches.
  const nextQuestion = createPicker(content, createRng(seed));
  const budget = params.get('questions');
  const settings: Settings = {
    difficulty: 'easy',
    mode: params.get('mode') === 'quick' ? 'quick' : 'standard',
    challenges: true,
    questionBudget: budget !== null && Number.isInteger(Number(budget)) ? Math.max(0, Number(budget)) : null,
  };

  const input = createKeyboardInput();
  const sound = createSound();
  const hud = createHud();
  const layer = el('div');
  const game = el('div', { id: 'game' });
  const stage = el('div', { id: 'stage' }, game, hud.node, layer);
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

  const menu = () => {
    controller = null;
    paused = false;
    hud.node.hidden = true;
    scene.resetEffects();
    show('menu', menuScreen(settings, sound.enabled, {
      play,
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
    scene.resetEffects();
    hud.node.hidden = false;
    show(null);
    (document.activeElement as HTMLElement | null)?.blur();
  };

  const renderChallenge = () => {
    const c = controller?.challenge;
    if (!c) return show(null);
    show('challenge', challengeScreen(c, {
      answer(index) {
        controller?.answer(index);
        const result = controller?.challenge?.result;
        sound.beep(result?.correct ? 660 : 300, 160, 'square', result?.correct ? 990 : 260);
        renderChallenge();
      },
      hint() {
        controller?.hint();
        renderChallenge();
      },
      done() {
        controller?.finishChallenge();
        show(null);
      },
    }));
    if (c.result) layer.querySelector<HTMLButtonElement>('[data-testid=unleash]')?.focus();
  };

  const pause = () => {
    if (!controller || overlay !== null || controller.state.phase === 'over') return;
    paused = true;
    show('pause', pauseScreen(resume, menu));
  };
  const resume = () => {
    paused = false;
    show(null);
  };

  const scene = new ArenaScene({
    ready: () => menu(),
    controller: () => controller,
    paused: () => paused,
    tick() {
      if (!controller) return [];
      const events = controller.tick(input.frame(controller.playerCanAct));
      events.forEach((e) => sound.event(e));
      if (controller.challenge && overlay !== 'challenge') renderChallenge();
      return events;
    },
    rendered() {
      if (!controller) return;
      hud.update(controller);
      const { state } = controller;
      // Give the KO pose a moment before the results appear.
      if (state.phase === 'over' && overlay === null && state.player.actionTick > 75) {
        show('results', resultsScreen(controller, play, menu));
      }
    },
  });

  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (overlay === 'pause') resume();
      else pause();
    } else if (overlay === 'challenge' && !e.repeat) {
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1];
      if (digit) layer.querySelector<HTMLButtonElement>(`[data-testid=option-${Number(digit) - 1}]`)?.click();
      else if (e.code === 'KeyH') layer.querySelector<HTMLButtonElement>('[data-testid=hint-button]')?.click();
    }
  });
  addEventListener('blur', () => {
    input.clear();
    pause();
  });

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: game,
    width: WIDTH,
    height: HEIGHT,
    pixelArt: true,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false },
    scene: scene,
  });

  // Test hook, compiled only into the end-to-end test build.
  if (import.meta.env.MODE === 'e2e') {
    Object.assign(window, {
      __test: {
        state: () => controller?.state,
        challenge: () => controller?.challenge,
        fillUltimate: () => controller && (controller.state.player.energy = combat.energy.max),
        setHp: (side: 'player' | 'opponent', hp: number) => controller && (controller.state[side].hp = hp),
      },
    });
  }
}

void start();
