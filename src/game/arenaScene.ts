import * as Phaser from 'phaser';
import characters from '../../content/characters.json';
import combat from '../../content/combat.json';
import { TICKS_PER_SECOND } from '../core/combat/engine';
import type { CombatEvent, Side } from '../core/combat/types';
import { FRAME_SIZE, frameFor, registerFighterTextures, SCALE } from './sprites';
import type { MatchController } from '../app/matchController';

export const WIDTH = 960;
export const HEIGHT = 540;
const FLOOR = 462;
const TICK_MS = 1000 / TICKS_PER_SECOND;

export interface ArenaHooks {
  /** Called once the arena has built its textures. */
  ready(): void;
  controller(): MatchController | null;
  paused(): boolean;
  /** Runs exactly one simulation tick and returns what happened. */
  tick(): CombatEvent[];
  rendered(): void;
}

export class ArenaScene extends Phaser.Scene {
  private fighters!: Record<Side, Phaser.GameObjects.Image>;
  private accumulator = 0;
  private freeze = 0;
  private flash: Record<Side, number> = { player: 0, opponent: 0 };

  constructor(private hooks: ArenaHooks) {
    super('arena');
  }

  create() {
    this.drawBackground();
    registerFighterTextures(this, 'blaze', characters.blaze.palette);
    registerFighterTextures(this, 'volt', characters.volt.palette);
    const make = (key: string, x: number) =>
      this.add.image(x, FLOOR, `${key}-idle0`).setOrigin(0.5, 46 / FRAME_SIZE).setScale(SCALE);
    this.fighters = { player: make('blaze', 280), opponent: make('volt', 680) };
    this.fighters.opponent.setFlipX(true);
    this.hooks.ready();
  }

  private drawBackground() {
    const g = this.add.graphics();
    const sky = [0x140f2e, 0x1d1640, 0x2a1d52, 0x3b2463, 0x54306f, 0x7a3f73];
    sky.forEach((c, i) => g.fillStyle(c).fillRect(0, i * 70, WIDTH, 70));
    g.fillStyle(0xffe9b0).fillRect(760, 60, 56, 56).fillRect(748, 72, 80, 32);
    for (let i = 0; i < 70; i++) g.fillStyle(0xffffff, 0.7).fillRect((i * 137 + i * i * 29) % WIDTH, (i * 71 + i * i * 13) % 220, 3, 3);
    for (let i = 0; i < 16; i++) {
      const x = i * 62;
      const h = 80 + ((i * 53) % 130);
      g.fillStyle(0x1a1236).fillRect(x, FLOOR - 40 - h, 52, h + 40);
      for (let wy = FLOOR - 28 - h; wy < FLOOR - 60; wy += 22) {
        for (let wx = x + 8; wx < x + 44; wx += 16) {
          if ((wx + wy + i) % 3 === 0) g.fillStyle(0xffd166, 0.55).fillRect(wx, wy, 6, 9);
        }
      }
    }
    g.fillStyle(0x4b3f72).fillRect(0, FLOOR - 6, WIDTH, HEIGHT - FLOOR + 6);
    g.fillStyle(0x8f7fc4).fillRect(0, FLOOR - 6, WIDTH, 6);
    g.fillStyle(0x3a3060);
    for (let x = 0; x < WIDTH; x += 64) g.fillRect(x, FLOOR + 20, 32, 8).fillRect(x + 32, FLOOR + 52, 32, 8);
  }

  override update(_time: number, delta: number) {
    const controller = this.hooks.controller();
    if (!controller) return;
    if (this.hooks.paused()) {
      this.accumulator = 0;
    } else {
      // Clamp so a background tab does not fast-forward the fight on return.
      this.accumulator = Math.min(this.accumulator + delta, TICK_MS * 6);
      while (this.accumulator >= TICK_MS) {
        this.accumulator -= TICK_MS;
        if (this.freeze > 0) this.freeze -= 1; // hit stop
        else for (const e of this.hooks.tick()) this.react(e);
      }
    }
    this.sync(controller);
    this.hooks.rendered();
  }

  private sync(controller: MatchController) {
    const { state } = controller;
    for (const side of ['player', 'opponent'] as const) {
      const f = state[side];
      const key = side === 'player' ? 'blaze' : 'volt';
      const frame = frameFor(f, combat, state.phase === 'ultimate' ? state.phaseTick : null);
      if (this.flash[side] > 0) this.flash[side] -= 1;
      const img = this.fighters[side];
      img.setTexture(`${key}-${frame}${this.flash[side] > 0 ? '-flash' : ''}`);
      img.setPosition(Math.round(f.x), FLOOR).setFlipX(f.facing === -1);
      img.setAlpha(f.action === 'dodge' ? 0.55 : 1);
    }
  }

  resetEffects() {
    this.freeze = 0;
    this.accumulator = 0;
    this.flash = { player: 0, opponent: 0 };
    this.tweens.killAll();
    for (const child of [...this.children.list]) if (child.getData('fx')) child.destroy();
    this.cameras.main.resetFX();
  }

  private react(e: CombatEvent) {
    const x = (side: Side) => this.fighters[side].x;
    if (e.type === 'hit') {
      if (e.blocked) {
        this.popup(x(e.target), 'BLOCK', '#9fd8ff', 22);
        this.sparks(x(e.target), 0x9fd8ff, 6);
      } else {
        this.freeze = 5;
        this.flash[e.target] = 6;
        this.cameras.main.shake(90, 0.006);
        this.popup(x(e.target), `-${e.damage}`, '#ffe066', 30);
        this.sparks(x(e.target), 0xffe066, 10);
      }
    } else if (e.type === 'dodged') {
      this.popup(x(e.target), 'DODGE!', '#b8ffb0', 22);
    } else if (e.type === 'ultimateHit') {
      this.freeze = 10;
      this.flash.opponent = 14;
      this.cameras.main.shake(350, 0.018);
      this.cameras.main.flash(180, 255, 170, 60);
      const from = x('player');
      const to = x('opponent');
      const beam = this.add.rectangle((from + to) / 2, FLOOR - 80, Math.abs(to - from) + 60, 46, 0xff9b2f).setData('fx', true);
      this.tweens.add({ targets: beam, scaleY: 0, alpha: 0, duration: 420, onComplete: () => beam.destroy() });
      this.sparks(to, 0xff9b2f, 30);
      this.popup(to, `-${e.damage}`, '#ff9b2f', 48);
    }
  }

  private popup(x: number, text: string, color: string, size: number) {
    const label = this.add
      .text(x, FLOOR - 200, text, { fontFamily: "'Be Vietnam Pro', sans-serif", fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#1c1530', strokeThickness: 6 })
      .setOrigin(0.5)
      .setData('fx', true);
    this.tweens.add({ targets: label, y: label.y - 50, alpha: 0, duration: 700, onComplete: () => label.destroy() });
  }

  private sparks(x: number, color: number, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const s = this.add.rectangle(x, FLOOR - 90, 8, 8, color).setData('fx', true);
      this.tweens.add({
        targets: s,
        x: x + Math.cos(angle) * 70,
        y: FLOOR - 90 + Math.sin(angle) * 70,
        alpha: 0,
        duration: 260,
        onComplete: () => s.destroy(),
      });
    }
  }
}
