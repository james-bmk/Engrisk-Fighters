import * as Phaser from 'phaser';
import type { ElementSpec, Item, ItemData, Prop } from '../../core/hush/types';
import { spikesUp, TPS, type Foe, type GameEvent, type World } from '../../core/hush/engine';
import { centre, TILE } from '../../core/hush/map';
import { VILLAGERS, villager } from '../cutscene/cast';
import { glow, house, lantern, type Canvas } from '../pixelArt';
import { heroFrames, foeFrames, kaiFrames, spirit } from './foeArt';
import * as art from './worldArt';

const ZOOM = 3;
const TICK_MS = 1000 / TPS;
const FONT = "'Be Vietnam Pro', sans-serif";
type Image = Phaser.GameObjects.Image;

/** How one thing looks right now. */
export interface PropState { visible: boolean; on: boolean; /** Colour of the "!" over somebody with a side quest. */ sign?: string | undefined }
export interface HushHooks {
  /** Runs one tick when the game is not paused, and returns what happened. */
  tick(): GameEvent[] | null;
  world(): World | null;
  prop(p: Prop): PropState;
  /** Where the arrow points, in art pixels. */
  goal(): { x: number; y: number } | null;
  companion(): 'echo' | 'none';
  rendered(): void;
}

export class HushScene extends Phaser.Scene {
  private ground: Image | null = null;
  private props = new Map<string, { p: Prop; image: Image; light?: Image; sign?: string | undefined }>();
  private fixed: Phaser.GameObjects.GameObject[] = [];
  private spikes: Image[] = [];
  private pool = new Map<string, Image>();
  private used = new Set<string>();
  /** Marks on the ground, and the shield around the hero. */
  private pen!: Phaser.GameObjects.Graphics;
  private top!: Phaser.GameObjects.Graphics;
  private night!: Phaser.GameObjects.Rectangle;
  private arrow!: Phaser.GameObjects.Text;
  private left = 0;
  private freeze = 0;
  private clock = 0;
  private slash = { t: 99, combo: 0 };
  private walked = 0;
  private element!: ElementSpec;
  private guide = { x: 0, y: 0 };
  private numbers: Phaser.GameObjects.Text[] = [];
  private actor: Image | null = null;

  constructor(private hooks: HushHooks) { super('hush'); }

  create() {
    this.pen = this.add.graphics().setDepth(-2.5);
    this.top = this.add.graphics();
    this.night = this.add.rectangle(0, 0, 10, 10, 0, 0).setOrigin(0).setDepth(9000);
    this.arrow = this.text('▼', 11, '#ffe08a').setDepth(9600);
    this.cameras.main.setZoom(ZOOM);
  }

  private text(content: string, size: number, color: string) {
    return this.add.text(0, 0, content, { fontFamily: FONT, fontStyle: 'bold', fontSize: `${size}px`, color, stroke: '#150d2c', strokeThickness: 3, resolution: 3 }).setOrigin(0.5, 1);
  }
  /** Draws a picture the first time it is needed. */
  private tex(key: string, make: () => Canvas) {
    if (!this.textures.exists(key)) this.textures.addCanvas(key, make());
    return key;
  }
  private frames(key: string, make: () => Record<string, Canvas> | Canvas[]) {
    if (!this.textures.exists(`${key}-ready`)) {
      for (const [name, c] of Object.entries(make())) if (!this.textures.exists(`${key}-${name}`)) this.textures.addCanvas(`${key}-${name}`, c);
      this.textures.addCanvas(`${key}-ready`, document.createElement('canvas'));
    }
    return key;
  }

