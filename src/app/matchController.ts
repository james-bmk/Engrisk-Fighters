import aiProfiles from '../../content/ai.json';
import combat from '../../content/combat.json';
import matchRules from '../../content/match-rules.json';
import { createAi, createRng } from '../core/ai/ai';
import { answer, createChallenge, showHint, type Challenge } from '../core/challenge/challenge';
import { canAct, createMatch, resolveUltimate, step } from '../core/combat/engine';
import type { CombatEvent, InputFrame, MatchRules, MatchState } from '../core/combat/types';
import type { Question } from '../core/questions/types';

export type Difficulty = keyof typeof aiProfiles;
export type Mode = keyof typeof matchRules;

export interface Settings {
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
  state: MatchState;
  challenge: Challenge | null = null;
  practised: Practised[] = [];
  private asked = 0;
  private think;

  constructor(
    readonly settings: Settings,
    private nextQuestion: () => Question,
    seed: number,
  ) {
    const base = matchRules[settings.mode];
    this.rules = { ...base, questionBudget: settings.questionBudget ?? base.questionBudget };
    this.state = createMatch(this.rules, combat);
    this.think = createAi(() => aiProfiles[settings.difficulty], combat, createRng(seed));
  }

  get playerCanAct() {
    return this.state.phase === 'fight' && canAct(this.state.player);
  }

  tick(input: InputFrame): CombatEvent[] {
    const events = step(this.state, { player: input, opponent: this.think(this.state) }, this.rules, combat);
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
  }

  hint() {
    if (this.challenge) this.challenge = showHint(this.challenge);
  }

  answer(index: number) {
    const before = this.challenge;
    if (!before || before.result) return;
    this.challenge = answer(before, index);
    if (this.challenge.result) {
      this.practised.push({ question: before.question, correct: this.challenge.result.correct });
    }
  }

  /** Closes a finished challenge and lets the Ultimate play. */
  finishChallenge() {
    if (!this.challenge?.result) return;
    resolveUltimate(this.state, this.challenge.result.power);
    this.challenge = null;
  }
}
