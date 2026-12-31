import { canvas, type Canvas } from '../pixelArt';
import { Painter, type Ramp } from '../painter';
import { TILE, type Area } from '../../core/hush/map';

/* Ground, walls and things of the adventure world, drawn in code. */
type C = CanvasRenderingContext2D;
const INK = '#150d2c';
const noise = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const px = (c: C, x: number, y: number, color: string, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(x, y, w, h); };

interface Theme { ground: [string, string, string, string]; path: [string, string, string]; floor: [string, string, string, string]; wall: [top: string, topLight: string, face: string, faceDark: string, line: string]; water: [string, string, string]; sky: [string, string]; flowers: string[]; tint: number; dark: number; tree: [string, string, string] }
const base = {
  floor: ['#6a6488', '#746e94', '#5e587c', '#4a4568'], wall: ['#2b2448', '#3d3562', '#57507c', '#403a60', '#1d1834'], water: ['#2f6fb0', '#275d9c', '#8fd0ee'], sky: ['#26346e', '#3c5398'], flowers: ['#ff8fa3', '#ffd166', '#c9b6ff', '#ffffff'],
} as const;
export const THEMES: Record<string, Theme> = Object.fromEntries(Object.entries({
  village: { ground: ['#3c8559', '#43905c', '#6bb368', '#2c6b52'], path: ['#cfa377', '#e9c795', '#8b6450'], tint: 0x1a1450, dark: 0.24, tree: ['#1f5148', '#2f7a55', '#5fb56a'] },
  woods: { ground: ['#2f6b5c', '#357866', '#58a07c', '#214f4c'], path: ['#8f7a68', '#a8927a', '#5c4a4c'], tint: 0x0c1440, dark: 0.34, tree: ['#173f48', '#23625c', '#3f9478'], flowers: ['#7ff0ff', '#b48cff', '#e8f0ff'] },
  cliffs: { ground: ['#8a8f9c', '#969caa', '#b8bfcc', '#6a6f82'], path: ['#c2b49c', '#d8ccb4', '#7c7480'], tint: 0x1c2050, dark: 0.16, tree: ['#2c4a58', '#3f6a70', '#7fae9c'], flowers: ['#ffffff', '#c9d6ff'] },
  cave: { floor: ['#5a5068', '#645a72', '#4e455c', '#3c3448'], wall: ['#2a2236', '#3c3249', '#5a4d62', '#40364a', '#191322'], tint: 0x0a0620, dark: 0.36 },
  crypt: { floor: ['#54598a', '#5e6496', '#484d7a', '#363a62'], wall: ['#1f2044', '#30325f', '#4a4d80', '#343660', '#12132c'], tint: 0x080824, dark: 0.32 },
  temple: { floor: ['#7c7a5e', '#89876a', '#6c6a52', '#504e40'], wall: ['#2c3a34', '#40524a', '#6c7a62', '#4a5848', '#18221e'], tint: 0x08201c, dark: 0.24 },
  fortress: { floor: ['#8a78b4', '#9786c2', '#7a689f', '#54467c'], wall: ['#2b2048', '#40325f', '#6a5890', '#4a3c6c', '#170f2c'], sky: ['#2a1c58', '#54368c'], tint: 0x1a0c40, dark: 0.2 },
}).map(([k, v]) => [k, { ground: ['#5a5068', '#645a72', '#4e455c', '#3c3448'], path: ['#8f7a98', '#a892b0', '#5c4a6c'], tree: ['#1f5148', '#2f7a55', '#5fb56a'], ...base, ...v } as unknown as Theme]));