  /** Builds the picture of a new area. */
  open(world: World, element: ElementSpec) {
    this.element = element;
    const { spec } = world.area;
    this.tweens.killAll();
    for (const o of this.fixed) o.destroy();
    for (const { image, light } of this.props.values()) { image.destroy(); light?.destroy(); }
    for (const i of this.pool.values()) i.destroy();
    for (const n of this.numbers) n.destroy();
    this.actor?.destroy();
    this.actor = null;
    this.fixed = []; this.spikes = []; this.numbers = [];
    this.props.clear(); this.pool.clear();
    const old = this.ground?.texture.key;
    this.ground?.destroy();
    if (old && old !== `ground-${spec.id}`) this.textures.remove(old);
    this.ground = this.add.image(0, 0, this.tex(`ground-${spec.id}`, () => art.groundArt(world.area))).setOrigin(0).setDepth(-10);
    const theme = art.THEMES[spec.theme]!;
    this.night.setSize(world.area.w * TILE, world.area.h * TILE).setFillStyle(theme.tint, theme.dark);
    world.area.grid.forEach((row, y) => row.forEach((t, x) => {
      const [cx, by] = [x * TILE + 8, y * TILE + 15];
      if (t === 'T') {
        const kind = spec.theme === 'cliffs' ? 2 : (x * 7 + y * 13) % 5 === 0 ? 1 : spec.theme === 'woods' && (x + y * 3) % 4 === 0 ? 2 : 0;
        const wobble = ((x * 37 + y * 17) % 7) - 3;
        this.fixed.push(this.add.image(cx + wobble, by + 1, this.tex(`tree-${spec.theme}-${kind}`, () => art.treeArt(spec.theme, kind))).setOrigin(0.5, 1).setDepth(by));
      } else if (t === 'O') this.fixed.push(this.add.image(cx, by + 1, this.tex(`pillar-${spec.theme}`, () => art.pillarArt(spec.theme))).setOrigin(0.5, 1).setDepth(by));
      else if (t === '^') { const s = this.add.image(x * TILE, y * TILE, this.tex('spike-0', () => art.spikeArt(false))).setOrigin(0).setDepth(-4); this.tex('spike-1', () => art.spikeArt(true)); this.spikes.push(s); this.fixed.push(s); }
    }));
    this.frames(`hero-${element.id}`, () => heroFrames(element.id));
    this.cameras.main.setBounds(0, 0, world.area.w * TILE, world.area.h * TILE).centerOn(world.hero.x, world.hero.y);
    this.guide = { x: world.hero.x, y: world.hero.y - 24 };
    this.refresh(world);
    this.left = 0;
    this.cameras.main.fadeIn(300, 10, 6, 30);
  }

  /** Shows what changed: open chests, free people, open doors. */
  refresh(world: World) {
    const { spec } = world.area;
    for (const p of spec.props) {
      const s = this.hooks.prop(p);
      const look = s.visible ? this.look(p, s.on, spec.theme) : null;
      let had = this.props.get(p.id);
      if (!look) { if (had) { had.image.destroy(); had.light?.destroy(); this.props.delete(p.id); } continue; }
      const c = centre(p);
      const wide = p.type === 'door' || (p.type === 'exit' && !p.look);
      const x = wide ? (p.x + (p.w ?? 1) / 2) * TILE : c.x + (p.type === 'house' ? -8 : 0);
      const y = p.y * TILE + 16;
      if (!had) {
        had = { p, image: this.add.image(x, y, look).setOrigin(0.5, 1).setDepth(p.type === 'exit' && p.look === 'stairs' ? -3 : p.type === 'exit' ? y - 4 : y) };
        this.props.set(p.id, had);
      }
      had.image.setTexture(look);
      had.sign = s.sign;
      const light = p.type === 'camp' && s.on ? [255, 150, 60, 52] : p.type === 'lamp' ? [255, 180, 90, 34] : p.type === 'crystal' && s.on ? [120, 240, 255, 40] : p.type === 'shrine' && s.on ? [200, 160, 255, 34] : null;
      if (light && !had.light) {
        const [r, g, b, size] = light as [number, number, number, number];
        had.light = this.add.image(x, y - 12, this.tex(`glow-${r}-${size}`, () => glow(size, [r, g, b]))).setBlendMode(Phaser.BlendModes.ADD).setDepth(9100);
      }
    }
  }

