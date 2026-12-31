import aiProfiles from '../../content/ai.json';
import bossList from '../../content/bosses.json';
import combat from '../../content/combat.json';
import matchRules from '../../content/match-rules.json';
import { createBossAi, createRng } from '../core/ai/ai';
import { answer, answerText, createChallenge, showHint, timeUp, type Challenge } from '../core/challenge/challenge';
import { canPress, createMatch, resolveUltimate, step, TICKS_PER_SECOND, type MatchSetup } from '../core/combat/engine';
import type { BossConfig, CombatEvent, InputFrame, MatchRules, MatchState } from '../core/combat/types';
import type { Question } from '../core/questions/types';

export type Difficulty = keyof typeof aiProfiles;
export type Mode = keyof typeof matchRules;

/** Fighting numbers for the engine, plus what the menus show. */
export interface Boss extends BossConfig { title: string; about: string; tip: string; tipVi: string; color: string }
export const BOSSES = bossList as Boss[];

export interface Settings {
  boss: string;
  difficulty: Difficulty;
  mode: Mode;
  challenges: boolean;
  /** Overrides the mode's question budget when set. */
  questionBudget: number | null;
}

export interface Practised {
  question: Question;
  correct: boolean;
}

/**
 * Connects the combat engine to the learning side. The engine knows nothing
 * about English; questions know nothing about fighters.
 */
export class MatchController {
  readonly rules: MatchRules;
  readonly boss: Boss;
  private setup: MatchSetup;
  state: MatchState;
  challenge: Challenge | null = null;
  practised: Practised[] = [];
  private asked = 0;
  /** Runs only while a question is waiting for an answer, not while its explanation is read. */
  private answerTicks = 0;
  private think;

  constructor(
    readonly settings: Settings,
    private nextQuestion: () => Question,
    seed: number,
  ) {
    const base = matchRules[settings.mode];
    this.rules = { ...base, questionBudget: settings.questionBudget ?? base.questionBudget };
    this.boss = BOSSES.find((b) => b.id === settings.boss) ?? BOSSES[0]!;
    this.setup = { rules: this.rules, config: combat, boss: this.boss, level: aiProfiles[settings.difficulty] };
    this.state = createMatch(this.setup);
    this.think = createBossAi(this.setup, createRng(seed));
  }

  get playerCanAct() {
    return canPress(this.state, combat);
  }

  get secondsLeft() {
    return Math.ceil(this.answerTicks / TICKS_PER_SECOND);
  }

  get secondsAllowed() {
    const type = this.challenge?.question.typed?.exercise.type;
    return type === 'build' || type === 'transform' ? this.rules.sentenceSeconds : this.rules.answerSeconds;
  }

  tick(input: InputFrame): CombatEvent[] {
    if (this.challenge && !this.challenge.result && --this.answerTicks <= 0) this.settle(timeUp(this.challenge));
    const events = step(this.state, { player: input, opponent: this.think(this.state) }, this.setup);
    if (events.some((e) => e.type === 'ultimateRequested')) this.openChallenge();
    return events;
  }

  private openChallenge() {
    if (!this.settings.challenges || this.asked >= this.rules.questionBudget) {
      resolveUltimate(this.state, this.rules.unchallengedPower);
      return;
    }
    this.asked += 1;
    this.challenge = createChallenge(this.nextQuestion());
    this.answerTicks = this.secondsAllowed * TICKS_PER_SECOND;
  }

  hint() {
    if (this.challenge) this.challenge = showHint(this.challenge);
  }

  answer(index: number) {
    const before = this.challenge;
    if (!before || before.result) return;
    this.settle(answer(before, index));
  }

  answerText(text: string) {
    const before = this.challenge;
    if (!before || before.result) return;
    this.settle(answerText(before, text));
  }

  private settle(next: Challenge) {
    this.challenge = next;
    if (next.result) this.practised.push({ question: next.question, correct: next.result.correct });
  }

  /** Closes a finished challenge and lets the Ultimate play. */
  finishChallenge() {
    if (!this.challenge?.result) return;
    resolveUltimate(this.state, this.challenge.result.power, this.challenge.result.timeUp);
    this.challenge = null;
  }
}
