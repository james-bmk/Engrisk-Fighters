import { effectsBefore, interact, type Mission, type Scene } from '../core/mission/mission';
import { shownAnswer } from '../core/learning/grade';
import { findExercise, type LearningContent } from '../data/learningRepository';
import type { VillageScene } from '../game/villageScene';
import { dialogue, missionDone, missionPause, noticeScreen, type questHud } from '../ui/study';
import type { Screen, Study } from './study';

/** Runs the mission: walking, talking, and turning finished exercises into world changes. */
export function createAdventure(content: LearningContent, study: Study, village: VillageScene, hud: ReturnType<typeof questHud>, screen: Screen, go: { home(): void; dojo(): void; arena(): void }) {
  let mission: Mission = content.missions[0]!;
  let active = false;
  let busy = false;
  let paused = false;
  let showVi = false;
  /** Sentences made in the current step. Saved only when the whole step is finished. */
  let made: string[] = [];

  const state = () => (study.progress.mission[mission.id] ??= { step: 0, done: false, sentences: [] });
  const refresh = () => {
    hud.update(mission, state().step, state().sentences);
    // The arrow points at people and signs only. Finding hidden things needs reading.
    const goal = mission.steps[state().step];
    village.setTarget(goal && !goal.hidden ? goal.at : null);
  };

  function say(scene: { who: string; say: string; vi?: string }): Promise<void> {
    return new Promise((resolve) => {
      const render = () => screen.show(dialogue(scene.who, scene.say, scene.vi, showVi, {
        next: resolve,
        translate: () => { showVi = !showVi; render(); },
      }));
      render();
    });
  }

  async function play(scene: Scene) {
    if ('say' in scene) return say(scene);
    if ('effect' in scene) return village.effect(scene.effect);
    if ('notice' in scene) return new Promise<void>((resolve) => screen.show(noticeScreen(mission.notice, resolve)));
    if ('lesson' in scene) {
      await study.lesson(content.concepts.find((c) => c.id === scene.lesson)!, false, scene.cards);
      return;
    }
    const { concept, exercise } = findExercise(content, scene.exercise)!;
    const attempt = await study.exercise(concept, exercise, mission.name, false);
    // Keep the learner's own sentence when it was accepted, or the example otherwise.
    made.push(attempt?.done?.verdict === 'correct' ? attempt.answer.trim() : shownAnswer(exercise));
  }

  async function use(place: string) {
    if (!active || busy || paused) return;
    busy = true;
    made = [];
    const { scenes, advance } = interact(mission, state().step, place);
    for (const scene of scenes) await play(scene);
    if (advance) {
      state().step += 1;
      state().sentences.push(...made);
    }
    if (state().step >= mission.steps.length) return finish();
    study.save();
    screen.show(null);
    refresh();
    busy = false;
  }

  function finish() {
    const s = state();
    const xp = s.done ? mission.replayXp : mission.xp;
    const sentences = s.sentences;
    study.progress.xp += xp;
    study.progress.mission[mission.id] = { step: 0, done: true, sentences: [] };
    study.save();
    hud.node.hidden = true;
    const leave = (to: () => void) => () => { stop(); to(); };
    screen.show(missionDone(mission, sentences, xp, study.progress.xp, { menu: leave(go.home), dojo: leave(go.dojo), fight: leave(go.arena) }));
  }

  function stop() {
    active = false;
    busy = false;
    paused = false;
    screen.cover(null);
    hud.node.hidden = true;
    village.setTarget(null);
  }

  return {
    use,
    stop,
    canMove: () => active && !busy && !paused,
    start(chosen: Mission) {
      stop();
      mission = chosen;
      active = true;
      village.reset(effectsBefore(mission, state().step));
      hud.node.hidden = false;
      screen.show(null);
      refresh();
    },
    /** The pause menu covers an open dialogue or exercise, which is still there on resume. */
    togglePause() {
      if (!active || hud.node.hidden) return;
      paused = !paused;
      screen.cover(paused ? missionPause(mission, { resume: () => this.togglePause(), menu: () => { stop(); go.home(); } }) : null);
    },
    get paused() { return paused; },
  };
}
