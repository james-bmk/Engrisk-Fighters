import elements from '../../../content/hush/elements.json';
import foes from '../../../content/hush/foes.json';
import items from '../../../content/hush/items.json';
import quests from '../../../content/hush/quests.json';
import story from '../../../content/hush/story.json';
import world from '../../../content/hush/world.json';
import type { AreaSpec, ElementSpec, FoeSpec, ItemData, Line, Quest, Step } from './types';

export interface TalkLine extends Line { do?: string }
export interface Story {
  chapters: { name: string; vi: string }[];
  steps: Step[];
  after: { goal: string; vi: string };
  talks: Record<string, TalkLine[]>;
  /** What freed people say: [flag, English, Vietnamese]. The last true one is used. */
  chatter: Record<string, [string, string, string][]>;
  ending: { ask: string; destroy: EndingLine; name: EndingLine };
}
export interface EndingLine { start: string; options: string[]; why: string }

export const ELEMENTS = elements as unknown as ElementSpec[];
export const FOES = foes as unknown as Record<string, FoeSpec>;
export const ITEMS = items as unknown as ItemData;
export const STORY = story as unknown as Story;
export const QUESTS = quests as unknown as Quest[];
export type { Quest };
export const WORLD = world as unknown as AreaSpec[];
export const areaSpec = (id: string) => WORLD.find((a) => a.id === id)!;
export const elementSpec = (id: string) => ELEMENTS.find((e) => e.id === id)!;
