import * as Phaser from 'phaser';
import combat from '../../content/combat.json';
import { currentMove, FALL_RADIUS, isFalling, TICKS_PER_SECOND } from '../core/combat/engine';
import type { BossConfig, CombatEvent, Hazard, HazardKind, Side } from '../core/combat/types';
import type { MatchController } from '../app/matchController';
import { STRINGS as S } from '../ui/strings';
import { bossShot, playerShot, type Shot } from './animation';
import { blazeArt } from './fighters/blaze';
import { brambleArt } from './fighters/bramble';
import { grumbleArt } from './fighters/grumble';
import { nixArt } from './fighters/nix';
import { rivetArt } from './fighters/rivet';
import { vesperArt } from './fighters/vesper';
import { voltArt } from './fighters/volt';
import { effects } from './fx';
import type { FighterArt } from './painter';
import { cloud } from './pixelArt';
import { FLOOR_Y, STAGES } from './stages';

export const WIDTH = 960;
export const HEIGHT = 540;
/** One art pixel is three screen pixels everywhere, in the village and here. */
const ZOOM = 3;
const FLOOR = FLOOR_Y * ZOOM;
const TICK_MS = 1000 / TICKS_PER_SECOND;

const BOSS_ART: Record<string, () => FighterArt> = { volt: voltArt, grumble: grumbleArt, vesper: vesperArt, nix: nixArt, bramble: brambleArt, rivet: rivetArt };
const FONT = "'Be Vietnam Pro', sans-serif";
const HAZARD_ART: Record<HazardKind, string> = {
  fireball: 'fireball', rock: 'rock', orb: 'orb', wave: 'wave-stone', bolt: 'bolt', boulder: 'boulder', moonbeam: 'moonbeam',
  icicle: 'icicle', seed: 'seed', root: 'root', bomb: 'bomb',
};
/** Ground waves look different for each boss. */
const WAVE_ART: Record<string, string> = { vesper: 'wave-wind', nix: 'wave-ice', bramble: 'wave-thorn', rivet: 'wave-spark' };
/** Seen dropping from above; the others arrive at once. */
const DROPS: HazardKind[] = ['boulder', 'icicle', 'bomb'];

export interface ArenaHooks {
  /** Called once the arena has built its textures. */
  ready(): void;
  controller(): MatchController | null;
  paused(): boolean;
  /** Runs exactly one simulation tick and returns what happened. */
  tick(): CombatEvent[];
  rendered(): void;
}

type Image = Phaser.GameObjects.Image;

export class ArenaScene extends Phaser.Scene {
  private stage!: Image;
  private fighters!: Record<Side, Image>;
  private shadows!: Record<Side, Phaser.GameObjects.Ellipse>;
  private art: Record<string, { w: number; h: number; anchor: [number, number] }> = {};
  private effectFrames: Record<string, number> = {};
  private hazards = new Map<number, { body: Image; mark?: Image }>();
  private cue!: Phaser.GameObjects.Text;
  private dizzy!: Image;
  private shield!: Image;
  private aura!: Image;
  private rage!: Image;
  private dark!: Phaser.GameObjects.Rectangle;
  private cutin!: Phaser.GameObjects.Container;
  private phoenix!: Image;
  private accumulator = 0;
  private freeze = 0;
  private flash: Record<Side, number> = { player: 0, opponent: 0 };
  private clock = 0;
  private drift: Image[] = [];

  constructor(private hooks: ArenaHooks) {
    super('arena');
  }

