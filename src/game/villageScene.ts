import * as Phaser from 'phaser';
import * as art from './pixelArt';

const ZOOM = 3;
const LANTERNS: [number, number][] = [[134, 74], [207, 98], [106, 134], [208, 134], [160, 146], [38, 124], [274, 130], [216, 78]];

/** The village behind the main menu. Nobody walks here: the adventure has its own world. */
export class VillageScene extends Phaser.Scene {
  private mia!: Phaser.GameObjects.Image;
  private lamps: Phaser.GameObjects.Image[] = [];
  private ripples: Phaser.GameObjects.Rectangle[] = [];

  constructor(private ready: () => void) {
    super('village');
  }

  create() {
    const pictures: Record<string, art.Canvas> = {
      ground: art.ground(), bridge: art.bridge(), house: art.house(), 'big-tree': art.bigTree(), 'small-tree': art.smallTree(), bush: art.bush(), well: art.well(), barrels: art.barrels(),
      board: art.board(), fence: art.fence(), gate: art.gate(1), lantern: art.lantern(true), glow: art.glow(34, [255, 170, 70]), mia: art.mia(), robot: art.robot(true), hero: art.blazeFrames().down0!,
    };
    for (const [name, picture] of Object.entries(pictures)) if (!this.textures.exists(`menu-${name}`)) this.textures.addCanvas(`menu-${name}`, picture);

    this.cameras.main.setZoom(ZOOM).centerOn(art.VIEW_W / 2, art.VIEW_H / 2);
    this.add.image(0, 0, 'menu-ground').setOrigin(0);
    for (let i = 0; i < 26; i++) {
      this.ripples.push(this.add.rectangle(art.RIVER.x + 6 + ((i * 11) % 20), 48 + ((i * 37) % 128), 4 + (i % 3) * 2, 1, 0x8fd0ee, 0.7).setOrigin(0));
    }
    this.add.image(art.BRIDGE.x, art.BRIDGE.y - 3, 'menu-bridge').setOrigin(0);
    /** Things are sorted by their base. */
    const stand = (name: string, x: number, y: number) => this.add.image(x, y, `menu-${name}`).setOrigin(0.5, 1).setDepth(y);
    stand('gate', 160, 50);
    stand('house', 47, 102);
    stand('big-tree', 293, 96);
    stand('well', 63, 150);
    stand('barrels', 292, 158);
    stand('board', 122, 88);
    stand('robot', 190, 62);
    stand('hero', 160, 116);
    this.mia = stand('mia', 88, 109);
    for (const [x, y] of [[12, 76], [100, 74], [212, 70], [18, 168], [200, 172], [276, 72], [310, 74], [310, 128]] as const) stand('small-tree', x, y);
    for (const [x, y] of [[78, 72], [146, 172], [122, 170], [270, 172], [216, 160], [92, 164]] as const) stand('bush', x, y);
    for (let x = 10; x < 226; x += 20) stand('fence', x, 180);
    for (let x = 272; x < 330; x += 20) stand('fence', x, 180);
    this.lamps = LANTERNS.map(([x, y]) => {
      stand('lantern', x, y);
      return this.add.image(x, y - 22, 'menu-glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(420);
    });
    this.add.rectangle(0, 0, art.VIEW_W, art.VIEW_H, 0x1a1450, 0.2).setOrigin(0).setDepth(400);
    this.ready();
  }

  override update(time: number, delta: number) {
    // Small idle movement keeps the village alive.
    this.mia.setY(109 + (Math.floor(time / 600) % 2));
    this.ripples.forEach((r, i) => {
      r.y += (Math.min(delta, 50) / 1000) * (9 + (i % 4) * 3);
      if (r.y > art.VIEW_H) r.y = 46;
    });
    this.lamps.forEach((light, i) => light.setAlpha(0.85 + Math.sin(time / 260 + i * 2) * 0.12));
  }
}