/** The whole area as one picture. Trees, people and things stand on it as sprites. */
export function groundArt(a: Area): Canvas {
  const t = THEMES[a.spec.theme]!;
  const at = (x: number, y: number) => a.grid[y]?.[x] ?? (a.spec.fill === '#' ? '#' : a.spec.border ?? ' ');
  const S = TILE;
  return canvas(a.w * S, a.h * S, (c) => {
    for (let ty = 0; ty < a.h; ty++) for (let tx = 0; tx < a.w; tx++) {
      const [x0, y0, tile] = [tx * S, ty * S, at(tx, ty)];
      const grass = '.T'.includes(tile);
      if (tile === ' ') {
        // Open sky with drifting light, and the rock under whatever is above it.
        px(c, x0, y0, t.sky[0], S, S);
        for (let i = 0; i < 5; i++) { const n = noise(tx * 5 + i, ty * 3); if (n > 0.55) px(c, x0 + Math.floor(n * 11), y0 + i * 3, t.sky[1], 5, 1); }
        if (at(tx, ty - 1) !== ' ') {
          for (let i = 0; i < S; i++) { const h = 8 + Math.floor(noise(x0 + i, ty) * 7); px(c, x0 + i, y0, t.wall[2], 1, h); px(c, x0 + i, y0 + h - 3, t.wall[3], 1, 3); }
          px(c, x0, y0, t.wall[4], S, 1);
        }
        continue;
      }
      if (tile === '~') {
        px(c, x0, y0, t.water[0], S, S);
        for (let i = 0; i < 4; i++) { const n = noise(tx * 3 + i, ty * 7); px(c, x0 + Math.floor(n * 10), y0 + 2 + i * 4, i % 2 ? t.water[1] : t.water[2], 4 + (i % 3), 1); }
        if (at(tx, ty - 1) !== '~') { px(c, x0, y0, grassy(a) ? t.path[2] : t.floor[3], S, 3); px(c, x0, y0 + 3, t.water[1], S, 2); }
        if (at(tx - 1, ty) !== '~') px(c, x0, y0, t.water[1], 2, S);
        if (at(tx + 1, ty) !== '~') px(c, x0 + S - 2, y0, t.water[1], 2, S);
        continue;
      }
      if (tile === '#') {
        // Tops are dark; a face shows where the floor begins below.
        px(c, x0, y0, t.wall[0], S, S);
        for (let i = 0; i < 6; i++) { const n = noise(tx * 7 + i, ty * 5); px(c, x0 + Math.floor(n * 14), y0 + Math.floor(noise(i, tx + ty * 9) * 14), t.wall[1], 2, 1); }
        const below = at(tx, ty + 1);
        if (below !== '#') {
          px(c, x0, y0, t.wall[2], S, S);
          for (let r = 0; r < 4; r++) for (let i = -((r % 2) * 5); i < S; i += 10) { px(c, x0 + Math.max(0, i), y0 + r * 4 + 3, t.wall[3], 10, 1); if (i > 0) px(c, x0 + i, y0 + r * 4, t.wall[3], 1, 4); }
          px(c, x0, y0, t.wall[1], S, 2); px(c, x0, y0 + S - 2, t.wall[4], S, 2);
        } else {
          if (at(tx - 1, ty) !== '#') px(c, x0, y0, t.wall[1], 2, S);
          if (at(tx + 1, ty) !== '#') px(c, x0 + S - 2, y0, t.wall[1], 2, S);
          if (at(tx, ty - 1) !== '#') px(c, x0, y0, t.wall[1], S, 2);
        }
        continue;
      }
      if (grass || tile === ',' || (tile === 'O' && grassy(a))) {
        for (let y = y0; y < y0 + S; y++) for (let x = x0; x < x0 + S; x++) {
          const n = noise(x, y);
          const patch = Math.sin(x * 0.05) + Math.sin(y * 0.08 + x * 0.02);
          px(c, x, y, n > 0.965 ? t.ground[2] : n < 0.05 ? t.ground[3] : patch > 0.7 ? t.ground[1] : t.ground[0]);
        }
        if (grass) {
          const n = noise(tx, ty + 50);
          if (n > 0.6) { const [x, y] = [x0 + 3 + Math.floor(n * 8), y0 + 5]; px(c, x, y, t.ground[3], 1, 2); px(c, x + 2, y, t.ground[3], 1, 2); px(c, x + 1, y + 1, t.ground[2], 1, 2); }
          else if (n < 0.13) { const [x, y] = [x0 + 5, y0 + 6]; const f = t.flowers[Math.floor(n * 900) % t.flowers.length]!; px(c, x + 1, y, f); px(c, x, y + 1, f, 3, 1); px(c, x + 1, y + 2, f); px(c, x + 1, y + 1, '#fff6c8'); }
        }
        continue;
      }
      if (tile === '=') {
        px(c, x0, y0, '#4a2a2c', S, S);
        for (let i = 0; i < 4; i++) { px(c, x0, y0 + i * 4, '#a86f48', S, 3); px(c, x0, y0 + i * 4, '#c98f5e', S, 1); px(c, x0 + Math.floor(noise(tx, ty * 4 + i) * 12), y0 + i * 4 + 1, '#8c5839', 2, 1); }
        for (const [dx, x] of [[-1, 0], [1, S - 3]] as const) if (' ~'.includes(at(tx + dx, ty))) { px(c, x0 + x, y0, '#4a2a2c', 3, S); px(c, x0 + x + 1, y0, '#e8b878', 1, S); }
        continue;
      }
      // Dungeon floor: big worn slabs.
      px(c, x0, y0, noise(tx, ty) > 0.5 ? t.floor[0] : t.floor[1], S, S);
      px(c, x0, y0 + S - 1, t.floor[3], S, 1); px(c, x0 + S - 1, y0, t.floor[3], 1, S); px(c, x0, y0, t.floor[1], S - 1, 1);
      for (let i = 0; i < 3; i++) px(c, x0 + 1 + Math.floor(noise(tx + i, ty * 3) * 12), y0 + 2 + Math.floor(noise(tx * 3, ty + i) * 11), t.floor[2], 2, 1);
      if (noise(tx * 2, ty * 5) > 0.86) { px(c, x0 + 4, y0 + 3, t.floor[3], 1, 4); px(c, x0 + 5, y0 + 7, t.floor[3], 3, 1); px(c, x0 + 8, y0 + 8, t.floor[3], 1, 4); }
      if (at(tx, ty - 1) === '#') { c.fillStyle = 'rgba(8,4,24,0.35)'; c.fillRect(x0, y0, S, 5); }
    }
    // Paths are painted last, with soft edges over the grass.
    for (let y = 0; y < a.h * S; y++) for (let x = 0; x < a.w * S; x++) {
      const [tx, ty] = [Math.floor(x / S), Math.floor(y / S)];
      const here = at(tx, ty) === ',';
      if (!here && !'.T'.includes(at(tx, ty))) continue;
      const w = Math.sin(x * 0.6) * 1.2 + Math.sin(y * 0.5 + x * 0.2) * 1.4;
      const inside = (d: number) => [[d + w, 0], [-d + w, 0], [0, d + w], [0, -d + w]].every(([dx, dy]) => ',=_'.includes(at(Math.floor((x + dx!) / S), Math.floor((y + dy!) / S))));
      if (!here || !inside(0.5)) { if (here) px(c, x, y, t.path[2]); continue; }
      const n = noise(x + 9, y);
      px(c, x, y, !inside(2.6) ? t.path[2] : n > 0.96 ? t.path[1] : n < 0.05 ? t.path[2] : t.path[0]);
    }
  });
}
const grassy = (a: Area) => a.spec.fill === '.' || a.spec.theme === 'cliffs';