  create() {
    for (const [name, frames] of Object.entries(effects())) {
      this.effectFrames[name] = frames.length;
      frames.forEach((f, i) => this.textures.addCanvas(`fx-${name}-${i}`, f));
    }
    this.textures.addCanvas('storm-cloud', cloud());
    this.loadFighter('blaze', blazeArt);
    this.showStage('volt');
    this.shadows = {
      player: this.add.ellipse(0, FLOOR + 3, 110, 18, 0x0a0620, 0.45).setDepth(5),
      opponent: this.add.ellipse(0, FLOOR + 3, 150, 22, 0x0a0620, 0.45).setDepth(5),
    };
    const fighter = (key: string, depth: number) => this.add.image(0, FLOOR, key).setScale(ZOOM).setDepth(depth);
    this.rage = fighter('blaze-idle-0', 9).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.fighters = { opponent: fighter('blaze-idle-0', 10), player: fighter('blaze-idle-0', 12) };
    this.dizzy = this.add.image(0, 0, 'fx-stars-0').setScale(ZOOM).setDepth(20).setVisible(false);
    this.aura = this.add.image(0, 0, 'fx-aura-0').setScale(ZOOM).setDepth(13).setVisible(false);
    this.shield = this.add.image(0, 0, 'fx-shield-0').setScale(ZOOM).setDepth(14).setVisible(false);
    this.cue = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#1a1030', backgroundColor: '#ffd166', padding: { x: 12, y: 4 } }).setOrigin(0.5).setDepth(40).setVisible(false);
    this.dark = this.add.rectangle(0, 0, WIDTH, HEIGHT, 0x080416).setOrigin(0).setDepth(8).setAlpha(0);
    this.phoenix = this.add.image(0, 0, 'fx-phoenix-0').setDepth(30).setVisible(false);
    // The cut-in: Blaze close up, the same frame the fight uses, much larger.
    const lines = this.add.image(0, 0, 'fx-lines-0').setScale(ZOOM);
    const close = this.add.image(-250, 45, 'blaze-charge-0').setScale(9);
    const mask = this.add.text(130, 0, S.ultimateName, { fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#ffe08a', stroke: '#3a0f28', strokeThickness: 10 }).setOrigin(0.5);
    close.setCrop(24, 27, 56, 20);
    this.cutin = this.add.container(WIDTH / 2, 190, [lines, close, mask]).setDepth(50).setVisible(false);
    this.hooks.ready();
  }

  private loadFighter(key: string, make: () => FighterArt) {
    if (this.art[key]) return;
    const { frames, w, h, anchor } = make();
    this.art[key] = { w, h, anchor };
    for (const [name, list] of Object.entries(frames)) list.forEach((f, i) => this.textures.addCanvas(`${key}-${name}-${i}`, f));
  }

  private showStage(id: string) {
    if (!this.textures.exists(`stage-${id}`)) this.textures.addCanvas(`stage-${id}`, STAGES[id]!());
    this.stage ??= this.add.image(0, 0, `stage-${id}`).setOrigin(0).setScale(ZOOM).setDepth(0);
    this.stage.setTexture(`stage-${id}`);
    this.drift.forEach((c) => c.destroy());
    this.drift = id === 'volt' ? [0, 1, 2, 3].map((i) => this.add.image(i * 280, 40 + (i % 2) * 34, 'storm-cloud').setScale(ZOOM).setAlpha(0.8).setDepth(1)) : [];
  }

  /** Gets the pictures ready for the chosen boss. Each one is drawn the first time it is met. */
  prepare(boss: BossConfig) {
    this.loadFighter(boss.id, BOSS_ART[boss.id]!);
    this.showStage(boss.id);
    this.shadows.opponent.setSize(boss.width * 1.7, 22);
    this.resetEffects();
  }

  override update(_time: number, delta: number) {
    this.clock += delta;
    for (const c of this.drift) c.x = ((c.x + delta * 0.012 + 100) % (WIDTH + 200)) - 100;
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
        else for (const e of this.hooks.tick()) this.react(e, controller);
      }
    }
    this.sync(controller);
    this.hooks.rendered();
  }

  private pose(img: Image, key: string, shot: Shot, x: number, y: number, facing: number) {
    const { w, h, anchor } = this.art[key]!;
    const name = `${key}-${shot.name}-${shot.frame}`;
    img.setTexture(this.textures.exists(name) ? name : `${key}-idle-0`);
    img.setOrigin(facing === 1 ? anchor[0] / w : 1 - anchor[0] / w, anchor[1] / h);
    img.setFlipX(facing === -1).setPosition(Math.round(x), Math.round(FLOOR + 6 - y));
  }

