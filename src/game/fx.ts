import { canvas, type Canvas } from './pixelArt';
import { Painter, type Pt, type Ramp } from './painter';

/** Flying things, warnings and flashes. All drawn in code. */
const FLAME: Ramp = ['#fff3b0', '#ffa63d', '#e2492c'];

function fireball(i: number) {
  const p = new Painter(34, 20, '#7d1c36');
  p.path([[22, 10], [13, 9 + (i % 2) * 2], [3, 8 + i * 2]] as Pt[], 6, 0.6, ['#ffa63d', '#e2492c', '#9c2320']);
  p.path([[23, 10], [15, 12 - i], [8, 13 - i * 2]] as Pt[], 5, 0.5, FLAME);
  p.oval([24, 10], 6, 6, ['#ffffff', '#ffe08a', '#ffa63d'], false);
  return p.canvas();
}
function boulder(size: number, spin: number) {
  const p = new Painter(size * 2 + 6, size * 2 + 6, '#1c1424');
  const c = size + 3;
  p.poly(Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * Math.PI * 2 + spin; const r = size * (0.86 + 0.14 * Math.sin(i * 2.6)); return [c + Math.cos(t) * r, c + Math.sin(t) * r] as Pt; }), ['#b3a595', '#857a78', '#544c5c']);
  p.dot(c + Math.cos(spin) * size * 0.4, c + Math.sin(spin) * size * 0.4, '#544c5c', 3, 1);
  p.dot(c - Math.cos(spin) * size * 0.5, c - Math.sin(spin) * size * 0.4, '#5c9e4a', 4, 2);
  return p.canvas();
}
function orb(i: number) {
  const p = new Painter(22, 22, '#1d0f33');
  p.oval([11, 11], 8 - i, 8 - i, ['#ff9ad0', '#c94aa0', '#8f3fa8']);
  p.oval([10.5, 10.5], 4, 4, ['#ffffff', '#ffe0f2', '#ff9ad0'], false);
  for (let k = 0; k < 4; k++) p.dot(11 + Math.cos(k * 1.57 + i * 0.7) * 9, 11 + Math.sin(k * 1.57 + i * 0.7) * 9, '#ffd7ee', 2, 2);
  return p.canvas();
}
const WAVES: Record<string, [ink: string, a: Ramp, b: Ramp]> = {
  stone: ['#3a2340', ['#e0b99a', '#a87468', '#633d54'], ['#b3a595', '#857a78', '#544c5c']],
  wind: ['#123a48', ['#e6fff4', '#8ff0d0', '#3aa99a'], ['#ffffff', '#c8ffe8', '#6fe3d6']],
  ice: ['#101a3c', ['#ffffff', '#a8f0ff', '#4fb8ea'], ['#ffffff', '#e4fbff', '#a8f0ff']],
  thorn: ['#12241c', ['#b8ee6a', '#5fae48', '#2c6b45'], ['#fff3a0', '#ffc53d', '#cf7f2a']],
  spark: ['#4a1620', ['#fff3b0', '#ffa63d', '#e2492c'], ['#ffffff', '#fff3b0', '#ffc53d']],
};
function wave(i: number, look: string) {
  const [ink, a, b] = WAVES[look]!;
  const p = new Painter(30, 24, ink);
  p.poly([[1, 24], [6, 14 - i], [12, 5 + i], [21, 1 + i * 2], [19, 9], [25, 13 + i], [29, 24]], a);
  p.poly([[7, 24], [12, 15 + i], [18, 11 - i], [20, 17], [24, 24]], b, false);
  p.dot(3 + i * 3, 8 - i * 2, a[0], 2, 2);
  p.dot(25, 4 + i * 2, a[1], 2, 2);
  return p.canvas();
}
function bolt(i: number) {
  return canvas(34, 158, (c) => {
    for (const [w, color] of [[9, '#8a4be0'], [5, '#8ffcff'], [2, '#ffffff']] as const) {
      c.fillStyle = color;
      let x = 17;
      for (let y = 0; y < 158; y += 2) {
        if (y % 14 === 0) x = 17 + Math.sin(y * 1.7 + i * 2.1) * 7;
        c.fillRect(Math.round(x + Math.sin(y * 0.9 + i) * 1.5 - w / 2), y, w, 2);
      }
    }
  });
}
const moonbeam = () => canvas(36, 158, (c) => {
  for (const [w, color] of [[34, 'rgba(255,127,196,0.35)'], [24, 'rgba(255,190,226,0.55)'], [12, 'rgba(255,255,255,0.85)']] as const) { c.fillStyle = color; c.fillRect(18 - w / 2, 0, w, 158); }
});
function icicle() {
  const p = new Painter(20, 44, '#101a3c');
  p.poly([[2, 2], [17, 1], [13, 22], [9, 43], [6, 24]], ['#ffffff', '#a8f0ff', '#4fb8ea']);
  p.limb([7, 6], [8, 24], 0.8, 0.5, ['#ffffff', '#ffffff', '#ffffff'], false);
  return p.canvas();
}
function seed(i: number) {
  const p = new Painter(20, 16, '#12241c');
  p.oval([11, 8], 7, 5, ['#fff3a0', '#ffc53d', '#cf7f2a']);
  for (const y of [2, 13]) p.dot(8 + i * 4, y, '#b8ee6a', 2, 2);
  p.dot(1, 7 + i, '#b8ee6a', 4, 1);
  return p.canvas();
}
function root() {
  const p = new Painter(40, 52, '#12241c');
  for (const [x, top] of [[10, 20], [30, 16], [20, 4]] as const) p.path([[x, 54], [x + 3, 36], [x - 2, 24 + top * 0.3], [x + 1, top]], 5, 0.8, ['#c08a5c', '#855638', '#523329']);
  for (const [x, y] of [[15, 30], [24, 22], [28, 38]] as const) p.poly([[x - 2, y + 2], [x + 5, y - 5], [x + 3, y + 3]], ['#fff3a0', '#ffc53d', '#cf7f2a']);
  return p.canvas();
}
function bomb(i: number) {
  const p = new Painter(26, 30, '#1d1420');
  p.path([[15, 9], [18, 5], [22, 4]], 1.2, 1, ['#c08a5c', '#855638', '#523329']);
  p.oval([13, 18], 9, 9, ['#8c97ab', '#4a5268', '#2a2d40']);
  p.dot(8, 13, '#dfe6ee', 3, 3);
  p.oval([22, 4], 2 + i, 2 + i, ['#ffffff', '#ffe08a', '#ff6a3d'], false);
  return p.canvas();
}
/** The Fire Shield around Blaze. */
const aura = (i: number) => canvas(56, 64, (c) => {
  for (let k = 0; k < 90; k++) {
    const t = (k / 90) * Math.PI * 2;
    const r = 1 + 0.06 * Math.sin(t * 7 + i * Math.PI);
    const [x, y] = [28 + Math.cos(t) * 25 * r, 32 + Math.sin(t) * 29 * r];
    c.fillStyle = k % 3 ? '#ffa63d' : '#fff3b0'; c.fillRect(Math.round(x), Math.round(y), 2, 2);
    if (k % 4 === i) { c.fillStyle = '#e2492c'; c.fillRect(Math.round(x), Math.round(y) - 3, 1, 3); }
  }
  c.fillStyle = 'rgba(255,166,61,0.14)'; c.beginPath(); c.ellipse(28, 32, 24, 28, 0, 0, Math.PI * 2); c.fill();
});
const marker = (i: number) => canvas(34, 9, (c) => {
  c.fillStyle = i ? '#ffd1c4' : '#ff4b3d';
  for (let x = 0; x < 34; x++) {
    const h = Math.round(4 * Math.sqrt(Math.max(0, 1 - ((x - 16.5) / 17) ** 2)));
    c.fillRect(x, 4 - h, 1, 2); c.fillRect(x, 4 + h - 1, 1, 2);
    if (x % 3 === i) c.fillRect(x, 4, 1, 1);
  }
});
/** A crescent that follows a swing. */
function slash(i: number, colors: [string, string, string]) {
  return canvas(40, 40, (c) => {
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
      const outer = Math.hypot(x - 14, y - 20);
      const inner = Math.hypot(x - 8 + i * 2, y - 20);
      const angle = Math.atan2(y - 20, x - 14);
      if (outer > 19 || inner < 19.5 + i * 1.6 || Math.abs(angle) > 1.35) continue;
      c.fillStyle = outer > 17.4 ? colors[0] : outer > 15 ? colors[1] : colors[2];
      c.fillRect(x, y, 1, 1);
    }
  });
}
function impact(i: number, colors: [string, string]) {
  return canvas(40, 40, (c) => {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      const [from, to] = [i * 6, 8 + i * 5 + (k % 2) * 5];
      for (let r = from; r < to; r++) {
        const w = Math.max(1, Math.round((1 - (r - from) / (to - from)) * (4 - i)));
        c.fillStyle = r - from < 3 ? colors[0] : colors[1];
        c.fillRect(Math.round(20 + Math.cos(a) * r - w / 2), Math.round(20 + Math.sin(a) * r - w / 2), w, w);
      }
    }
  });
}
const shield = () => canvas(22, 60, (c) => {
  for (let y = 0; y < 60; y++) {
    const x = Math.round(16 * Math.sqrt(Math.max(0, 1 - ((y - 30) / 30) ** 2)));
    c.fillStyle = '#ffffff'; c.fillRect(x + 1, y, 1, 1);
    c.fillStyle = '#8fd3ff'; c.fillRect(x - 1, y, 2, 1);
    c.fillStyle = 'rgba(143,211,255,0.35)'; c.fillRect(Math.max(0, x - 6), y, 5, 1);
  }
});
const stars = (i: number) => canvas(44, 14, (c) => {
  for (let k = 0; k < 4; k++) {
    const t = (k / 4) * Math.PI * 2 + i * 0.52;
    const [x, y] = [Math.round(21 + Math.cos(t) * 17), Math.round(6 + Math.sin(t) * 4)];
    c.fillStyle = '#1a1030'; c.fillRect(x - 1, y - 2, 5, 7); c.fillRect(x - 2, y - 1, 7, 5);
    c.fillStyle = '#ffe066'; c.fillRect(x, y - 1, 3, 5); c.fillRect(x - 1, y, 5, 3);
    c.fillStyle = '#ffffff'; c.fillRect(x + 1, y + 1, 1, 1);
  }
});
/** The Ultimate: a bird of fire. */
function phoenix(i: number) {
  const p = new Painter(130, 90, '#7d1c36');
  const flap = [0, -10, -18, -8][i]!;
  const RED: Ramp = ['#ffa63d', '#e2492c', '#9c2320'];
  const wing = (dy: number, far: boolean) => {
    const root: Pt = [70, 44];
    for (let k = 0; k < 5; k++) {
      const tip: Pt = [44 - k * 7 + (far ? 14 : 0), 44 + dy * (1.5 - k * 0.22) + (dy < 0 ? -10 : 12) + k * 3];
      p.path([root, [root[0] * 0.5 + tip[0] * 0.5 + 6, root[1] * 0.5 + tip[1] * 0.5 + (dy < 0 ? -5 : 5)], tip], 5, 1, far ? RED : k % 2 ? FLAME : RED);
    }
  };
  wing(flap - 6, true);
  for (let k = 0; k < 4; k++) p.path([[62, 46], [36, 46 + (k - 1.5) * 6 + (i % 2) * 2], [6 + k * 4, 44 + (k - 1.5) * 12 - (i % 2) * 3]], 4, 0.6, k % 2 ? FLAME : RED);
  p.path([[56, 47], [76, 45], [92, 38], [100, 34]], 9, 5, FLAME);
  p.oval([102, 33], 7, 6, ['#ffffff', '#ffe08a', '#ffa63d']);
  p.poly([[108, 30], [118, 34], [107, 37]], ['#ffd166', '#d99a3a', '#a85a2a']);
  p.path([[99, 28], [92, 20], [84, 17]], 2.2, 0.6, FLAME);
  p.path([[102, 27], [98, 17], [92, 11]], 2, 0.6, RED);
  p.dot(103, 31, '#7d1c36', 3, 2);
  wing(-flap - 24, false);
  return p.canvas();
}
const speedLines = () => canvas(320, 60, (c) => {
  c.fillStyle = '#5c1530'; c.fillRect(0, 0, 320, 60);
  for (let i = 0; i < 60; i++) { c.fillStyle = ['#9c2320', '#e2492c', '#ffa63d', '#7d1c36'][i % 4]!; c.fillRect((i * 53) % 320, (i * 23) % 60, 30 + ((i * 17) % 80), 1 + (i % 2)); }
  c.fillStyle = '#ffe08a'; c.fillRect(0, 0, 320, 2); c.fillRect(0, 58, 320, 2);
});