const leafy = (c: C, ox: number, oy: number, size: number, seed: number, [dark, mid, light]: [string, string, string]) => {
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [dx, dy] = [(x - size / 2 + 0.5) / (size / 2), (y - size / 2 + 0.5) / (size / 2)];
    const r = dx * dx + dy * dy + Math.sin(Math.atan2(dy, dx) * 9 + seed) * 0.07;
    if (r > 1) continue;
    const l = -dx * 0.5 - dy * 0.8 + (noise(x >> 1, (y >> 1) + seed) - 0.5) * 0.9;
    px(c, ox + x, oy + y, r > 0.88 ? '#101f30' : l > 0.45 ? light : l > -0.15 ? mid : dark);
  }
};
const shadow = (c: C, x: number, y: number, w: number) => { c.fillStyle = 'rgba(12,8,36,0.35)'; c.fillRect(x, y, w, 3); };
export const treeArt = (theme: string, kind: number): Canvas => {
  const t = THEMES[theme]!.tree;
  if (kind === 2) return canvas(24, 36, (c) => { // fir
    shadow(c, 5, 32, 14); px(c, 10, 28, INK, 5, 7); px(c, 11, 28, '#6b4a3a', 3, 6);
    for (const [y, w] of [[2, 10], [9, 16], [17, 22]] as const) for (let i = 0; i < 12; i++) { const half = Math.ceil((w / 2) * ((i + 1) / 12)); px(c, 12 - half - 1, y + i, '#101f30', half * 2 + 2, 1); px(c, 12 - half, y + i, i > 8 ? t[0] : t[1], half * 2, 1); px(c, 12 - half, y + i, t[2], Math.ceil(half * 0.6), 1); }
  });
  return canvas(28, 38, (c) => {
    shadow(c, 6, 34, 17); px(c, 11, 24, INK, 7, 13); px(c, 12, 24, '#7a4a3a', 5, 12); px(c, 12, 24, '#a0694c', 2, 12);
    if (kind) { leafy(c, 0, 6, 18, 2, t); leafy(c, 11, 7, 17, 5, t); leafy(c, 5, 0, 18, 8, t); } else leafy(c, 1, 0, 26, 6, t);
  });
};