  private sync(controller: MatchController) {
    const { state, boss, settings } = controller;
    const { player: p, opponent: b } = state;
    const tick = state.phaseTick;
    const hero = this.fighters.player;
    const foe = this.fighters.opponent;
    this.pose(hero, 'blaze', playerShot(state, combat), p.x, p.y, p.facing);
    this.pose(foe, boss.id, bossShot(state, boss), b.x, b.y, b.facing);
    const move = currentMove(state, boss);
    const winding = state.phase === 'fight' && b.action === 'windup';

    for (const side of ['player', 'opponent'] as const) {
      const img = this.fighters[side];
      if (this.flash[side] > 0) this.flash[side] -= 1;
      const danger = side === 'opponent' && winding && Math.floor(b.actionTick / 5) % 2 === 0;
      // A soft glow for light hits: a big boss must not blink full white during a combo.
      if (this.flash[side] > 0) img.setTint(0x5a5248).setTintMode(Phaser.TintModes.ADD);
      else if (danger) img.setTint(move?.unblockable ? 0x5c1a10 : 0x4a3a08).setTintMode(Phaser.TintModes.ADD);
      else img.setTint(0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
      this.shadows[side].x = img.x;
      this.shadows[side].setScale(1 - Math.min(0.5, state[side].y / 260));
    }
    hero.setAlpha(p.action === 'dodge' ? 0.6 : p.safeTicks > 0 && p.action !== 'hit' && Math.floor(p.safeTicks / 4) % 2 ? 0.45 : 1);

    // Rage: a glowing copy behind the boss.
    this.rage.setVisible(b.enraged && b.action !== 'ko');
    if (this.rage.visible) {
      this.rage.setTexture(foe.texture.key).setOrigin(foe.originX, foe.originY).setFlipX(foe.flipX).setPosition(foe.x, foe.y + 4);
      this.rage.setTint(0xff3a20).setTintMode(Phaser.TintModes.FILL).setScale(ZOOM * (1.06 + Math.sin(this.clock / 90) * 0.02)).setAlpha(0.5);
    }

    const top = FLOOR - b.y - (this.art[boss.id]!.anchor[1] - 6) * ZOOM * 0.98;
    const cueOn = winding && Boolean(move);
    this.cue.setVisible(cueOn);
    if (cueOn && move) {
      this.cue.setText(settings.difficulty === 'hard' ? '!' : S.cues[move.answer]).setBackgroundColor(move.answer === 'ATTACK' ? '#8dff9a' : move.unblockable ? '#ff5a45' : '#ffd166').setColor(move.unblockable ? '#ffffff' : '#1a1030');
      this.cue.setPosition(Phaser.Math.Clamp(b.x, 90, WIDTH - 90), Math.max(112, top + 10)).setScale(1 + Math.sin(this.clock / 60) * 0.05);
    }
    this.dizzy.setVisible(state.phase === 'fight' && b.action === 'stunned');
    if (this.dizzy.visible) this.dizzy.setTexture(`fx-stars-${Math.floor(this.clock / 110) % 3}`).setPosition(b.x + b.facing * 20, top + 70);
    this.shield.setVisible(p.action === 'block');
    if (this.shield.visible) this.shield.setPosition(p.x + p.facing * 58, FLOOR - 80).setFlipX(p.facing === -1).setAlpha(p.actionTick < combat.block.parryWindow ? 1 : 0.55);

    this.aura.setVisible(p.shieldTicks > 0 && (p.shieldTicks > 60 || Math.floor(p.shieldTicks / 5) % 2 === 0));
    if (this.aura.visible) this.aura.setTexture(`fx-aura-${Math.floor(this.clock / 90) % 2}`).setPosition(p.x, FLOOR - 76 - p.y);
    if (p.action === 'rush' && state.phase === 'fight') for (const y of [40, 90]) this.ember(p.x - p.facing * 30, FLOOR - y);

    this.syncHazards(state.hazards, boss);
    this.syncUltimate(state.phase === 'ultimate' ? tick : null, state.ultimatePower, p.x, b.x, p.facing, state.ultimateReflected);
  }

  private syncHazards(list: Hazard[], boss: BossConfig) {
    const live = new Set(list.map((h) => h.id));
    for (const [id, v] of this.hazards) if (!live.has(id)) { v.body.destroy(); v.mark?.destroy(); this.hazards.delete(id); }
    for (const h of list) {
      const art = h.kind === 'wave' ? WAVE_ART[boss.id] ?? 'wave-stone' : HAZARD_ART[h.kind];
      let v = this.hazards.get(h.id);
      if (!v) {
        v = { body: this.add.image(h.x, 0, `fx-${art}-0`).setScale(ZOOM).setDepth(16) };
        if (isFalling(h.kind)) {
          v.mark = this.add.image(h.x, FLOOR + 3, 'fx-marker-0').setScale((FALL_RADIUS * 2) / 34, ZOOM).setDepth(6);
          v.body.setOrigin(0.5, 1).setVisible(false);
        } else if (h.kind === 'wave') v.body.setOrigin(0.5, 1);
        this.hazards.set(h.id, v);
      }
      const frames = this.effectFrames[art]!;
      v.body.setTexture(`fx-${art}-${Math.floor(this.clock / 70) % frames}`);
      if (v.mark) {
        v.mark.setTexture(`fx-marker-${Math.floor(this.clock / 90) % 2}`).setVisible(h.delay > 0);
        const falling = DROPS.includes(h.kind) && h.delay < 22;
        v.body.setVisible(h.delay === 0 || falling).setPosition(h.x, FLOOR + 10 - (falling ? h.delay * 21 : 0));
        if (h.delay === 0) v.body.setAlpha(Math.min(1, h.ttl / 6));
      } else v.body.setPosition(h.x, h.kind === 'wave' ? FLOOR + 6 : FLOOR - h.y).setFlipX(h.vx < 0);
    }
  }

  /** The Ultimate is a short film: darkness, a close-up, then a bird of fire. */
  private syncUltimate(tick: number | null, power: number, from: number, to: number, facing: number, reflected: boolean) {
    const { impactAt, duration, returnTicks } = combat.ultimate;
    this.dark.setAlpha(tick === null ? 0 : tick < impactAt ? Math.min(0.72, tick / 14) : Math.max(0, 0.72 - (tick - impactAt) / 40));
    const closeUp = tick !== null && tick < 52;
    this.cutin.setVisible(closeUp);
    if (closeUp) {
      const enter = Math.max(0, 1 - tick / 9);
      const leave = Math.max(0, (tick - 44) / 8);
      this.cutin.setPosition(WIDTH / 2 - enter * WIDTH + leave * WIDTH, 220).setScale(1, 1 - leave * 0.8);
    }
    const start = impactAt - 26;
    const flying = tick !== null && tick >= start && tick < (reflected ? impactAt + returnTicks : Math.min(duration, impactAt + 22));
    this.phoenix.setVisible(flying);
    if (flying) {
      const back = reflected && tick >= impactAt;
      // Thrown back, it flies the same way in reverse.
      const t = back ? 1 - (tick - impactAt) / returnTicks : (tick - start) / 26;
      const heading = back ? -facing : facing;
      const size = (2.2 + power * 1.8) * Math.min(1, 0.4 + t);
      this.phoenix.setTexture(`fx-phoenix-${Math.floor(tick / 4) % 4}`).setScale(size).setFlipX(heading === -1);
      this.phoenix.setPosition(from + (to - from) * t, FLOOR - 110 - Math.sin(Math.min(1, t) * Math.PI) * 46);
      if (tick % 2 === 0) this.ember(this.phoenix.x - heading * 60, this.phoenix.y);
    }
  }

  resetEffects() {
    this.freeze = 0;
    this.accumulator = 0;
    this.flash = { player: 0, opponent: 0 };
    this.tweens.killAll();
    for (const v of this.hazards.values()) { v.body.destroy(); v.mark?.destroy(); }
    this.hazards.clear();
    for (const child of [...this.children.list]) if (child.getData('fx')) child.destroy();
    this.cameras.main.resetFX();
  }

  private react(e: CombatEvent, { state, boss }: MatchController) {
    const { player: p, opponent: b } = state;
    const shake = (ms: number, power: number) => this.cameras.main.shake(ms, power);
    if (e.type === 'swing') {
      if (e.side === 'opponent') {
        const move = boss.moves.find((m) => m.id === e.move);
        if (move?.range !== undefined && !move.lunge) this.burst('slash-boss', b.x + b.facing * (boss.width / 2 + 40), FLOOR - 90 - b.y, b.facing, 1.5);
      } else if (e.move === 'kick' || e.move === 'heavy' || e.move === 'rising') {
        const delay = (combat.moves[e.move].startup - 2) * TICK_MS;
        this.time.delayedCall(delay, () => { if (p.action === e.move) this.burst('slash', p.x + p.facing * 62, FLOOR - (e.move === 'heavy' ? 100 : 76), p.facing, e.move === 'kick' ? 1 : 1.4); if (e.move === 'rising') for (let i = 0; i < 16; i++) this.ember(p.x + p.facing * (30 + Math.random() * 40), FLOOR - 30 - Math.random() * 170); });
      }
    } else if (e.type === 'hit') this.hit(e, state, boss, shake);
    else if (e.type === 'parry') {
      this.freeze = 9;
      this.popup(p.x, FLOOR - 220, S.perfect, '#8ffcff', 34);
      this.burst('impact', p.x + p.facing * 60, FLOOR - 90, 1, 1.4);
    } else if (e.type === 'dodged') this.popup(p.x, FLOOR - 200, S.dodged, '#b8ffb0', 24);
    else if (e.type === 'shieldBroken') {
      this.freeze = 6;
      this.popup(p.x, FLOOR - 210, S.shieldBroken, '#ffd98a', 30);
      for (let i = 0; i < 14; i++) this.ember(p.x + (Math.random() - 0.5) * 110, FLOOR - 20 - Math.random() * 130);
    } else if (e.type === 'armoured') this.popup(b.x, FLOOR - 285, S.armoured, '#c3cbd8', 20);
    else if (e.type === 'blink') for (const x of [e.from, e.to]) this.sparks(x, FLOOR - 80, 0xa8f0ff, 14);
    else if (e.type === 'healed') this.popup(b.x + (Math.random() - 0.5) * 60, FLOOR - 250, `+${e.amount}`, '#8dff9a', 24);
    else if (e.type === 'interrupted') this.popup(b.x, FLOOR - 290, S.interrupted, '#ffe066', 36);
    else if (e.type === 'guardBreak') this.popup(b.x, FLOOR - 260, S.guardBreak, '#ffb84d', 32);
    else if (e.type === 'stunned') {
      this.freeze = 12;
      shake(220, 0.012);
      this.popup(b.x, FLOOR - 270, S.stunned, '#ffe066', 38);
      this.sparks(b.x, FLOOR - 110 - b.y, boss.id === 'grumble' ? 0xb3a595 : 0xffe066, 18);
    } else if (e.type === 'enraged') {
      shake(500, 0.01);
      this.cameras.main.flash(260, 255, 70, 40);
      this.popup(b.x, FLOOR - 325, S.enraged, '#ff7a5c', 34);
    } else if (e.type === 'land') {
      if (e.kind === 'bolt') this.cameras.main.flash(70, 170, 200, 255);
      shake(110, e.kind === 'boulder' || e.kind === 'bomb' ? 0.01 : 0.005);
      this.sparks(e.x, FLOOR - 10, { bolt: 0x8ffcff, boulder: 0xb3a595, moonbeam: 0xff9ad0, icicle: 0xa8f0ff, root: 0x855638, bomb: 0xffa63d }[e.kind as 'bolt'] ?? 0xffffff, 8);
    } else if (e.type === 'spawn' && e.kind === 'wave') shake(180, 0.01);
    else if (e.type === 'ultimateReflected') {
      this.freeze = 8;
      this.burst('impact', b.x + b.facing * (boss.width / 2), FLOOR - 110 - b.y, 1, 2);
      this.popup(b.x, FLOOR - 260, S.reflected, '#9fd8ff', 38);
    } else if (e.type === 'ultimateBackfire') {
      this.freeze = 10;
      this.flash.player = 12;
      shake(350, 0.016);
      this.cameras.main.flash(160, 255, 110, 60);
      this.burst('impact-hurt', p.x, FLOOR - 90, 1, 2);
      this.popup(p.x, FLOOR - 210, `-${e.damage}`, '#ff8f7a', 52);
    } else if (e.type === 'ultimateHit') {
      this.freeze = 12;
      this.flash.opponent = 14;
      shake(450, 0.02);
      this.cameras.main.flash(200, 255, 170, 60);
      for (let i = 0; i < 26; i++) this.ember(b.x + (Math.random() - 0.5) * 130, FLOOR - 40 - Math.random() * 150);
      this.burst('impact', b.x, FLOOR - 110 - b.y, 1, 3);
      this.popup(b.x, FLOOR - 230, `-${e.damage}`, '#ffb84d', 60);
    }
  }

  private hit(e: Extract<CombatEvent, { type: 'hit' }>, state: MatchController['state'], boss: BossConfig, shake: (ms: number, power: number) => void) {
    const target = state[e.target];
    const [x, y] = [target.x, FLOOR - target.y];
    if (e.blocked) {
      this.popup(x, y - 200, S.block, '#9fd8ff', 22);
      this.sparks(x, y - 90, 0x9fd8ff, 6);
      return;
    }
    const strong = e.heavy || e.damage >= 13;
    this.freeze = strong ? 8 : 4;
    this.flash[e.target] = strong ? 7 : 4;
    shake(strong ? 150 : 70, strong ? 0.01 : 0.004);
    const contact = e.target === 'opponent' ? x - Math.sign(x - state.player.x) * boss.width * 0.3 : x;
    this.burst(e.target === 'opponent' ? 'impact' : 'impact-hurt', contact, y - 90 + (Math.random() - 0.5) * 30, 1, strong ? 1.4 : 0.9);
    this.popup(x + (Math.random() - 0.5) * 50, y - 200, `-${e.damage}`, e.target === 'opponent' ? '#ffe066' : '#ff8f7a', strong ? 40 : 28);
  }

  /** Plays a short effect once. */
  private burst(name: string, x: number, y: number, facing: number, size: number) {
    const img = this.add.image(x, y, `fx-${name}-0`).setScale(ZOOM * size).setFlipX(facing === -1).setDepth(24).setData('fx', true);
    [1, 2].forEach((i) => this.time.delayedCall(i * 55, () => img.active && img.setTexture(`fx-${name}-${i}`)));
    this.time.delayedCall(170, () => img.destroy());
  }

  private ember(x: number, y: number) {
    const s = this.add.rectangle(x, y, 9, 9, [0xffe08a, 0xffa63d, 0xe2492c][Math.floor(Math.random() * 3)]).setDepth(29).setData('fx', true);
    this.tweens.add({ targets: s, y: y - 40 - Math.random() * 60, x: x + (Math.random() - 0.5) * 60, alpha: 0, duration: 500 + Math.random() * 300, onComplete: () => s.destroy() });
  }

  private popup(x: number, y: number, text: string, color: string, size: number) {
    const label = this.add
      .text(Phaser.Math.Clamp(x, 110, WIDTH - 110), Math.max(130, y), text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#1c1530', strokeThickness: 7 })
      .setOrigin(0.5).setDepth(45).setScale(1.35).setData('fx', true);
    this.tweens.add({ targets: label, scale: 1, duration: 110 });
    this.tweens.add({ targets: label, y: label.y - 44, alpha: 0, delay: 220, duration: 560, onComplete: () => label.destroy() });
  }

  private sparks(x: number, y: number, color: number, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const s = this.add.rectangle(x, y, 9, 9, color).setDepth(23).setData('fx', true);
      this.tweens.add({ targets: s, x: x + Math.cos(angle) * 80, y: y + Math.sin(angle) * 60, alpha: 0, duration: 320, onComplete: () => s.destroy() });
    }
  }
}
