import * as Phaser from 'phaser';
import * as art from './pixelArt';

export const ZOOM = 3;

export interface Place { id: string; label: string; x: number; y: number }
/** Where the player stands to use each place, in 320x180 map pixels. */
export const PLACES: Place[] = [
  { id: 'mia', label: 'Talk', x: 88, y: 112 },
  { id: 'board', label: 'Read', x: 121, y: 92 },
  { id: 'well', label: 'Look in the well', x: 62, y: 152 },
  { id: 'bridge', label: 'Look under the bridge', x: 244, y: 112 },
  { id: 'tree', label: 'Look behind the tree', x: 292, y: 100 },
  { id: 'barrels', label: 'Look in the barrels', x: 290, y: 158 },
  { id: 'robot', label: 'Talk', x: 190, y: 66 },
  { id: 'gate', label: 'Look', x: 160, y: 54 },
];
const REACH = 21;

type Box = [x: number, y: number, w: number, h: number];
const WALLS: Box[] = [
  [0, 0, 320, 52], [16, 74, 62, 27], [82, 103, 12, 5], [108, 82, 28, 5], [51, 138, 24, 12], [276, 146, 31, 11],
  [286, 86, 14, 8], [181, 54, 18, 7], [224, 44, 38, 57], [224, 118, 38, 62], [0, 172, 320, 8],
];
const LANTERNS: [number, number][] = [[134, 74], [207, 98], [106, 134], [208, 134], [160, 146], [38, 124], [274, 130], [216, 78]];

export interface VillageHooks {
  ready(): void;
  /** False while a dialogue or menu is open. */
  canMove(): boolean;
  move(): { x: number; y: number };
  near(place: Place | null): void;
}

export class VillageScene extends Phaser.Scene {
  player = { x: 160, y: 116 };
  private hero!: Phaser.GameObjects.Image;
  private facing: art.Facing = 'down';
  private walked = 0;
  private night!: Phaser.GameObjects.Rectangle;
  private gate!: Phaser.GameObjects.Image;
  private robot!: Phaser.GameObjects.Image;
  private cat!: Phaser.GameObjects.Image;
  private drum!: Phaser.GameObjects.Image;
  private mia!: Phaser.GameObjects.Image;
  private lanterns: { post: Phaser.GameObjects.Image; light: Phaser.GameObjects.Image }[] = [];
  private clouds: Phaser.GameObjects.Image[] = [];
  private rain: Phaser.GameObjects.Rectangle[] = [];
  private ripples: Phaser.GameObjects.Rectangle[] = [];
  private festival = false;
  private raining = false;
  private nextFirework = 0;
  private marker!: Phaser.GameObjects.Text;
  private target: string | null = null;
  private nearId: string | null = null;

  constructor(private hooks: VillageHooks) {
    super('village');
  }

