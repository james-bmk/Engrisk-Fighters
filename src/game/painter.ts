import type { Canvas } from './pixelArt';

/** Light, middle and dark tone of one material. */
export type Ramp = [light: string, mid: string, dark: string];
export type Pt = [x: number, y: number];

const LIGHT = { x: -0.45, y: -0.89 };

/**
 * A tiny shape renderer for pixel-art bodies. Each part gets three tones of
 * light from the upper left and a one-pixel dark outline, so parts that overlap
 * stay readable. All fighters are drawn with it; no image files are used.
 */
export class Painter {
  private px: (string | null)[];
  private turn = { cos: 1, sin: 0, x: 0, y: 0 };

  constructor(readonly w: number, readonly h: number, private ink: string) {
    this.px = new Array<string | null>(w * h).fill(null);
  }

  /** Rotates everything drawn after this around a point. */
  rotate(angle: number, x: number, y: number) {
    this.turn = { cos: Math.cos(angle), sin: Math.sin(angle), x, y };
  }

  private back(x: number, y: number): Pt {
    const { cos, sin, x: ox, y: oy } = this.turn;
    const [dx, dy] = [x - ox, y - oy];
    return [ox + dx * cos + dy * sin, oy - dx * sin + dy * cos];
  }

  private shape(box: [x1: number, y1: number, x2: number, y2: number], sdf: (x: number, y: number) => [d: number, nx: number, ny: number], ramp: Ramp, outline: boolean) {
    const { cos, sin, x: ox, y: oy } = this.turn;
    // Only visit pixels near the shape, wherever the turn has moved it.
    const [mx, my] = [(box[0] + box[2]) / 2 - ox, (box[1] + box[3]) / 2 - oy];
    const [cx, cy] = [ox + mx * cos - my * sin, oy + mx * sin + my * cos];
    const [hw, hh] = [(box[2] - box[0]) / 2 + 2, (box[3] - box[1]) / 2 + 2];
    const rx = Math.abs(hw * cos) + Math.abs(hh * sin);
    const ry = Math.abs(hw * sin) + Math.abs(hh * cos);
    for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(this.h, cy + ry); y++) {
      for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(this.w, cx + rx); x++) {
        const [lx, ly] = this.back(x + 0.5, y + 0.5);
        const [d, nx, ny] = sdf(lx, ly);
        if (d <= 0) {
          // The light stays in place when the body turns.
          const lit = (nx * cos - ny * sin) * LIGHT.x + (nx * sin + ny * cos) * LIGHT.y;
          this.px[y * this.w + x] = lit > 0.42 ? ramp[0] : lit < -0.38 ? ramp[2] : ramp[1];
        } else if (outline && d <= 1) this.px[y * this.w + x] = this.ink;
      }
    }
  }

  /** A rounded limb whose thickness may change along its length. */
  limb(a: Pt, b: Pt, ra: number, rb: number, ramp: Ramp, outline = true) {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const len = dx * dx + dy * dy || 1;
    const r = Math.max(ra, rb);
    this.shape([Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r], (x, y) => {
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / len));
      const r = ra + (rb - ra) * t;
      const [ox, oy] = [x - a[0] - dx * t, y - a[1] - dy * t];
      return [Math.hypot(ox, oy) - r, ox / r, oy / r];
    }, ramp, outline);
  }

  path(points: Pt[], ra: number, rb: number, ramp: Ramp) {
    const n = points.length - 1;
    const r = (i: number) => ra + ((rb - ra) * i) / n;
    for (let i = 0; i < n; i++) this.limb(points[i]!, points[i + 1]!, r(i) + 1, r(i + 1) + 1, [this.ink, this.ink, this.ink], false);
    for (let i = 0; i < n; i++) this.limb(points[i]!, points[i + 1]!, r(i), r(i + 1), ramp, false);
  }

  oval(c: Pt, rx: number, ry: number, ramp: Ramp, outline = true) {
    this.shape([c[0] - rx, c[1] - ry, c[0] + rx, c[1] + ry], (x, y) => {
      const [nx, ny] = [(x - c[0]) / rx, (y - c[1]) / ry];
      return [(Math.hypot(nx, ny) - 1) * Math.min(rx, ry), nx, ny];
    }, ramp, outline);
  }

  poly(points: Pt[], ramp: Ramp, outline = true) {
    const cx = points.reduce((s, p) => s + p[0], 0) / points.length;
    const cy = points.reduce((s, p) => s + p[1], 0) / points.length;
    const size = Math.max(...points.map((p) => Math.hypot(p[0] - cx, p[1] - cy))) * 0.8;
    const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
    this.shape([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], (x, y) => {
      let [near, inside] = [Infinity, false];
      points.forEach((a, i) => {
        const b = points[(i + 1) % points.length]!;
        const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
        const t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1)));
        near = Math.min(near, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t));
        if (a[1] > y !== b[1] > y && x < (ex * (y - a[1])) / ey + a[0]) inside = !inside;
      });
      return [inside ? -near : near, (x - cx) / size, (y - cy) / size];
    }, ramp, outline);
  }

  /** Hand-placed pixels, with the top left corner at x, y. '.' is empty. */
  stamp(rows: readonly string[], colors: Record<string, string>, x: number, y: number) {
    const [ox, oy] = [Math.round(x), Math.round(y)];
    for (let py = 0; py < this.h; py++) {
      for (let px = 0; px < this.w; px++) {
        const [lx, ly] = this.back(px + 0.5, py + 0.5);
        const color = colors[rows[Math.floor(ly - oy)]?.[Math.floor(lx - ox)] ?? '.'];
        if (color) this.px[py * this.w + px] = color;
      }
    }
  }

  dot(x: number, y: number, color: string, w = 1, h = 1) {
    this.shape([x - 1, y - 1, x + w + 1, y + h + 1], (px, py) => [px >= Math.round(x) && px < Math.round(x) + w && py >= Math.round(y) && py < Math.round(y) + h ? -1 : 9, 0, 0], [color, color, color], false);
  }

  /** Recolours painted pixels inside a circle: moss, cracks, wing spots. */
  tint(c: Pt, r: number, color: string, only: string[]) {
    this.px.forEach((v, i) => {
      if (!v || !only.includes(v)) return;
      const [x, y] = this.back((i % this.w) + 0.5, Math.floor(i / this.w) + 0.5);
      if (Math.hypot(x - c[0], y - c[1]) <= r) this.px[i] = color;
    });
  }

  canvas(): Canvas {
    const node = document.createElement('canvas');
    node.width = this.w;
    node.height = this.h;
    const ctx = node.getContext('2d')!;
    const image = ctx.createImageData(this.w, this.h);
    this.px.forEach((color, i) => {
      if (!color) return;
      const n = parseInt(color.slice(1), 16);
      image.data.set([n >> 16, (n >> 8) & 255, n & 255, 255], i * 4);
    });
    ctx.putImageData(image, 0, 0);
    return node;
  }
}