  private look(p: Prop, on: boolean, theme: string): string | null {
    switch (p.type) {
      case 'camp': [0, 1, 2, 3].forEach((f) => this.tex(`camp-1${f}`, () => art.campArt(true, f))); return on ? 'camp-10' : this.tex('camp-00', () => art.campArt(false, 0));
      case 'chest': return this.tex(`chest-${on}`, () => art.chestArt(on));
      case 'house': return this.tex('hush-house', house);
      case 'lamp': return this.tex('hush-lamp', () => lantern(true));
      case 'npc': case 'captive': return this.tex(`folk-${p.look}-${on}`, () => villager(VILLAGERS[Number(p.look ?? 0)]!, { silenced: !on }));
      case 'shop': return this.tex('cart', art.cartArt);
      case 'shrine': return this.tex(`shrine-${on}-${this.element.id}`, () => art.shrineArt(on, this.element.color));
      case 'stone': return this.tex(`stone-${on}`, () => art.stoneArt(on));
      case 'crystal': return this.tex(`crystal-${on}`, () => art.crystalArt(on));
      case 'sign': return this.tex('sign', art.signArt);
      case 'statue': return this.tex(`statue-${p.look}`, () => art.statueArt(p.look ?? ''));
      case 'find': return on ? null : this.tex(`find-${p.look}`, () => art.findArt(p.look!));
      case 'key': return on ? null : this.tex('key', art.keyArt);
      case 'door': return on ? null : this.tex(`door-${p.w ?? 1}-${p.lock}-${theme}`, () => art.doorArt(p.w ?? 1, p.lock, theme));
      case 'exit': return p.look ? this.tex(`way-${p.look}`, () => art.entranceArt(p.look!)) : on ? null : this.tex('way-closed', () => art.boomArt('roots', 22, 2));
      default: return null;
    }
  }

  /** A sprite that lives as long as it is asked for every frame. */
  private sprite(key: string, texture: string, x: number, y: number, depth: number) {
    let i = this.pool.get(key);
    if (!i) { i = this.add.image(0, 0, texture); this.pool.set(key, i); }
    this.used.add(key);
    return i.setTexture(texture).setPosition(Math.round(x * 3) / 3, Math.round(y * 3) / 3).setDepth(depth).setVisible(true).setAlpha(1).setRotation(0).setFlip(false, false).setScale(1).clearTint().setTintMode(Phaser.TintModes.MULTIPLY).setBlendMode(Phaser.BlendModes.NORMAL);
  }

  override update(_time: number, delta: number) {
    const w = this.hooks.world();
    if (!w || !this.ground) return;
    this.clock += delta / 1000;
    if (this.freeze > 0) this.freeze -= delta;
    else this.left = Math.min(this.left + delta, TICK_MS * 4);
    while (this.left >= TICK_MS) {
      this.left -= TICK_MS;
      const events = this.hooks.tick();
      if (!events) { this.left = 0; this.slash.t++; break; }
      this.slash.t++;
      for (const e of events) this.play(e, w);
      // The area may have changed while the tick ran.
      if (this.hooks.world() !== w) return;
    }
    this.draw(w);
    this.hooks.rendered();
  }

  private play(e: GameEvent, w: World) {
    const cam = this.cameras.main;
    if (e.type === 'swing') this.slash = { t: 0, combo: e.combo };
    else if (e.type === 'hit') {
      this.number(e.x, e.y - 22, `${e.amount}${e.crit ? '!' : ''}`, e.crit ? '#ffe08a' : e.good > 1 ? '#ffb14d' : e.good < 1 ? '#a9a3c8' : '#ffffff', e.crit || e.heavy ? 13 : 10);
      this.sparks(e.x, e.y - 10, this.element.light, e.heavy ? 8 : 4);
      if (e.heavy) { this.freeze = 45; cam.shake(90, 0.0025); }
    } else if (e.type === 'hurt') {
      if (e.amount) this.number(e.x, e.y - 22, `-${e.amount}`, e.blocked ? '#b8c4e8' : '#ff8a7a', 12);
      if (!e.blocked) { cam.shake(130, 0.004); this.freeze = 40; }
    } else if (e.type === 'perfect') { this.number(e.x, e.y - 30, 'PERFECT!', '#8ff0ff', 12); this.freeze = 80; }
    else if (e.type === 'dodged') this.number(e.x, e.y - 28, 'Dodge!', '#c9ffd8', 10);
    else if (e.type === 'heal') this.number(e.x, e.y - 26, `+${e.amount}`, '#8ff09a', 11);
    else if (e.type === 'warn' && e.say) { const f = w.foes.find((x) => x.id === e.foe); if (f) this.number(f.x, f.y - 60, e.say, '#ff6a5a', 18, 900); }
    else if (e.type === 'break') this.number(e.foe.x, e.foe.y - 40, 'STUNNED! Attack!', '#ffe08a', 13, 1100);
    else if (e.type === 'phase') { cam.shake(400, 0.006); cam.flash(200, 120, 60, 160); }
    else if (e.type === 'kill') { this.sparks(e.foe.x, e.foe.y - 10, '#c9b8ff', e.foe.spec.boss ? 40 : 14); this.boom(e.foe.x, e.foe.y - 8, e.foe.spec.boss ? 40 : 14, 'smoke'); if (e.foe.spec.boss) cam.shake(700, 0.008); }
    else if (e.type === 'boom') { this.boom(e.x, e.y, e.r, e.art); if (e.art === 'quake' || e.art === 'meteor') cam.shake(120, 0.003); }
  }