/** Texture name to frames. */
export const effects = (): Record<string, Canvas[]> => ({
  fireball: [0, 1, 2].map(fireball),
  rock: [0, 1, 2, 3].map((i) => boulder(8, i * 0.4)),
  boulder: [0, 1].map((i) => boulder(13, i * 0.5)),
  orb: [0, 1].map(orb),
  ...Object.fromEntries(Object.keys(WAVES).map((look) => [`wave-${look}`, [0, 1, 2].map((i) => wave(i, look))])),
  icicle: [icicle()],
  seed: [0, 1].map(seed),
  root: [root()],
  bomb: [0, 1].map(bomb),
  aura: [0, 1].map(aura),
  bolt: [0, 1, 2].map(bolt),
  moonbeam: [moonbeam()],
  marker: [0, 1].map(marker),
  slash: [0, 1, 2].map((i) => slash(i, ['#ffffff', '#ffe08a', '#ff8a3d'])),
  'slash-boss': [0, 1, 2].map((i) => slash(i, ['#ffffff', '#c9b6ff', '#8a4be0'])),
  impact: [0, 1, 2].map((i) => impact(i, ['#ffffff', '#ffd166'])),
  'impact-hurt': [0, 1, 2].map((i) => impact(i, ['#ffffff', '#ff6b5a'])),
  shield: [shield()],
  stars: [0, 1, 2].map(stars),
  phoenix: [0, 1, 2, 3].map(phoenix),
  lines: [speedLines()],
});