const STONE: Ramp = ['#b5b8cc', '#7f849e', '#4e5370'];
export function pillarArt(theme: string): Canvas {
  const [, light, face, dark] = THEMES[theme]!.wall;
  if (theme === 'cliffs') { const p = new Painter(20, 24, INK); p.poly([[2, 22], [1, 13], [6, 4], [13, 2], [18, 11], [18, 22]], ['#c9ced8', '#8a90a0', '#5a6074']); return p.canvas(); }
  return canvas(18, 34, (c) => {
    px(c, 1, 29, 'rgba(8,4,24,0.4)', 17, 5);
    px(c, 2, 4, INK, 14, 28); px(c, 3, 5, face, 12, 26); px(c, 3, 5, light, 3, 26); px(c, 12, 5, dark, 3, 26);
    for (const y of [0, 26]) { px(c, 0, y, INK, 18, 7); px(c, 1, y + 1, face, 16, 5); px(c, 1, y + 1, '#cfc8e8', 16, 1); }
    for (const y of [12, 19]) px(c, 3, y, dark, 12, 1);
  });
}
export const spikeArt = (up: boolean): Canvas => canvas(16, 16, (c) => {
  for (const [x, y] of [[2, 3], [10, 3], [6, 8], [2, 13], [10, 13]] as const) {
    px(c, x, y, INK, 4, 2);
    if (up) { px(c, x, y - 4, INK, 4, 5); px(c, x + 1, y - 4, '#e8ecff', 1, 5); px(c, x + 2, y - 3, '#9aa3c8', 1, 4); }
  }
});
export const campArt = (lit: boolean, f: number): Canvas => canvas(22, 26, (c) => {
  shadow(c, 2, 22, 18);
  for (const [x, y] of [[2, 20], [6, 22], [11, 22], [16, 20]] as const) { px(c, x, y, INK, 5, 4); px(c, x + 1, y, '#9aa0b8', 3, 3); }
  px(c, 4, 17, INK, 14, 5); px(c, 5, 18, '#8c5839', 12, 3); px(c, 5, 18, '#b87c50', 12, 1);
  if (!lit) return;
  const h = [12, 15, 13, 16][f]!;
  for (const [w, k, color] of [[10, 1, '#ff6a2a'], [7, 0.75, '#ffa63d'], [4, 0.45, '#fff0a8']] as const) for (let i = 0; i < h * k; i++) { const half = Math.max(1, Math.round((w / 2) * (1 - i / (h * k)))); px(c, 11 - half + Math.round(Math.sin(i * 0.5 + f * 1.6)), 18 - i, color, half * 2, 1); }
});
export const chestArt = (open: boolean, gold = false): Canvas => canvas(20, 20, (c) => {
  shadow(c, 1, 17, 18);
  const [m, l, d] = gold ? ['#a85ad0', '#d08cff', '#6a2f90'] : ['#a8643c', '#d08c58', '#6e3c2c'];
  px(c, 1, open ? 9 : 4, INK, 18, open ? 10 : 15);
  px(c, 2, 10, m, 16, 8); px(c, 2, 10, l, 16, 1); px(c, 2, 16, d, 16, 2);
  if (open) { px(c, 1, 1, INK, 18, 8); px(c, 2, 2, d, 16, 5); px(c, 2, 2, m, 16, 2); px(c, 3, 8, '#2a1030', 14, 2); px(c, 5, 8, '#ffe08a', 10, 1); }
  else { px(c, 2, 5, m, 16, 4); px(c, 2, 5, l, 16, 2); px(c, 1, 9, INK, 18, 1); px(c, 8, 7, INK, 5, 6); px(c, 9, 8, '#ffd166', 3, 4); px(c, 10, 9, INK, 1, 2); }
  for (const x of [3, 15]) px(c, x, 10, '#ffd166', 2, 8);
});
export const findArt = (look: string): Canvas => canvas(18, 18, (c) => {
  shadow(c, 2, 16, 14);
  if (look === 'box') { px(c, 1, 3, INK, 16, 14); px(c, 2, 4, '#c98f5e', 14, 12); px(c, 2, 4, '#e8b87e', 14, 2); px(c, 2, 9, '#7c4f36', 14, 1); px(c, 8, 4, '#d0453c', 2, 12); return; }
  if (look === 'gear') { px(c, 6, 1, INK, 6, 16); px(c, 1, 6, INK, 16, 6); px(c, 3, 3, INK, 12, 12); px(c, 7, 2, '#cf9440', 4, 14); px(c, 2, 7, '#cf9440', 14, 4); px(c, 4, 4, '#ffd166', 10, 10); px(c, 7, 7, INK, 4, 4); return; }
  px(c, 7, 1, INK, 9, 5); px(c, 7, 1, INK, 4, 13); px(c, 2, 10, INK, 9, 7); px(c, 8, 2, '#8ff0ff', 7, 3); px(c, 8, 2, '#8ff0ff', 2, 11); px(c, 3, 11, '#8ff0ff', 7, 5); px(c, 4, 12, '#ffffff', 2, 2);
});
export const shrineArt = (on: boolean, color: string): Canvas => {
  const p = new Painter(30, 40, INK);
  p.poly([[3, 32], [27, 32], [29, 38], [1, 38]], STONE); p.poly([[7, 24], [23, 24], [25, 32], [5, 32]], STONE);
  for (const x of [5, 25]) { p.limb([x, 32], [x, 10], 2.2, 2, STONE); p.oval([x, 8], 2.6, 2.6, on ? ['#ffffff', color, color] : STONE); }
  const glow: Ramp = on ? ['#ffffff', color, color] : ['#6d7090', '#50546e', '#3a3d54'];
  p.poly([[15, 5], [20, 13], [15, 22], [10, 13]], glow);
  p.dot(12, 27, on ? color : '#4e5370', 6, 2);
  return p.canvas();
};
export const stoneArt = (read: boolean): Canvas => {
  const p = new Painter(22, 30, INK);
  p.poly([[3, 28], [2, 10], [7, 3], [15, 2], [20, 9], [19, 28]], STONE);
  p.tint([5, 26], 5, '#5f9a55', [STONE[0], STONE[1], STONE[2]]);
  const color = read ? '#8ff0ff' : '#3a3d54';
  for (const [x, y, w] of [[7, 9, 8], [6, 13, 10], [7, 17, 7], [6, 21, 9]] as const) p.dot(x, y, color, w, 1);
  return p.canvas();
};
export const doorArt = (w: number, lock: string | undefined, theme: string): Canvas => canvas(w * 16, 28, (c) => {
  const [, light, face, dark] = THEMES[theme]!.wall;
  const W = w * 16;
  px(c, 0, 0, INK, W, 28); px(c, 1, 1, face, W - 2, 25); px(c, 1, 1, light, W - 2, 2); px(c, 1, 22, dark, W - 2, 4);
  for (let x = 8; x < W; x += 8) px(c, x, 3, dark, 1, 22);
  const m = W / 2;
  if (lock === 'key') { px(c, m - 6, 7, INK, 12, 13); px(c, m - 5, 8, '#ffd166', 10, 11); px(c, m - 2, 10, INK, 4, 4); px(c, m - 1, 14, INK, 2, 4); }
  else if (lock === 'rune') { px(c, m - 9, 5, INK, 18, 16); px(c, m - 8, 6, '#3a2a66', 16, 14); for (const [x, y, n] of [[-5, 8, 10], [-5, 12, 7], [-5, 16, 9]] as const) px(c, m + x, y, '#c9a8ff', n, 2); }
  else for (const x of [m - 7, m + 3]) { px(c, x, 10, INK, 5, 5); px(c, x + 1, 11, '#ff7a5c', 3, 3); }
});
export const crystalArt = (on: boolean): Canvas => {
  const p = new Painter(20, 34, INK);
  p.poly([[4, 26], [16, 26], [18, 32], [2, 32]], STONE);
  p.poly([[10, 2], [16, 11], [13, 25], [7, 25], [4, 11]], on ? ['#ffffff', '#7ff5ff', '#3aa8d8'] : ['#7c78a0', '#565278', '#3a3758']);
  return p.canvas();
};
export const keyArt = (): Canvas => canvas(16, 10, (c) => { px(c, 0, 0, INK, 9, 10); px(c, 8, 3, INK, 8, 4); px(c, 13, 5, INK, 3, 5); px(c, 1, 1, '#ffd166', 7, 8); px(c, 3, 3, INK, 3, 4); px(c, 8, 4, '#ffe9a0', 7, 2); px(c, 11, 6, '#ffd166', 1, 2); px(c, 14, 6, '#ffd166', 1, 3); });
export const potionArt = (): Canvas => canvas(12, 14, (c) => { px(c, 4, 0, INK, 4, 5); px(c, 5, 0, '#c98f5e', 2, 2); px(c, 1, 4, INK, 10, 10); px(c, 0, 6, INK, 12, 6); px(c, 2, 5, '#ff8a9a', 8, 8); px(c, 1, 7, '#e0445c', 10, 4); px(c, 3, 6, '#ffffff', 2, 3); });
export const coinArt = (): Canvas => canvas(10, 10, (c) => { px(c, 2, 0, INK, 6, 10); px(c, 0, 2, INK, 10, 6); px(c, 2, 1, '#ffd166', 6, 8); px(c, 1, 2, '#ffd166', 8, 6); px(c, 3, 2, '#fff0a8', 2, 5); px(c, 6, 3, '#c98a2e', 1, 5); });
export const entranceArt = (look: string): Canvas => {
  if (look === 'stairs') return canvas(32, 22, (c) => { px(c, 0, 0, INK, 32, 22); for (let i = 0; i < 5; i++) { px(c, 2 + i, 1 + i * 4, ['#fff6d8', '#e0d4c4', '#b4a8b0', '#847a94', '#5a5274'][i]!, 28 - i * 2, 3); } });
  const p = new Painter(60, 52, INK);
  const s: Ramp = look === 'temple' ? ['#c8cba0', '#8c9070', '#5a604c'] : look === 'crypt' ? ['#a8a8d0', '#6c6c9c', '#42426c'] : ['#a89a94', '#75685f', '#493f40'];
  if (look === 'cave') p.poly([[2, 50], [4, 24], [16, 8], [34, 3], [50, 12], [57, 30], [58, 50]], s);
  else {
    p.poly([[4, 50], [4, 18], [56, 18], [56, 50]], s); p.poly([[0, 19], [30, 2], [60, 19]], s);
    for (const x of [9, 20, 40, 51]) p.limb([x, 21], [x, 48], 2.6, 2.6, s);
    p.oval([30, 12], 3.5, 3.5, ['#fff0a8', '#ffd166', '#c98a2e']);
  }
  p.poly([[21, 51], [21, 32], [25, 26], [35, 26], [39, 32], [39, 51]], ['#0a0618', '#0a0618', '#0a0618']);
  return p.canvas();
};
export const statueArt = (look: string): Canvas => {
  const p = new Painter(44, 58, INK);
  const b: Ramp = look === 'bell' ? ['#ffe6a0', '#cf9440', '#7c4f26'] : STONE;
  if (look === 'bell') {
    for (const x of [4, 40]) p.limb([x, 56], [x, 6], 2.4, 2.4, ['#b98a5a', '#85593a', '#523526']); p.limb([3, 6], [41, 6], 2.8, 2.8, ['#b98a5a', '#85593a', '#523526']);
    p.poly([[12, 38], [14, 18], [22, 11], [30, 18], [32, 38], [37, 44], [7, 44]], b); p.limb([8, 43], [36, 43], 2, 2, b); p.oval([22, 48], 3.4, 3.4, b);
  } else {
    p.poly([[6, 50], [38, 50], [41, 57], [3, 57]], b); p.poly([[14, 22], [30, 22], [35, 50], [9, 50]], b); p.oval([22, 14], 8, 9, b);
    p.dot(18, 13, INK, 3, 1); p.dot(24, 13, INK, 3, 1); p.oval([22, 34], 4, 4, ['#fff0a8', '#ffd166', '#c98a2e']);
  }
  return p.canvas();
};
export const wallArt = (): Canvas => { const p = new Painter(18, 24, INK); p.poly([[2, 22], [2, 8], [7, 2], [12, 3], [16, 9], [16, 22]], ['#f3e0a6', '#c79a4a', '#6b4a2a']); return p.canvas(); };
export const signArt = (): Canvas => canvas(18, 20, (c) => { px(c, 7, 8, INK, 4, 12); px(c, 8, 8, '#a0694c', 2, 11); px(c, 0, 1, INK, 18, 11); px(c, 1, 2, '#c98f5e', 16, 9); px(c, 1, 2, '#e8b878', 16, 1); for (const y of [5, 8]) px(c, 4, y, '#6b3f34', 10, 1); });
export const cartArt = (): Canvas => canvas(44, 40, (c) => {
  shadow(c, 2, 37, 40);
  for (let i = 0; i < 6; i++) { px(c, i * 7 + 1, 0, INK, 8, 14); px(c, i * 7 + 2, 1, i % 2 ? '#fff1d6' : '#e0573f', 6, 11); }
  for (const x of [3, 38]) { px(c, x, 12, INK, 4, 26); px(c, x + 1, 12, '#a0694c', 2, 25); }
  px(c, 1, 24, INK, 42, 13); px(c, 2, 25, '#c98f5e', 40, 11); px(c, 2, 25, '#e8b878', 40, 2);
  for (const [x, color] of [[6, '#e0445c'], [14, '#4aa8ff'], [23, '#ffd166'], [32, '#6cb86a']] as const) { px(c, x, 17, INK, 7, 8); px(c, x + 1, 18, color, 5, 7); px(c, x + 2, 19, '#ffffff', 1, 3); }
});