  create() {
    const add = (key: string, canvas: art.Canvas) => { if (!this.textures.exists(key)) this.textures.addCanvas(key, canvas); };
    add('ground', art.ground());
    add('bridge', art.bridge());
    add('house', art.house());
    add('big-tree', art.bigTree());
    add('small-tree', art.smallTree());
    add('bush', art.bush());
    add('cloud', art.cloud());
    add('well', art.well());
    add('barrels', art.barrels());
    add('board', art.board());
    add('fence', art.fence());
    [0, 1, 2, 3, 4].forEach((i) => add(`gate${i}`, art.gate(i / 4)));
    add('lantern-off', art.lantern(false));
    add('lantern-on', art.lantern(true));
    add('glow', art.glow(34, [255, 170, 70]));
    add('glow-blue', art.glow(24, [120, 230, 255]));
    add('cat', art.cat());
    add('drum', art.drum());
    add('mia', art.mia());
    add('robot-off', art.robot(false));
    add('robot-on', art.robot(true));
    for (const [name, frame] of Object.entries(art.blazeFrames())) add(`hero-${name}`, frame);

    this.cameras.main.setZoom(ZOOM).centerOn(art.VIEW_W / 2, art.VIEW_H / 2);
    this.add.image(0, 0, 'ground').setOrigin(0);
    for (let i = 0; i < 26; i++) {
      this.ripples.push(this.add.rectangle(art.RIVER.x + 6 + ((i * 11) % 20), 48 + ((i * 37) % 128), 4 + (i % 3) * 2, 1, 0x8fd0ee, 0.7).setOrigin(0));
    }
    this.add.image(art.BRIDGE.x, art.BRIDGE.y - 3, 'bridge').setOrigin(0);
    /** Things are sorted by their base, so the player can walk behind them. */
    const stand = (key: string, x: number, y: number) => this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(y);
    this.gate = stand('gate0', 160, 50);
    stand('house', 47, 102);
    stand('big-tree', 293, 96);
    stand('well', 63, 150);
    stand('barrels', 292, 158);
    stand('board', 122, 88);
    this.robot = stand('robot-off', 190, 62);
    this.mia = stand('mia', 88, 109);
    this.cat = stand('cat', 274, 169).setVisible(false);
    this.drum = stand('drum', 104, 109).setVisible(false);
    for (const [x, y] of [[12, 76], [100, 74], [212, 70], [18, 168], [200, 172], [276, 72], [310, 74], [310, 128]] as const) stand('small-tree', x, y);
    for (const [x, y] of [[78, 72], [146, 172], [122, 170], [270, 172], [216, 160], [92, 164]] as const) stand('bush', x, y);
    for (let x = 10; x < 226; x += 20) stand('fence', x, 180);
    for (let x = 272; x < 330; x += 20) stand('fence', x, 180);
    this.lanterns = LANTERNS.map(([x, y]) => ({
      post: stand('lantern-off', x, y),
      light: this.add.image(x, y - 22, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(420).setVisible(false),
    }));
    this.hero = stand('hero-down0', this.player.x, this.player.y);
    this.night = this.add.rectangle(0, 0, art.VIEW_W, art.VIEW_H, 0x1a1450, 0.34).setOrigin(0).setDepth(400);
    for (let i = 0; i < 9; i++) {
      this.clouds.push(this.add.image(i * 40, 6 + (i % 3) * 7, 'cloud').setFlipX(i % 2 === 1).setDepth(430).setVisible(false));
    }
    for (let i = 0; i < 90; i++) {
      this.rain.push(this.add.rectangle((i * 41) % art.VIEW_W, (i * 67) % art.VIEW_H, 1, 6, 0xa9d8ff, 0.6).setDepth(440).setVisible(false));
    }
    this.marker = this.add.text(0, 0, '▼', { fontFamily: "'Be Vietnam Pro', sans-serif", fontSize: '10px', color: '#ffe08a', stroke: '#1a1030', strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(450).setVisible(false);
    this.hooks.ready();
  }

  /** Puts the world back to the start of the mission, then replays saved changes. */
  reset(effects: string[] = []) {
    this.tweens.killAll();
    this.player = { x: 160, y: 116 };
    this.facing = 'down';
    this.festival = false;
    this.raining = false;
    this.gate.setTexture('gate0');
    this.robot.setTexture('robot-off').setY(62);
    this.mia.setY(109);
    this.cat.setPosition(274, 169).setVisible(false);
    this.drum.setVisible(false);
    this.night.setFillStyle(0x1a1450, 0.34);
    this.lanterns.forEach((l) => { l.post.setTexture('lantern-off'); l.light.setVisible(false); });
    this.clouds.forEach((c) => c.setVisible(false));
    this.rain.forEach((r) => r.setVisible(false));
    for (const child of [...this.children.list]) if (child.getData('fx')) child.destroy();
    for (const e of effects) this.effect(e, true);
  }

  setTarget(place: string | null) {
    this.target = place;
  }

  /** What the player sees change in the world after using English. */
  effect(name: string, instant = false) {
    if (name === 'wake') {
      this.robot.setTexture('robot-on');
      if (!instant) this.burst(190, 50, 0x7ff5ff);
    } else if (name === 'crystal' || name === 'key' || name === 'drum') {
      if (!instant) this.burst(this.player.x, this.player.y - 16, name === 'crystal' ? 0xd58cff : 0xffd166);
    } else if (name === 'cat') {
      this.cat.setVisible(true);
    } else if (name === 'drum-back') {
      this.drum.setVisible(true);
      this.cat.setPosition(120, 116);
    } else if (name === 'lanterns') {
      this.lanterns.forEach((l, i) => this.time.delayedCall(instant ? 0 : i * 130, () => {
        l.post.setTexture('lantern-on');
        l.light.setVisible(true);
      }));
      this.night.setFillStyle(0x1a1450, 0.2);
    } else if (name === 'gate') {
      if (instant) this.gate.setTexture('gate4');
      else [1, 2, 3, 4].forEach((i) => this.time.delayedCall(i * 160, () => this.gate.setTexture(`gate${i}`)));
      if (!instant) this.cameras.main.shake(500, 0.002);
    } else if (name === 'clouds') {
      this.clouds.forEach((c, i) => {
        c.setVisible(true);
        if (!instant) { const x = c.x; c.x = x - 380; this.tweens.add({ targets: c, x, duration: 2200 + (i % 5) * 250, ease: 'Sine.out' }); }
      });
      this.night.setFillStyle(0x100c34, 0.36);
    } else if (name === 'rain') {
      this.raining = true;
      this.rain.forEach((r) => r.setVisible(true));
    } else if (name === 'festival') {
      this.raining = false;
      this.rain.forEach((r) => r.setVisible(false));
      this.clouds.forEach((c) => c.setVisible(false));
      this.night.setFillStyle(0x1a1450, 0.16);
      this.festival = true;
    }
  }

  private burst(x: number, y: number, color: number, size = 18, depth = 460) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const dot = this.add.rectangle(x, y, 2, 2, color).setDepth(depth).setData('fx', true);
      this.tweens.add({ targets: dot, x: x + Math.cos(a) * size, y: y + Math.sin(a) * size, alpha: 0, duration: 700, ease: 'Quad.out', onComplete: () => dot.destroy() });
    }
  }

  private blocked(x: number, y: number) {
    return x < 6 || x > 314 || WALLS.some(([bx, by, w, h]) => x + 5 > bx && x - 5 < bx + w && y > by && y - 4 < by + h);
  }

  override update(time: number, delta: number) {
    const dt = Math.min(delta, 50) / 1000;
    const can = this.hooks.canMove();
    const dir = can ? this.hooks.move() : { x: 0, y: 0 };
    const length = Math.hypot(dir.x, dir.y);
    if (length > 0) {
      const step = (78 * dt) / length;
      const [nx, ny] = [this.player.x + dir.x * step, this.player.y + dir.y * step];
      if (!this.blocked(nx, this.player.y)) this.player.x = nx;
      if (!this.blocked(this.player.x, ny)) this.player.y = ny;
      this.facing = dir.x !== 0 ? 'side' : dir.y < 0 ? 'up' : 'down';
      if (dir.x !== 0) this.hero.setFlipX(dir.x < 0);
      this.walked += dt;
    } else this.walked = 0;
    const frame = length > 0 ? 1 + (Math.floor(this.walked * 7) % 2) : 0;
    this.hero.setTexture(`hero-${this.facing}${frame}`).setPosition(Math.round(this.player.x), Math.round(this.player.y)).setDepth(this.player.y);
    if (this.facing !== 'side') this.hero.setFlipX(false);

    // Small idle movement keeps the village alive.
    this.mia.setY(109 + (Math.floor(time / 600) % 2));
    this.ripples.forEach((r, i) => {
      r.y += dt * (9 + (i % 4) * 3);
      if (r.y > art.VIEW_H) r.y = 46;
    });
    this.lanterns.forEach((l, i) => l.light.setAlpha(0.85 + Math.sin(time / 260 + i * 2) * 0.12));
    if (this.raining) this.rain.forEach((r) => { r.y = (r.y + dt * 260) % art.VIEW_H; r.x = (r.x - dt * 40 + art.VIEW_W) % art.VIEW_W; });
    if (this.festival && time > this.nextFirework) {
      this.nextFirework = time + 520;
      const colors = [0xffd166, 0xff6b8a, 0x7ff5ff, 0xb8ff9f, 0xd58cff];
      this.burst(20 + Math.random() * 280, 8 + Math.random() * 26, colors[Math.floor(Math.random() * 5)]!, 22);
    }

    const goal = PLACES.find((p) => p.id === this.target);
    this.marker.setVisible(Boolean(goal) && can);
    if (goal) this.marker.setPosition(goal.x, goal.y - 26 + Math.sin(time / 180) * 2);

    let near: Place | null = null;
    if (can) {
      let best = REACH;
      for (const p of PLACES) {
        const d = Math.hypot(p.x - this.player.x, p.y - this.player.y);
        if (d < best) { best = d; near = p; }
      }
    }
    if ((near?.id ?? null) !== this.nearId) {
      this.nearId = near?.id ?? null;
      this.hooks.near(near);
    }
  }
}