/** The middle joint of a two-bone limb. `bend` picks the side it folds to. */
export function joint(a: Pt, b: Pt, l1: number, l2: number, bend: 1 | -1): Pt {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.min(l1 + l2 - 0.01, Math.max(0.01, Math.hypot(dx, dy)));
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend;
  const [ux, uy] = [dx / (Math.hypot(dx, dy) || 1), dy / (Math.hypot(dx, dy) || 1)];
  return [a[0] + ux * along - uy * off, a[1] + uy * along + ux * off];
}

/** Keeps a hand or foot within reach of its shoulder or hip. */
export function reach(a: Pt, b: Pt, max: number): Pt {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return d <= max ? b : [a[0] + ((b[0] - a[0]) * max) / d, a[1] + ((b[1] - a[1]) * max) / d];
}

/** Blends two poses made of numbers and points. */
export function blend<T extends object>(a: T, b: T, t: number): T {
  const mix = (x: unknown, y: unknown): unknown =>
    Array.isArray(x) && Array.isArray(y) ? x.map((v, i) => mix(v, y[i]))
      : typeof x === 'number' && typeof y === 'number' ? x + (y - x) * t : t < 0.5 ? x : y;
  return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, mix(v, (b as Record<string, unknown>)[k])])) as T;
}

/** What every fighter provides. Real sprite sheets could implement the same shape. */
export interface FighterArt {
  w: number;
  h: number;
  /** Where the feet are inside a frame. */
  anchor: Pt;
  frames: Record<string, Canvas[]>;
}

/** In-between frames for each pair of key poses. */
export const STEPS = 3;
export function tween<T extends object>(keys: T[], draw: (pose: T) => Canvas): Canvas[] {
  const out: Canvas[] = [];
  for (let i = 0; i < keys.length - 1; i++) for (let s = 0; s < STEPS; s++) out.push(draw(blend(keys[i]!, keys[i + 1]!, s / STEPS)));
  out.push(draw(keys[keys.length - 1]!));
  return out;
}