/* Skills and attacks. */
export const TONES: Record<string, [light: string, mid: string, dark: string]> = {
  flame: ['#fff0a8', '#ff9a3d', '#d63a24'], ember: ['#ffe08a', '#ff7a3d', '#a02a24'], firering: ['#ffe08a', '#ff7a3d', '#a02a24'], meteor: ['#fff0a8', '#ff7a3d', '#8c2424'],
  ice: ['#ffffff', '#a8ecff', '#4aa8ff'], orb: ['#ffffff', '#7fd0ff', '#2f7ad0'], wave: ['#eafcff', '#5fb8f0', '#2660b0'], dragon: ['#ffffff', '#62c4ff', '#2458b8'],
  quake: ['#fbe6b0', '#c79a4a', '#6b4a2a'], dust: ['#f3e0c4', '#b99a78', '#6e5648'], rock: ['#e8dcc4', '#a88a68', '#5e4a3c'], roots: ['#b8e08a', '#6a9a4a', '#4a3a2a'],
  tornado: ['#ffffff', '#9af0d4', '#3fa890'], storm: ['#eafff6', '#63d9b0', '#1f7a72'], blade: ['#ffffff', '#a8ffe4', '#3fb898'], bolt: ['#ffffff', '#fff27a', '#e0a02a'],
  bell: ['#fff0a8', '#cf9440', '#7c4f26'], word: ['#ffffff', '#d08cff', '#7a34c0'], dustmote: ['#fff3dc', '#f0b880', '#a86a4c'], smoke: ['#e8e0f8', '#8a7cb0', '#4a3f70'],
};
const disc = (c: C, m: number, r: number, color: string, from = 0) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = x * x + y * y; if (d <= r * r && d >= from * from) px(c, m + Math.round(x), m + Math.round(y), color); } };