  number(x: number, y: number, content: string, color: string, size = 10, ms = 600) {
    const t = this.text(content, size, color).setPosition(x + (Math.random() - 0.5) * 8, y).setDepth(9700);
    this.numbers.push(t);
    this.tweens.add({ targets: t, y: y - 16, alpha: { from: 1, to: 0 }, ease: 'Quad.in', duration: ms, onComplete: () => { t.destroy(); this.numbers = this.numbers.filter((n) => n !== t); } });
  }
  sparks(x: number, y: number, color: string, count: number) {
    const tint = parseInt(color.slice(1), 16);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 10 + Math.random() * 18;
      const dot = this.add.rectangle(x, y, 2, 2, tint).setDepth(9300);
      this.tweens.add({ targets: dot, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, duration: 260 + Math.random() * 260, onComplete: () => dot.destroy() });
    }
  }
  private boom(x: number, y: number, r: number, kind: string) {
    const R = Math.round(r / 2) * 2;
    [0, 1, 2, 3].forEach((f) => this.tex(`boom-${kind}-${R}-${f}`, () => art.boomArt(kind, R, f)));
    const flat = kind === 'quake' || kind === 'dust';
    const i = this.add.image(x, y - (flat ? 0 : 4), `boom-${kind}-${R}-0`).setDepth(flat ? -2 : y + 8);
    this.tweens.addCounter({ from: 0, to: 3.99, duration: 300, onUpdate: (t) => i.setTexture(`boom-${kind}-${R}-${Math.floor(t.getValue() ?? 0)}`), onComplete: () => i.destroy() });
  }

  private person(w: World, key: string, set: string, x: number, y: number, fx: number, fy: number, moving: boolean) {
    const side = Math.abs(fx) >= Math.abs(fy) * 0.9;
    const facing = side ? 'side' : fy < 0 ? 'up' : 'down';
    const step = moving ? 1 + (Math.floor(w.tick / 8) % 2) : 0;
    return this.sprite(key, `${set}-${facing}${step}`, x, y + 5, y + 5).setOrigin(0.5, 1).setFlipX(side && fx < 0);
  }

  private draw(w: World) {
    const h = w.hero;
    this.used.clear();
    this.pen.clear();
    this.top.clear().setDepth(h.y + 6);
    const flicker = Math.floor(this.clock * 9);

    for (const { p, image, light, sign } of this.props.values()) {
      if (sign) this.sprite(`quest-${p.id}`, this.tex(`sign-${sign}`, () => art.signMark(sign)), image.x, image.y - image.height - 7 + Math.sin(this.clock * 4) * 1.5, 9400);
      if (p.type === 'camp' && image.texture.key.startsWith('camp-1')) image.setTexture(`camp-1${flicker % 4}`);
      light?.setAlpha(0.85 + Math.sin(this.clock * 4 + p.x) * 0.13);
      if (p.type === 'key' || (p.type === 'find' && p.look !== 'box')) image.y = p.y * TILE + 12 + Math.sin(this.clock * 3) * 2;
    }
    const up = spikesUp(w.tick) ? 'spike-1' : 'spike-0';
    for (const s of this.spikes) if (s.texture.key !== up) s.setTexture(up);

    this.drawGround(w);
    for (const wall of w.walls) this.sprite(`wall-${wall.key}`, this.tex('stonewall', art.wallArt), wall.x * TILE + 8, wall.y * TILE + 17, wall.y * TILE + 15).setOrigin(0.5, 1).setAlpha(wall.left < 40 ? 0.5 : 1);
    for (const d of w.drops) this.drawDrop(d.id, d.x, d.y - Math.abs(Math.sin(Math.min(1, d.age / 18) * Math.PI)) * 16 + (d.age > 18 ? Math.sin(this.clock * 4) * 1.5 : 0), d.loot);
    for (const f of w.foes) this.drawFoe(w, f);
    if (w.ally) { this.frames('kai', () => kaiFrames(false)); this.shadow('kai', w.ally.x, w.ally.y, 6); this.person(w, 'ally', 'kai', w.ally.x, w.ally.y, w.ally.fx, 0, w.ally.moving); if (w.ally.t > 48) this.drawSlash('ally-slash', w.ally.x, w.ally.y, w.ally.fx, 0, 0, false, ['#ffffff', '#7fe0c8']); }
    this.drawHero(w);
    if (this.hooks.companion() === 'echo') {
      // It stays behind the hero, out of the fight.
      this.guide.x += (h.x - (h.fx || 1) * 20 - this.guide.x) * 0.05;
      this.guide.y += (h.y - 22 + (h.fy < 0 ? 14 : 0) - this.guide.y) * 0.05;
      this.frames('echo', () => spirit(['#ffffff', '#a8f0ff', '#62b4dc']));
      this.sprite('echo', `echo-${flicker % 4}`, this.guide.x, this.guide.y + Math.sin(this.clock * 3) * 3, 9200).setAlpha(0.9);
      this.sprite('echo-glow', this.tex('glow-echo', () => glow(20, [140, 220, 255])), this.guide.x, this.guide.y, 9150).setBlendMode(Phaser.BlendModes.ADD);
    }
    for (const s of w.shots) {
      const kind = s.art;
      const r = Math.round(s.r);
      const f = Math.floor(s.age / 6) % 4;
      const key = this.tex(`shot-${kind}-${r}-${f}`, () => art.shotArt(kind, r, f));
      const i = this.sprite(`shot-${s.id}`, key, s.x, s.y - 7, s.y + 10).setRotation(kind === 'rock' ? 0 : Math.atan2(s.vy, s.vx));
      if (s.side === 'foe') this.pen.fillStyle(0xff5a4a, 0.22).fillCircle(s.x, s.y, s.r + 1);
      if (kind === 'dragon' && Math.abs(s.vx) > 0 && s.vx < 0) i.setFlipY(true);
    }

    for (const [key, i] of this.pool) if (!this.used.has(key)) { i.destroy(); this.pool.delete(key); }

    const goal = this.hooks.goal();
    this.arrow.setVisible(Boolean(goal));
    const cam = this.cameras.main;
    if (goal) {
      const [hw, hh] = [160 - 16, 90 - 22];
      const [cx, cy] = [cam.midPoint.x, cam.midPoint.y];
      const [dx, dy] = [goal.x - cx, goal.y - 30 - cy];
      const inside = Math.abs(dx) < hw && Math.abs(dy) < hh;
      const k = inside ? 1 : Math.min(hw / Math.abs(dx || 1), hh / Math.abs(dy || 1));
      this.arrow.setOrigin(0.5).setPosition(cx + dx * k, cy + dy * k + (inside ? Math.sin(this.clock * 6) * 2 : 0)).setRotation(inside ? 0 : Math.atan2(dy, dx) - Math.PI / 2);
    }
    // The camera looks a little ahead.
    let [tx, ty] = [h.x + h.fx * 10, h.y - 8 + h.fy * 6];
    // In a boss fight it keeps both in the picture.
    const boss = w.foes.find((f) => f.spec.boss && f.state !== 'sleep');
    if (boss) { tx = h.x + Phaser.Math.Clamp((boss.x - h.x) * 0.45, -80, 80); ty = h.y - 8 + Phaser.Math.Clamp((boss.y - 24 - h.y) * 0.45, -42, 26); }
    cam.centerOn(Phaser.Math.Linear(cam.midPoint.x, tx, 0.12), Phaser.Math.Linear(cam.midPoint.y, ty, 0.12));
  }

  /** Warnings, sound rings and lingering skills, under everyone's feet. */
  private drawGround(w: World) {
    for (const z of w.zones) {
      const r = Math.round(z.r);
      const age = z.age - z.delay;
      if (age < 0) {
        this.sprite(`warn-${z.id}`, this.tex(`warn-${r}-${z.side}`, () => art.warnArt(r, z.side === 'hero')), z.x, z.y, -3);
        if (z.side === 'foe') this.sprite(`fill-${z.id}`, this.tex(`fill-${r}`, () => art.warnFill(r)), z.x, z.y, -2.9).setScale(Math.max(0.05, z.age / z.delay));
        // Things that fall from the sky can be seen coming.
        if (['meteor', 'bell'].includes(z.art) && age > -26) this.sprite(`fall-${z.id}`, z.art === 'bell' ? this.tex('statue-small-bell', () => art.iconArt('bell', '#cf9440')) : this.tex(`shot-meteor-9-0`, () => art.shotArt('meteor', 9, 0)), z.x - (z.art === 'bell' ? 0 : age * 1.2), z.y + age * 5, 9250).setRotation(z.art === 'bell' ? 0 : 1.8);
      } else if (z.hits > 1) {
        const f = Math.floor(z.age / 6) % 4;
        const R = Math.round(r / 2) * 2;
        const kind = z.art;
        const small = kind === 'ember';
        this.sprite(`zone-${z.id}`, this.tex(`boom-${kind}-${R}-${small ? f % 2 : f}`, () => art.boomArt(kind, R, small ? f % 2 : f)), z.x, z.y - 3, kind === 'tornado' ? z.y + 6 : -1).setAlpha(small ? 0.75 : 0.8);
        if (z.side === 'foe') this.sprite(`warn-${z.id}`, this.tex(`warn-${r}-foe`, () => art.warnArt(r, false)), z.x, z.y, -3);
      }
    }
    for (const r of w.rings) {
      this.pen.lineStyle(7, 0xd08cff, 0.35).strokeCircle(r.x, r.y, r.r).lineStyle(2.5, 0xffffff, 0.9).strokeCircle(r.x, r.y, r.r);
      this.pen.lineStyle(1.5, 0xff5a4a, 0.8).strokeCircle(r.x, r.y, r.r + 5);
    }
    for (const f of w.foes) {
      // A line on the ground shows where a dash will go.
      const dash = f.state === 'wind' ? f.move?.parts.find((p) => p.do === 'dash') : undefined;
      if (dash?.do === 'dash') this.pen.lineStyle(f.spec.radius * 1.6, 0xffd166, 0.22).lineBetween(f.x, f.y, f.x + f.fx * dash.speed * dash.ticks, f.y + f.fy * dash.speed * dash.ticks);
    }
  }

  private shadow(key: string, x: number, y: number, r: number) {
    this.sprite(`shadow-${key}`, this.tex(`shadow-${r}`, () => art.warnFill(r)), x, y + 3, -1).setTint(0x0a0618).setTintMode(Phaser.TintModes.FILL).setAlpha(0.35).setScale(1, 0.5);
  }

  private drawFoe(w: World, f: Foe) {
    const { kind, spec } = f;
    const human = kind === 'kai';
    const lift = spec.fly ? 6 : 0;
    this.shadow(`${f.id}`, f.x, f.y, spec.radius + 1);
    let i: Image;
    if (human) {
      this.frames('masked', () => kaiFrames(true));
      i = this.person(w, `foe-${f.id}`, 'masked', f.x, f.y, f.fx, f.fy, f.walked || f.state === 'dash');
      if (f.state === 'rest' && f.last === 'Fast cut' && f.t > (f.move?.rest ?? 0) - 9) this.drawSlash(`slash-${f.id}`, f.x, f.y, f.fx, f.fy, 1, false, ['#ffffff', '#b48cff']);
    } else {
      this.frames(`foe-${kind}`, () => foeFrames(kind));
      const speed = f.walked || spec.fly ? 7 : 14;
      i = this.sprite(`foe-${f.id}`, `foe-${kind}-${Math.floor(w.tick / speed + f.id) % 4}`, f.x, f.y + 5 - lift, f.y + 5).setOrigin(0.5, 1).setFlipX(f.fx < 0 && !spec.boss);
    }
    if (f.state === 'wind' && f.move) {
      const k = 1 - f.t / f.move.wind;
      i.setScale(1 + k * 0.06, 1 - k * 0.08);
      const red = !f.move.parts.every((p) => ['strike', 'shot', 'dash', 'summon', 'blink'].includes(p.do));
      if (Math.floor(w.tick / 4) % 2) i.setTint(red ? 0xff8a7a : 0xffe08a);
      this.sprite(`mark-${f.id}`, this.tex(`mark-${red}`, () => art.signMark(red ? '#ff5a4a' : '#ffd166')), f.x, f.y - i.height - lift - 4, 9400);
      const cut = f.move.parts.find((p) => p.do === 'strike');
      if (cut?.do === 'strike') this.pen.fillStyle(0xffd166, 0.16 + k * 0.14).slice(f.x, f.y, cut.reach + 6, Math.atan2(f.fy, f.fx) - 1.2, Math.atan2(f.fy, f.fx) + 1.2).fillPath();
    } else if (f.flash > 0) i.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    if (f.frozen && f.stun > 0) i.setTint(0x8fdcff);
    else if (f.stun > 0) this.sprite(`stun-${f.id}`, this.tex('stars', art.starsArt), f.x, f.y - i.height - lift - 2 + Math.sin(this.clock * 8), 9400).setFlipX(Math.floor(w.tick / 10) % 2 === 0);
    else if (f.chill > 0 && f.flash <= 0) i.setTint(0xb8dcff);
    if (f.burn > 0 && w.tick % 9 === 0) this.sparks(f.x, f.y - 8, '#ff9a3d', 1);
    if (spec.elements && f.element && f.state !== 'sleep') {
      const color = { fire: [255, 110, 50], water: [70, 160, 255], earth: [220, 170, 80], wind: [100, 230, 180] }[f.element] as [number, number, number];
      this.sprite(`aura-${f.id}`, this.tex(`aura-${f.element}`, () => glow(56, color)), f.x, f.y - 34, f.y + 4).setBlendMode(Phaser.BlendModes.ADD);
    }
    if (!spec.boss && f.hp < f.maxHp) {
      const wide = spec.elite ? 34 : 18;
      const y = f.y - i.height - lift + 2;
      this.sprite(`hpb-${f.id}`, this.tex('white', () => art.dotArt()), f.x - wide / 2, y, 9350).setOrigin(0, 0.5).setTint(0x150d2c).setScale(wide, 4);
      this.sprite(`hp-${f.id}`, 'white', f.x - wide / 2 + 1, y, 9351).setOrigin(0, 0.5).setTint(0xff7a5c).setScale(Math.max(0, (wide - 2) * (f.hp / f.maxHp)), 2);
    }
  }

  private drawSlash(key: string, x: number, y: number, fx: number, fy: number, f: number, big: boolean, colors: [string, string]) {
    this.sprite(key, this.tex(`slash-${big}-${colors[1]}-${f}`, () => art.slashArt(big, colors, f)), x, y - 7, y + 12).setRotation(Math.atan2(fy, fx));
  }

  private drawHero(w: World) {
    const h = w.hero;
    const set = `hero-${this.element.id}`;
    this.shadow('hero', h.x, h.y, h.giant ? 12 : 6);
    if (h.giant > 0) {
      this.frames('giant', () => foeFrames('golem'));
      this.sprite('hero', `giant-${Math.floor(w.tick / (h.moving ? 7 : 14)) % 4}`, h.x, h.y + 6, h.y + 5).setOrigin(0.5, 1).setFlipX(h.fx < 0).setTint(0xffe9b8);
    } else {
      const i = this.person(w, 'hero', set, h.x, h.y, h.fx, h.fy, h.moving || h.action === 'dash');
      if (h.action === 'dodge') i.setOrigin(0.5, 0.6).setPosition(h.x, h.y - 3).setRotation(((17 - h.t) / 17) * Math.PI * 2 * (h.fx < 0 ? -1 : 1));
      else if (h.action === 'dead') i.setOrigin(0.5, 0.7).setPosition(h.x, h.y).setRotation(Math.min(1, h.t / 20) * Math.PI / 2);
      else if (h.action === 'hurt') i.setTint(0xff9a8a);
      else if (h.safe > 0 && h.safe < 46 && h.action === 'free' && Math.floor(w.tick / 4) % 2) i.setAlpha(0.45);
      if (h.chill > 0) i.setTint(0xa8d8ff);
      if (h.action === 'dash' && w.tick % 2) this.sparks(h.x, h.y - 6, this.element.color, 3);
    }
    if (h.haste > 0 && w.tick % 5 === 0) this.sparks(h.x, h.y - 2, this.element.light, 1);
    const attacking = h.action === 'attack' && this.slash.t < 14;
    if (attacking) {
      const f = this.slash.t < 5 ? 0 : this.slash.t < 10 ? 1 : 2;
      const i = this.sprite('slash', this.tex(`slash-${h.giant > 0}-${this.element.id}-${f}`, () => art.slashArt(h.giant > 0, [this.element.light, this.element.color], f)), h.x, h.y - 7, h.y + 12).setRotation(Math.atan2(h.fy, h.fx));
      if (this.slash.combo === 1) i.setFlipY(true);
      if (this.slash.combo === 2) i.setScale(1.2);
    }
    if (!h.giant && h.action !== 'dead' && h.action !== 'dodge') {
      const look = this.weapon;
      const key = this.tex(`weapon-${look.icon}-${look.color}`, () => art.weaponArt(look.icon, look.color));
      const swing = attacking ? (this.slash.combo === 1 ? -1 : 1) * (this.slash.t / 14 - 0.5) * 2.4 : 0;
      const a = attacking ? Math.atan2(h.fy, h.fx) + swing : h.fx < -0.3 ? 2.6 : 0.5;
      const reach = attacking ? 13 : 7;
      this.sprite('weapon', key, h.x + Math.cos(a) * reach, h.y - 5 + Math.sin(a) * reach * 0.8, h.fy < -0.5 ? h.y + 4 : h.y + 7).setRotation(a + Math.PI / 4).setScale(0.62);
    }
    if (h.block) { this.top.lineStyle(2.5, h.blockT < 10 ? 0xffffff : parseInt(this.element.light.slice(1), 16), 0.95); const a = Math.atan2(h.fy, h.fx); this.top.beginPath().arc(h.x, h.y - 5, 14, a - 1.1, a + 1.1).strokePath(); }
    if (h.guard) this.top.fillStyle(parseInt(this.element.color.slice(1), 16), 0.2).fillCircle(h.x, h.y - 6, 17).lineStyle(1.5, parseInt(this.element.light.slice(1), 16), 0.8).strokeCircle(h.x, h.y - 6, 17 + Math.sin(this.clock * 9));
    if (h.silence > 0) this.sprite('silence', this.tex('mark-x', () => art.muteArt()), h.x, h.y - 27, 9400);
  }

  private weapon = { icon: 'sword', color: '#d8dcec' };
  setWeapon(data: ItemData, item: Item | null) {
    const base = item && data.bases.find((b) => b.id === item.base);
    this.weapon = base ? { icon: base.icon, color: base.color } : { icon: 'sword', color: '#d8dcec' };
  }

  private drawDrop(id: number, x: number, y: number, loot: World['drops'][number]['loot']) {
    const key = 'item' in loot ? (() => { const base = this.items!.bases.find((b) => b.id === loot.item.base)!; return this.tex(`icon-${base.id}`, () => art.iconArt(base.icon, base.color)); })() : 'potions' in loot ? this.tex('potion', art.potionArt) : this.tex('coin', art.coinArt);
    if ('item' in loot) this.sprite(`beam-${id}`, this.tex(`glow-drop-${loot.item.rarity}`, () => glow(16, ([[220, 220, 240], [90, 160, 255], [255, 190, 60]] as [number, number, number][])[loot.item.rarity]!)), x, y - 6, 9120).setBlendMode(Phaser.BlendModes.ADD);
    this.sprite(`drop-${id}`, key, x, y - 5, y + 3).setScale('item' in loot ? 0.6 : 1);
  }
  items: ItemData | null = null;

  /** Small scenes inside the story. */
  act(name: string, w: World) {
    const h = w.hero;
    if (name === 'kai-appears') {
      this.frames('masked', () => kaiFrames(true));
      this.actor = this.add.image(h.x, h.y - 52, 'masked-down0').setOrigin(0.5, 1).setDepth(9000).setAlpha(0);
      this.boom(h.x, h.y - 58, 22, 'smoke');
      this.tweens.add({ targets: this.actor, alpha: 1, duration: 500 });
    } else if (name === 'kai-leaves') {
      if (this.actor) { this.actor.setTexture('masked-up1'); this.tweens.add({ targets: this.actor, y: this.actor.y - 60, alpha: 0, duration: 1200 }); }
    } else if (name === 'echo-turns') {
      this.cameras.main.shake(500, 0.004).flash(300, 160, 60, 220);
      this.boom(this.guide.x, this.guide.y, 30, 'word');
    } else if (name === 'echo-steals') {
      this.sparks(h.x, h.y - 10, '#d08cff', 40);
      this.boom(h.x, h.y - 8, 30, 'word');
      this.cameras.main.shake(400, 0.006);
    }
  }
}
