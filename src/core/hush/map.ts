import type { AreaSpec, Prop } from './types';

export const TILE = 16;
/** Tiles: '.' ground, ',' path, '_' floor, '=' bridge, '^' spikes are open. '~' water and ' ' sky stop walking. 'T' tree, '#' wall, 'O' pillar stop everything. */
export const WALKABLE = '.,_=^';
export const SOLID = 'T#O';

export interface Area { spec: AreaSpec; w: number; h: number; grid: string[][] }

const seeded = (text: string) => {
  let s = [...text].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Tiles a prop stands on, so nothing can be walked through or built over. */
export function blockedTiles(p: Prop): [number, number][] {
  if (p.type === 'house') return [-2, -1, 0, 1].flatMap((dx) => [[p.x + dx, p.y], [p.x + dx, p.y - 1]] as [number, number][]);
  // The rock around a cave mouth or gate.
  if (p.type === 'exit' && p.look && p.look !== 'stairs') return [-1, 0, 1].flatMap((dx) => [[p.x + dx, p.y - 1], [p.x + dx, p.y - 2]] as [number, number][]);
  if (['chest', 'npc', 'captive', 'shrine', 'stone', 'crystal', 'sign', 'shop', 'camp', 'statue'].includes(p.type)) return [[p.x, p.y]];
  return [];
}

/** Turns the drawing steps of an area into a grid. Always the same for the same area. */
export function buildArea(spec: AreaSpec): Area {
  const { w, h } = spec;
  const grid = Array.from({ length: h }, () => Array.from({ length: w }, () => spec.fill));
  const put = (x: number, y: number, t: string) => { if (grid[y]?.[x] !== undefined) grid[y]![x] = t; };
  const rng = seeded(spec.id);
  for (const op of spec.ops) {
    if (op[0] === 'rect') {
      const [, t, x, y, rw, rh] = op;
      for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) put(x + i, y + j, t);
    } else if (op[0] === 'oval') {
      const [, t, cx, cy, rx, ry] = op;
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) put(x, y, t);
    } else if (op[0] === 'line') {
      const [, t, width, ...points] = op as [string, string, number, ...number[]];
      for (let i = 0; i + 3 < points.length; i += 2) {
        const [x1, y1, x2, y2] = points.slice(i, i + 4) as [number, number, number, number];
        const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
        for (let s = 0; s <= n; s++) {
          const [x, y] = [Math.round(x1 + ((x2 - x1) * s) / n), Math.round(y1 + ((y2 - y1) * s) / n)];
          for (let j = 0; j < width; j++) for (let k = 0; k < width; k++) put(x + k - (width >> 1), y + j - (width >> 1), t);
        }
      }
    } else {
      const [, t, density, x, y, rw, rh] = op;
      const clear = (px: number, py: number) => spec.props.every((p) => Math.abs(p.x - px) > (p.type === 'foes' ? 1 : 2) + (p.type === 'house' ? 2 : 0) || Math.abs(p.y - py) > (p.type === 'house' || p.look === 'cave' ? 4 : 2));
      const edge = (px: number, py: number) => [[0, 1], [1, 0], [0, -1], [-1, 0]].every(([dx, dy]) => grid[py + dy!]?.[px + dx!] !== ',');
      for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) if (rng() < density && grid[j]?.[i] === '.' && clear(i, j) && edge(i, j)) put(i, j, t);
    }
  }
  if (spec.border) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const door = spec.props.some((p) => p.type === 'exit' && x >= p.x && x < p.x + (p.w ?? 1) && Math.abs(y - p.y) < 2);
    if ((x < 2 || y < 2 || x >= w - 2 || y >= h - 2) && !door) put(x, y, spec.border);
  }
  return { spec, w, h, grid };
}

export const tileAt = (a: Area, x: number, y: number) => a.grid[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] ?? '#';
export const centre = (p: { x: number; y: number }) => ({ x: p.x * TILE + TILE / 2, y: p.y * TILE + TILE / 2 + 3 });

/** Every tile that can be walked to from a start. `closed` are doors and people in the way. */
export function reachable(a: Area, x: number, y: number, closed: ReadonlySet<string> = new Set()): Set<string> {
  const seen = new Set([`${x},${y}`]);
  const queue: [number, number][] = [[x, y]];
  for (const [cx, cy] of queue) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const key = `${cx + dx},${cy + dy}`;
    if (seen.has(key) || closed.has(key) || !WALKABLE.includes(a.grid[cy + dy]?.[cx + dx] ?? '#')) continue;
    seen.add(key);
    queue.push([cx + dx, cy + dy]);
  }
  return seen;
}