/** One hit of a zone, four pictures from birth to fading. */
export function boomArt(kind: string, r: number, f: number): Canvas {
  const [light, mid, dark] = TONES[kind] ?? TONES.smoke!;
  const R = Math.max(8, Math.round(r));
  const m = R + 26;
  return canvas(m * 2, m * 2, (c) => {
    const grow = [0.55, 0.9, 1, 1][f]!;
    const size = R * grow;
    if (kind === 'ice') {
      if (f < 3) disc(c, m, Math.round(size), 'rgba(168,236,255,0.25)');
      for (let i = 0; i < 14; i++) { const a = i * 2.4; const d = size * Math.sqrt((i + 0.6) / 14) * 0.92; const [x, y, h] = [m + Math.round(Math.cos(a) * d), m + Math.round(Math.sin(a) * d), [6, 13, 11, 5][f]! + (i % 4) * 2]; for (let k = 0; k < h; k++) { const w = Math.max(1, Math.round(5 * (1 - k / h))); px(c, x - (w >> 1), y - k, k % 5 === 0 ? light : mid, w, 1); px(c, x - (w >> 1), y - k, light, 1, 1); } }
    } else if (kind === 'bolt') {
      if (f < 3) { let x = m; for (let y = 0; y < m; y += 5) { const n = Math.round((noise(y, f) - 0.5) * 12); for (const [w, col] of [[7, dark], [5, mid], [2, light]] as const) px(c, x - (w >> 1) + n, y, col, w, 6); x = m; } }
      disc(c, m, Math.round(size), f < 2 ? 'rgba(255,242,122,0.5)' : 'rgba(255,242,122,0.18)', size * 0.5);
    } else if (kind === 'roots') {
      for (let i = 0; i < 9; i++) { const a = i * 2.4; const d = size * Math.sqrt(i / 9); const [x, y] = [m + Math.round(Math.cos(a) * d), m + Math.round(Math.sin(a) * d)]; const h = [5, 14, 13, 6][f]!; for (let k = 0; k < h; k++) { px(c, x + Math.round(Math.sin(k * 0.5 + i) * 2), y - k, k > h - 4 ? light : dark, 3, 1); px(c, x + Math.round(Math.sin(k * 0.5 + i) * 2), y - k, mid, 1, 1); } }
    } else if (kind === 'tornado' || kind === 'storm') {
      const tall = kind === 'tornado' ? 9 : 5;
      for (let i = 0; i < tall; i++) { const w = kind === 'tornado' ? R * (0.25 + (i / tall) * 0.7) : R * (0.35 + (i / tall) * 0.65); const y = kind === 'tornado' ? m + 8 - i * 5 : m; for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 1.5 + f * 1.57 + i * 0.9; px(c, Math.round(m + Math.cos(a) * w), Math.round(y + Math.sin(a) * w * (kind === 'tornado' ? 0.32 : 0.8)), k < 8 ? dark : k > 30 ? light : mid, 2, 2); } }
    } else if (kind === 'quake' || kind === 'dust') {
      if (f < 3) disc(c, m, Math.round(size), 'rgba(199,154,74,0.22)');
      for (let i = 0; i < 9; i++) { let [x, y] = [m, m]; for (let k = 0; k < size; k += 3) { const a = (i / 9) * Math.PI * 2 + (noise(i, k) - 0.5) * 0.7; x += Math.cos(a) * 3; y += Math.sin(a) * 3; if (kind === 'quake') px(c, Math.round(x), Math.round(y), '#2a1a24', 2, 2); } const [w, up] = [[7, 6, 5, 3][f]!, [2, 9, 6, 1][f]!]; px(c, Math.round(x) - 1, Math.round(y) - up - 1, INK, w + 2, w + 2); px(c, Math.round(x), Math.round(y) - up, mid, w, w); px(c, Math.round(x), Math.round(y) - up, light, w, 2); }
    } else {
      // Fire, bells and smoke: a bursting ball with tongues.
      for (const [k, color] of [[1, dark], [0.8, mid], [0.5, light]] as const) if (!(f === 3 && k < 0.9)) for (let y = -m; y < m; y++) for (let x = -m; x < m; x++) { const a = Math.atan2(y, x); const edge = size * k * (0.86 + Math.sin(a * 7 + f * 2) * 0.1 + Math.sin(a * 13 + f) * 0.06); const d = Math.hypot(x, y); if (d < edge && d > size * [0, 0, 0.42, 0.72][f]!) px(c, m + x, m + y, color); }
    }
  });
}
/** Red: get out of here. The inside fills as the hit comes closer. */
export const warnArt = (r: number, mine: boolean): Canvas => { const R = Math.max(6, Math.round(r)); return canvas(R * 2 + 4, R * 2 + 4, (c) => { disc(c, R + 2, R, mine ? 'rgba(255,255,255,0.12)' : 'rgba(255,70,60,0.26)'); disc(c, R + 2, R, mine ? 'rgba(255,255,255,0.5)' : '#ff5a4a', R - 1.4); }); };
export const warnFill = (r: number): Canvas => { const R = Math.max(6, Math.round(r)); return canvas(R * 2 + 4, R * 2 + 4, (c) => disc(c, R + 2, R, 'rgba(255,90,60,0.38)')); };

