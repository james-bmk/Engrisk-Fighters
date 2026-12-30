/** A mission is data: ordered goals, each finished at one place in the world. */
export type Scene =
  | { who: string; say: string; vi?: string }
  /** `cards` shows only the parts needed right now. The full lesson stays in the Dojo. */
  | { lesson: string; cards?: number[] }
  | { exercise: string }
  | { effect: string }
  | { notice: true };

export interface MissionStep {
  goal: string;
  at: string;
  scenes: Scene[];
  /** What the player finds when looking in the wrong place during this step. */
  elsewhere?: Record<string, string>;
}

export interface Mission {
  id: string;
  name: string;
  xp: number;
  replayXp: number;
  badge: string;
  words: string;
  steps: MissionStep[];
  notice: { title: string; lines: string[]; words: string };
}

/** Said when a place has nothing to do with the current goal. */
const IDLE: Record<string, string> = {
  mia: 'You can do it, Blaze! Look at your goal at the top.',
  robot: 'Zzz... The robot is asleep. It has no power.',
  well: 'An old stone well. The water is clean.',
  barrels: 'Three heavy barrels. They smell like rice.',
  tree: 'A very big, very old tree.',
  bridge: 'A small wooden bridge over the river.',
  gate: 'The festival gate is closed.',
};

/** Decides what happens when the player interacts with a place. */
export function interact(mission: Mission, step: number, place: string): { scenes: Scene[]; advance: boolean } {
  const current = mission.steps[step];
  if (current?.at === place) return { scenes: current.scenes, advance: true };
  // The notice can be read again at any time after it was explained.
  const noticeStep = mission.steps.findIndex((s) => s.at === 'board');
  if (place === 'board') {
    return { scenes: step > noticeStep ? [{ notice: true }] : [{ who: 'Blaze', say: 'A notice board. Mia is waiting. I will talk to her first.' }], advance: false };
  }
  const say = current?.elsewhere?.[place] ?? IDLE[place] ?? 'Nothing here.';
  return { scenes: [{ who: place === 'mia' ? 'Mia' : 'Blaze', say }], advance: false };
}

/** World changes already made before this step, so a saved mission looks right when it is opened again. */
export const effectsBefore = (mission: Mission, step: number) =>
  mission.steps.slice(0, step).flatMap((s) => s.scenes.flatMap((x) => ('effect' in x ? [x.effect] : [])));