export function shotArt(kind: string, r: number, f: number): Canvas {
  const [light, mid, dark] = TONES[kind] ?? TONES.word!;
  const p = new Painter(64, 64, kind === 'wave' || kind === 'blade' ? dark : INK);
  const ramp: Ramp = [light, mid, dark];
  if (kind === 'blade') { p.path([[26, 32 - r * 1.5], [34 + r * 0.3, 32 - r * 0.7], [36 + r * 0.5, 32], [34 + r * 0.3, 32 + r * 0.7], [26, 32 + r * 1.5]], 1.2, 1.2, ramp); p.path([[30, 32 - r * 0.8], [33 + r * 0.3, 32], [30, 32 + r * 0.8]], 1.8, 1.8, [light, light, mid]); }
  else if (kind === 'wave') { for (let i = -3; i <= 3; i++) { const y = 32 + (i * r) / 3.3; const x = 34 - Math.abs(i) * 2.2; p.limb([x - 10, y], [x, y], 2, 4.4, ramp); p.oval([x + 2, y + Math.sin(i + f * 1.6) * 1.5], 4, 4, [light, light, mid], false); } }
  else if (kind === 'dragon') { p.path([[4, 32 + Math.sin(f * 1.6) * 6], [16, 32 - Math.sin(f * 1.6) * 6], [28, 32 + Math.sin(f * 1.6) * 4], [40, 32]], 3, 8, ramp); p.oval([44, 32], 11, 9, ramp); p.poly([[50, 27], [62, 29], [62, 33], [50, 37]], ramp); p.dot(46, 27, INK, 3, 3); p.dot(46, 36, INK, 3, 3); p.path([[40, 25], [33, 19], [27, 18]], 1.8, 0.8, [light, light, mid]); p.path([[40, 39], [33, 45], [27, 46]], 1.8, 0.8, [light, light, mid]); }
  else if (kind === 'rock') { const a = f * 0.8; p.poly([0, 1, 2, 3, 4, 5].map((i) => [32 + Math.cos(a + i * 1.05) * r * (i % 2 ? 1 : 0.8), 32 + Math.sin(a + i * 1.05) * r * (i % 2 ? 0.9 : 1.05)]), ramp); }
  else { p.path([[32 - r * 2, 32 + Math.sin(f * 1.6) * 2], [32 - r, 32], [32, 32]], 1, r * 0.8, [mid, dark, dark]); p.oval([32, 32], r, r, ramp); p.oval([32 + r * 0.2, 32 - r * 0.2], r * 0.45, r * 0.45, ['#ffffff', light, light], false); }
  return p.canvas();
}
/** The sweep of a weapon, pointing right. */
export const slashArt = (big: boolean, [light, mid]: [string, string], f: number): Canvas => canvas(80, 80, (c) => {
  const R = big ? 37 : 25;
  for (let i = 0; i <= 60; i++) { const a = -1.25 + (i / 60) * 2.5; const w = Math.sin((i / 60) * Math.PI) * (big ? 11 : 7) * [0.8, 1, 0.5][f]!; if (f === 0 && i > 36) continue; if (f === 2 && i < 22) continue; for (let k = 0; k < w; k++) px(c, Math.round(40 + Math.cos(a) * (R - k)), Math.round(40 + Math.sin(a) * (R - k)), k < w * 0.4 ? light : mid); }
});
export const weaponArt = (icon: string, color: string): Canvas => {
  const p = new Painter(30, 30, INK);
  const metal: Ramp = ['#ffffff', color, color];
  const wood: Ramp = ['#b98a5a', '#85593a', '#523526'];
  if (icon === 'staff') { p.limb([4, 26], [20, 10], 1.3, 1.3, wood); p.oval([23, 7], 4, 4, metal); }
  else if (icon === 'hammer') { p.limb([5, 25], [20, 10], 1.4, 1.4, wood); p.poly([[15, 5], [21, 1], [29, 9], [25, 15]], metal); }
  else if (icon === 'fan') { p.poly([[8, 22], [8, 5], [18, 5], [25, 12], [25, 22]], metal); for (const [x, y] of [[9, 7], [16, 7], [22, 14]] as const) p.limb([8, 22], [x, y], 0.5, 0.5, wood, false); }
  else if (icon === 'dagger') { p.limb([7, 23], [11, 19], 1.4, 1.4, wood); p.poly([[10, 17], [21, 7], [13, 20]], metal); p.limb([8, 16], [14, 22], 1, 1, ['#fff0a8', '#ffd166', '#c98a2e']); }
  else { p.limb([4, 26], [8, 22], 1.5, 1.5, wood); p.limb([8, 22], [24, 6], 2, 1.2, metal); p.limb([6, 18], [12, 24], 1.1, 1.1, ['#fff0a8', '#ffd166', '#c98a2e']); }
  return p.canvas();
};
/** Pictures for the bag. */
export function iconArt(icon: string, color: string): Canvas {
  if (['sword', 'staff', 'hammer', 'fan', 'dagger'].includes(icon)) return weaponArt(icon, color);
  const p = new Painter(30, 30, INK);
  const n = parseInt(color.slice(1), 16);
  const shade = (k: number) => `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0')).join('')}`;
  const r: Ramp = [shade(1.25), color, shade(0.6)];
  const gold: Ramp = ['#fff0a8', '#ffd166', '#c98a2e'];
  if (['coat', 'mail', 'robe'].includes(icon)) {
    p.limb([8, 8], [4, 17], 3.4, 3, r); p.limb([22, 8], [26, 17], 3.4, 3, r);
    p.poly(icon === 'robe' ? [[8, 5], [22, 5], [25, 27], [5, 27]] : [[8, 5], [22, 5], [22, 25], [8, 25]], r); p.poly([[12, 4], [18, 4], [15, 10]], [INK, INK, INK], false);
    if (icon === 'mail') for (const y of [12, 16, 20]) for (const x of [10, 14, 18]) p.dot(x, y, shade(0.6), 3, 1); else p.limb([9, 18], [21, 18], 1, 1, gold, false);
  } else if (icon === 'boots') for (const x of [3, 15]) { p.limb([x + 5, 6], [x + 5, 20], 3.4, 3.2, r); p.limb([x + 5, 22], [x + 10, 23], 3.2, 2.6, r); p.dot(x + 2, 8, shade(1.3), 7, 2); }
  else {
    p.path([[7, 4], [10, 10], [15, 12], [20, 10], [23, 4]], 0.8, 0.8, gold);
    if (icon === 'bell') { p.poly([[10, 23], [12, 14], [15, 12], [18, 14], [20, 23]], r); p.oval([15, 25], 1.8, 1.8, gold); }
    else if (icon === 'leaf') for (const [x, y] of [[12, 16], [18, 16], [12, 22], [18, 22]] as const) p.oval([x, y], 3.4, 3.4, r);
    else { p.oval([15, 19], 7, 7, gold); p.oval([15, 19], 4.6, 4.6, r, false); }
  }
  return p.canvas();
}
export const signMark = (color: string): Canvas => canvas(8, 14, (c) => { px(c, 1, 0, INK, 6, 14); px(c, 2, 1, color, 4, 7); px(c, 2, 10, color, 4, 3); });
export const starsArt = (): Canvas => canvas(26, 9, (c) => { for (const [x, y] of [[2, 4], [11, 0], [20, 4]] as const) { px(c, x + 1, y, '#ffe08a', 1, 5); px(c, x - 1, y + 2, '#ffe08a', 5, 1); px(c, x + 1, y + 2, '#ffffff'); } });
export const muteArt = (): Canvas => canvas(13, 11, (c) => { px(c, 0, 0, INK, 13, 11); px(c, 2, 4, '#d08cff', 3, 3); px(c, 5, 2, '#d08cff', 2, 7); for (let i = 0; i < 4; i++) { px(c, 8 + i, 3 + i, '#ff7a6a'); px(c, 11 - i, 3 + i, '#ff7a6a'); } });
export const dotArt = (): Canvas => canvas(1, 1, (c) => px(c, 0, 0, '#ffffff'));
