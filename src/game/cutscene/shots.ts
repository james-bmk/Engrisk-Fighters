import { canvas, glow, VIEW_H, VIEW_W, type Canvas } from '../pixelArt';
import { noise } from '../stages';
import { FIGURE, heroBack, heroFigure, hushMask, kaiBust, kaiFigure, POSES, RUN, villager, VILLAGERS } from './cast';

/** What a scene needs to draw one moment. Everything moves from `t`, so a scene can be drawn at any time. */
export interface Moment {
  c: CanvasRenderingContext2D;
  /** Seconds since the shot began. */
  t: number;
  /** Seconds since the last line of the shot ended, or -1. */
  tail: number;
  line: number;
  lineT: number;
  /** The player asked the system for less motion: no shaking and no flash. */
  calm: boolean;
}
type Scene = (m: Moment) => void;
type C = CanvasRenderingContext2D;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (v: number) => v * v * (3 - 2 * v);
const mix = (a: number, b: number, v: number) => a + (b - a) * v;
const cache = new Map<string, Canvas>();
function once(key: string, make: () => Canvas): Canvas {
  let made = cache.get(key);
  if (!made) cache.set(key, (made = make()));
  return made;
}
const px = (c: C, x: number, y: number, color: string, w = 1, h = 1) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const image = (c: C, art: Canvas, x: number, y: number, flip = false) => {
  if (!flip) return c.drawImage(art, Math.round(x), Math.round(y));
  c.save();
  c.translate(Math.round(x) + art.width, Math.round(y));
  c.scale(-1, 1);
  c.drawImage(art, 0, 0);
  c.restore();
};
type Rgb = [number, number, number];
function shine(c: C, x: number, y: number, r: number, color: Rgb, alpha = 1) {
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp(alpha);
  c.drawImage(once(`glow-${r}-${color}`, () => glow(r, color)), Math.round(x - r), Math.round(y - r));
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
}
function veil(c: C, color: string, alpha: number) {
  c.globalAlpha = clamp(alpha);
  px(c, -9, -40, color, VIEW_W + 18, VIEW_H + 80);
  c.globalAlpha = 1;
}
function shake(c: C, m: Moment, size: number) {
  if (m.calm || size <= 0) return;
  c.translate(Math.round(Math.sin(m.t * 61) * size), Math.round(Math.cos(m.t * 53) * size));
}
/** A figure drawn with its feet at x, y. */
const figure = (c: C, art: Canvas, x: number, y: number, flip = false) =>
  image(c, art, flip ? x - (FIGURE.w - FIGURE.anchor[0]) : x - FIGURE.anchor[0], y - FIGURE.anchor[1], flip);

/* ---- The village, seen from the square. ---- */
const WIDE = 384;
const GROUND = 140;
const HOUSES = [[-8, 62, 46, '#a84a52'], [60, 48, 38, '#3f7f98'], [114, 54, 44, '#a8743f'], [216, 50, 40, '#6a5aa8'], [270, 60, 48, '#a84a52'], [334, 60, 42, '#3f7f98']] as const;
const LAMPS = [30, 78, 126, 174, 222, 270, 318, 366];

const NIGHT = ['#0e0f33', '#15164a', '#231c60', '#3a2674', '#5a3280', '#7d4282', '#a4567c'];
const DEAD = ['#07091c', '#0a0d26', '#0e1230', '#131839', '#191e42', '#1f244a', '#252a50'];

function dither(c: C, colors: string[], bottom: number, width: number) {
  const band = bottom / colors.length;
  colors.forEach((color, i) => {
    px(c, 0, i * band, color, width, band + 1);
    if (i) for (let x = 0; x < width; x += 2) { px(c, x + (i % 2), i * band - 1, color); if (x % 4 === 0) px(c, x + 1, i * band - 3, color); }
  });
}
function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(clamp(v * f, 0, 255))).join(',')})`;
}

/** The bell tower. The mark on it is the one on the mask. */
function tower(c: C, x: number, lit: boolean) {
  const f = lit ? 1 : 0.42;
  const stone = shade('#6b5f94', f);
  px(c, x - 1, 48, '#120c2c', 32, GROUND - 48);
  px(c, x, 49, stone, 30, GROUND - 49);
  px(c, x, 49, shade('#8f82bb', f), 5, GROUND - 49);
  px(c, x + 23, 49, shade('#453c6c', f), 7, GROUND - 49);
  for (let y = 78; y < GROUND; y += 6) for (let i = 0; i < 30; i += 10) px(c, x + i + ((y / 6) % 2) * 5, y, shade('#4d4378', f), 6, 1);
  px(c, x + 5, 54, '#120c2c', 20, 20);
  px(c, x + 14, 54, shade('#8a6336', f), 2, 4);
  px(c, x + 11, 58, shade('#ffd166', f), 8, 7); px(c, x + 9, 64, shade('#ffd166', f), 12, 3); px(c, x + 11, 58, shade('#fff0b0', f), 2, 6); px(c, x + 14, 67, shade('#c98a2e', f), 2, 2);
  px(c, x - 3, 74, '#120c2c', 36, 4); px(c, x - 2, 75, shade('#a89bd0', f), 34, 2);
  for (let r = 0; r < 20; r++) { const w = 38 - r * 1.9; px(c, x + 15 - w / 2 - 1, 48 - r, '#120c2c', w + 2); px(c, x + 15 - w / 2, 48 - r, shade(r % 4 === 0 ? '#5a3f8c' : '#7a5ab8', f), w); }
  px(c, x + 14, 22, shade('#ffd166', f), 2, 7);
  c.strokeStyle = shade('#ffd98a', f); c.beginPath(); c.arc(x + 15, 92, 6.5, 0, 7); c.stroke();
  px(c, x + 13, 89, shade('#ffd98a', f), 4, 4); px(c, x + 12, 93, shade('#ffd98a', f), 6);
}

function house(c: C, x: number, w: number, h: number, roof: string, lit: boolean, seed: number) {
  const f = lit ? 1 : 0.4;
  const y = GROUND - h;
  px(c, x - 1, y, '#120c2c', w + 2, h);
  px(c, x, y, shade('#d9b48c', f * 0.78), w, h);
  px(c, x, y, shade('#8f6a70', f), w, 5);
  px(c, x + w - 6, y, shade('#a37a78', f), 6, h);
  for (const bx of [0, w / 2 - 1, w - 3]) px(c, x + bx, y, shade('#5a3440', f), 3, h);
  px(c, x, y + h / 2, shade('#5a3440', f), w, 2);
  for (let r = 0; r < 20; r++) {
    const inset = r * 0.8;
    px(c, x - 7 + inset, y - r, '#120c2c', w + 14 - inset * 2);
    px(c, x - 6 + inset, y - r, shade(roof, f * (r % 4 === 0 ? 0.66 : r > 14 ? 1.22 : 1)), w + 12 - inset * 2);
    if (r % 4 === 2) for (let i = (r % 8) + 2; i < w + 8 - inset * 2; i += 7) px(c, x - 6 + inset + i, y - r, shade(roof, f * 0.7), 1, 2);
  }
  const windows: [number, number][] = [[w * 0.26, 9], [w * 0.74, 9], [w * 0.26, h / 2 + 7]];
  windows.forEach(([wx, wy], i) => {
    const on = lit && noise(seed, i) > 0.18;
    px(c, x + wx - 5, y + wy - 1, '#2a1838', 10, 11);
    px(c, x + wx - 4, y + wy, on ? '#ffb84d' : lit ? '#3a3266' : '#0d1128', 8, 9);
    if (on) px(c, x + wx - 4, y + wy, '#ffe9a0', 8, 3);
    px(c, x + wx, y + wy, '#2a1838', 1, 9); px(c, x + wx - 4, y + wy + 4, '#2a1838', 8);
    if (on) shine(c, x + wx, y + wy + 5, 13, [150, 80, 30]);
  });
  px(c, x + w * 0.74 - 5, GROUND - 17, '#2a1838', 11, 17); px(c, x + w * 0.74 - 4, GROUND - 16, shade('#7a4a3a', f), 9, 16); px(c, x + w * 0.74 + 2, GROUND - 9, shade('#ffd166', f), 2, 2);
}

const village = (lit: boolean, open = false) => once(`village-${lit}-${open}`, () => canvas(WIDE, VIEW_H, (c) => {
  // `open` leaves the sky empty, so something else can happen up there.
  if (!open) dither(c, lit ? NIGHT : DEAD, 132, WIDE);
  for (let i = 0; i < (open ? 0 : 80); i++) px(c, noise(i, 1) * WIDE, noise(i, 2) * 72, lit ? (i % 5 ? '#a79fe0' : '#ffffff') : '#30365e');
  if (lit) {
    c.fillStyle = '#fff3d0'; c.beginPath(); c.arc(300, 30, 13, 0, 7); c.fill();
    c.fillStyle = '#e8d3a8'; c.beginPath(); c.arc(304, 27, 3, 0, 7); c.arc(296, 34, 2, 0, 7); c.fill();
    shine(c, 300, 30, 34, [90, 80, 70]);
  }
  for (const [color, base, height, seed] of [[lit ? '#3f2a6e' : '#10142f', 128, 60, 2], [lit ? '#2c1f58' : '#0c1028', 138, 42, 5]] as const) {
    for (let x = 0; x < WIDE; x++) { const h = height * (0.55 + 0.28 * Math.sin(x * 0.028 + seed) + 0.12 * Math.sin(x * 0.09 + seed)); px(c, x, base - h, color, 1, h + 12); }
  }
  HOUSES.forEach(([x, w, h, roof], i) => house(c, x, w, h, roof, lit, i + 3));
  tower(c, 176, lit);
  // Two strings of small lanterns between the roofs.
  for (const [x0, y0] of [[0, 78], [206, 78]] as const) for (let i = 0; i <= 178; i++) {
    const y = y0 + Math.sin((i / 178) * Math.PI) * 15;
    px(c, x0 + i, y, '#120c2c');
    if (i % 18 === 9) { const k = Math.floor(i / 18) % 3; px(c, x0 + i - 2, y + 1, shade(['#e0503c', '#4fb8a8', '#e8a83c'][k]!, lit ? 1 : 0.35), 5, 6); px(c, x0 + i - 1, y + 2, lit ? '#fff0b0' : '#1d2040', 3, 3); if (lit) shine(c, x0 + i, y + 4, 10, [130, 80, 40]); }
  }
  // The square.
  px(c, 0, GROUND, '#120c2c', WIDE, 40);
  for (let row = 0, y = GROUND + 1; y < VIEW_H; row++, y += 4 + row) {
    const h = 3 + row;
    for (let x = -((row % 2) * 9); x < WIDE; x += 18) {
      const n = noise(x, y);
      const f = (lit ? 1 : 0.36) * (1 - row * 0.05);
      px(c, x, y, shade(n > 0.6 ? '#86699a' : n > 0.3 ? '#775c90' : '#694f84', f), 17, h);
      px(c, x, y, shade('#a888b4', f), 17);
    }
  }
  for (const x of LAMPS) {
    px(c, x - 1, GROUND - 26, '#2a1838', 3, 30); px(c, x - 5, GROUND - 36, '#120c2c', 11, 13); px(c, x - 4, GROUND - 35, lit ? '#ff9b3d' : '#1b1f40', 9, 11); if (lit) px(c, x - 2, GROUND - 33, '#fff0b0', 5, 7);
    px(c, x - 6, GROUND - 38, '#5a2a4d', 13, 3);
    if (lit) { shine(c, x, GROUND - 30, 28, [150, 80, 30]); shine(c, x, GROUND + 8, 24, [70, 34, 14]); }
  }
}));

interface Person { x: number; y: number; who: number; up: boolean; flip: boolean }
const CROWD: Person[] = Array.from({ length: 17 }, (_, i) => ({ x: 14 + i * 22 + noise(i, 7) * 8, y: i % 3 === 0 ? 172 : i % 3 === 1 ? 160 : 151, who: i % VILLAGERS.length, up: i % 2 === 0, flip: i % 4 > 1 })).sort((a, b) => a.y - b.y);
const person = (who: number, o: Parameters<typeof villager>[1] = {}) => once(`villager-${who}-${o.up}-${o.sing}-${o.silenced}`, () => villager(VILLAGERS[who]!, o));
function crowd(c: C, t: number, o: { still?: boolean; silenced?: boolean } = {}) {
  CROWD.forEach((p, i) => {
    const beat = t * 4 + i * 1.7;
    const hop = o.still ? 0 : Math.max(0, Math.sin(beat)) * 4;
    c.globalAlpha = 0.35; px(c, p.x + 2, p.y - 1, '#0a0618', 12, 2); c.globalAlpha = 1;
    image(c, person(p.who, { up: p.up && !o.silenced && Math.sin(beat) > -0.5, sing: !o.silenced && Math.sin(beat * 0.5 + i) > -0.2, silenced: o.silenced }), p.x, p.y - 19 - hop, p.flip);
  });
}
const FIRE: Rgb[] = [[255, 200, 90], [255, 110, 140], [120, 230, 255], [180, 255, 150], [220, 150, 255]];
function fireworks(c: C, t: number, scroll: number) {
  for (let i = 0; i < 40; i++) {
    const age = t - i * 0.55 + 1;
    if (age < 0 || age > 2) continue;
    const [x, y] = [40 + noise(i, 21) * 300 - scroll, 16 + noise(i, 22) * 34];
    const [r, g, b] = FIRE[i % 5]!;
    if (age < 0.5) { px(c, x, mix(120, y, ease(age / 0.5)), '#ffe9a0', 1, 4); continue; }
    const grow = 1 - (1 - (age - 0.5) / 1.5) ** 3;
    if (age < 0.8) shine(c, x, y, 34, [r * 0.5, g * 0.5, b * 0.5].map(Math.round) as Rgb, 1 - (age - 0.5) / 0.3);
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * Math.PI * 2;
      const d = (k % 2 ? 26 : 17) * grow;
      if (age > 1.5 && (k + Math.floor(t * 12)) % 2) continue;
      px(c, x + Math.cos(a) * d, y + Math.sin(a) * d + grow * grow * 6, age > 1.2 ? `rgb(${r * 0.7},${g * 0.7},${b * 0.7})` : `rgb(${r},${g},${b})`, k % 2 ? 1 : 2, k % 2 ? 1 : 2);
    }
  }
}
function note(c: C, x: number, y: number, color: string) {
  px(c, x + 2, y, color, 1, 6); px(c, x, y + 5, color, 3, 2); px(c, x + 3, y, color, 2, 1); px(c, x + 4, y + 1, color, 1, 2);
}
function notes(c: C, t: number, scroll: number, falling = 0) {
  if (falling >= 1) return;
  c.globalAlpha = 1 - falling;
  for (let i = 0; i < 16; i++) {
    const life = (t * 0.32 + noise(i, 31)) % 1;
    note(c, 10 + i * 24 - scroll + Math.sin(t * 2 + i) * 4, mix(136, 70, life) + falling * falling * 50, ['#ffe08a', '#8fe8d0', '#ffb0c0', '#cdb8ff'][i % 4]!);
  }
  c.globalAlpha = 1;
}

const festival: Scene = ({ c, t }) => {
  c.translate(0, -10); // room for the text below
  const scroll = Math.min(56, t * 6);
  image(c, village(true), -scroll, 0);
  fireworks(c, t, scroll);
  c.save(); c.translate(-Math.round(scroll), 0); crowd(c, t); c.restore();
  notes(c, t, scroll);
};

const friends: Scene = ({ c, t, line, lineT }) => {
  c.drawImage(once('friends', () => canvas(VIEW_W, VIEW_H, (b) => {
    dither(b, ['#1b1748', '#2b1f62', '#472a78', '#6e3a80', '#98507c', '#c06c72'], VIEW_H, VIEW_W);
    // Festival lights out of focus.
    for (let i = 0; i < 46; i++) {
      const [x, y, r] = [noise(i, 51) * VIEW_W, 20 + noise(i, 52) * 150, 4 + Math.floor(noise(i, 53) * 11)];
      b.globalAlpha = 0.16 + noise(i, 54) * 0.25; b.fillStyle = ['#ffb84d', '#ff7a5c', '#ffe9a0', '#7fd8d0'][i % 4]!;
      b.beginPath(); b.arc(Math.round(x), Math.round(y), r, 0, 7); b.fill();
    }
    b.globalAlpha = 1;
  })), 0, 0);
  for (let i = 0; i < 12; i++) shine(c, noise(i, 61) * VIEW_W, 20 + noise(i, 62) * 90, 22, [120, 70, 40], 0.4 + Math.sin(t * 2 + i) * 0.3);
  const talking = lineT < 1.3 && Math.floor(lineT * 9) % 2 === 0;
  const laugh = line >= 1 ? true : talking;
  const blink = t % 3.2 > 3.05;
  const kai = once(`kai-${laugh}-${blink}`, () => kaiBust(laugh ? 'laugh' : 'smile', blink));
  image(c, kai, 150 - ease(span(t, 0, 0.7)) * 12 + 12, 34 + Math.round(Math.sin(t * 2.4) * 1.4) - (line >= 1 ? Math.abs(Math.sin(t * 6)) * 3 : 0));
  shine(c, 226, 60, 60, [60, 30, 10]);
  image(c, once('hero-back', heroBack), -6, 66 + Math.round(Math.sin(t * 1.7) * 1));
  if (line >= 1) for (let i = 0; i < 7; i++) { const life = (t * 0.45 + i / 7) % 1; c.globalAlpha = 1 - life; note(c, 196 - life * 70 + Math.sin(t * 3 + i * 2) * 6, 104 - life * 90, ['#ffe08a', '#8fe8d0', '#ffb0c0'][i % 3]!); c.globalAlpha = 1; }
};

const silence: Scene = ({ c, t }) => {
  c.translate(0, -10);
  const scroll = 56;
  const stop = Math.min(t, 0.9);
  image(c, village(true), -scroll, 0);
  // The dark moves through the village, one lantern after another.
  const edge = Math.floor(span(t, 1.5, 3.6) * 9) * 48;
  c.save(); c.beginPath(); c.rect(0, 0, edge, VIEW_H); c.clip(); image(c, village(false), -scroll, 0); c.restore();
  if (t < 1.6) fireworks(c, 9 + stop, scroll);
  c.save(); c.translate(-scroll, 0); crowd(c, stop, { still: t > 0.9 }); c.restore();
  if (edge > 0) { c.save(); c.beginPath(); c.rect(0, GROUND, edge, 40); c.clip(); c.globalAlpha = 0.55; px(c, 0, GROUND, '#0a0c24', VIEW_W, 40); c.restore(); }
  notes(c, stop, scroll, span(t, 0.9, 1.7));
};

/** Letters and sounds, stolen and drifting. They are drawn in the pixel font of the logo. */
function letter(c: C, ch: string, x: number, y: number, color: string, alpha = 1) {
  c.globalAlpha = clamp(alpha);
  c.font = "8px 'Press Start 2P'";
  c.textBaseline = 'top';
  c.fillStyle = '#0a0618'; c.fillText(ch, Math.round(x) + 1, Math.round(y) + 1);
  c.fillStyle = color; c.fillText(ch, Math.round(x), Math.round(y));
  c.globalAlpha = 1;
}
const RIFT = Array.from({ length: 25 }, (_, i) => ({ x: 34 + i * 10.5, y: 54 + Math.sin(i * 0.55) * 9 + (noise(i, 71) - 0.5) * 12, w: Math.sin((i / 24) * Math.PI) ** 0.7 * (0.75 + noise(i, 72) * 0.5) }));
function rift(c: C, t: number, open: number, y = 0) {
  if (open <= 0) return;
  shine(c, 160, 44 + y, 120, [70, 24, 120], open);
  shine(c, 160, 44 + y, 60, [90, 40, 150], open * (0.8 + Math.sin(t * 5) * 0.2));
  const reach = span(open, 0, 0.35);
  const tall = 2 + span(open, 0.25, 1) * 28;
  for (const [grow, color] of [[4, '#5a1fa0'], [2, '#d08cff'], [0, '#05020f']] as const) {
    c.fillStyle = color; c.beginPath();
    const part = RIFT.filter((p) => Math.abs(p.x - 160) <= reach * 130);
    part.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](Math.round(p.x), Math.round(p.y + y - p.w * tall * (0.9 + Math.sin(t * 2 + i) * 0.08) - grow)));
    [...part].reverse().forEach((p, i) => c.lineTo(Math.round(p.x), Math.round(p.y + y + p.w * tall * (0.7 + Math.sin(t * 1.7 + i * 2) * 0.08) + grow)));
    c.closePath(); c.fill();
  }
}
/** A long arm of shadow from one point to another. */
function tendril(c: C, t: number, from: [number, number], to: [number, number], width: number, seed: number, sway = 9) {
  const n = 46;
  const at = (i: number): [number, number, number] => {
    const k = i / n;
    const s = Math.sin(k * 5 + t * 2.2 + seed) * sway * Math.sin(k * Math.PI);
    return [mix(from[0], to[0], k) + s, mix(from[1], to[1], k) + s * 0.45, Math.max(1.5, width * (1 - k * 0.82))];
  };
  for (const [grow, color] of [[1, '#6a3ab0'], [0, '#0d0720']] as const) for (let i = 0; i <= n; i++) { const [x, y, w] = at(i); c.fillStyle = color; c.beginPath(); c.arc(Math.round(x), Math.round(y), w / 2 + grow, 0, 7); c.fill(); }
  for (let i = 2; i < n; i += 5) { const [x, y, w] = at(i); px(c, x - w / 4, y - w / 4, '#33205e', Math.max(1, w / 4), 1); }
}
function claw(c: C, x: number, y: number, close: number) {
  for (let i = 0; i < 4; i++) {
    const a = mix(0.1 + i * 0.75, 0.5 + i * 0.5, close);
    for (const [grow, color] of [[1, '#6a3ab0'], [0, '#0d0720']] as const) for (let k = 0; k < 12; k++) {
      const bend = a + k * 0.05 * (1 + close * 2);
      c.fillStyle = color; c.beginPath(); c.arc(Math.round(x + Math.cos(bend) * k * 1.7), Math.round(y + Math.sin(bend) * k * 1.7), (12 - k) / 4.5 + grow, 0, 7); c.fill();
    }
  }
  c.fillStyle = '#0d0720'; c.beginPath(); c.arc(Math.round(x), Math.round(y), 5, 0, 7); c.fill();
}
const skyArt = () => once('sky', () => canvas(VIEW_W, 260, (c) => {
  dither(c, ['#05061a', '#070922', '#0b0d2c', '#110f38', '#1a1346', '#241850', '#2a1e54'], 200, VIEW_W);
  for (let i = 0; i < 70; i++) px(c, noise(i, 81) * VIEW_W, noise(i, 82) * 150, i % 4 ? '#3d3c74' : '#8a86c8');
}));

const sky: Scene = (m) => {
  const { c, t } = m;
  const tilt = ease(span(t, 0, 1.4)) * 78;
  c.drawImage(skyArt(), 0, 0);
  const open = span(t, 1.5, 3.4);
  shake(c, m, t > 1.5 && t < 3.2 ? 1.6 : 0);
  rift(c, t, open);
  // Two eyes wake inside.
  const eyes = span(t, 3.3, 3.7);
  if (eyes > 0) for (const s of [-1, 1]) { shine(c, 160 + s * 24, 50, 22, [150, 60, 220], eyes); for (let i = 0; i < 14; i++) px(c, 160 + s * (12 + i * 1.6), 54 - i * 0.55 - eyes * 2, '#f4d8ff', 2, 1 + eyes * 3 * Math.sin((i / 13) * Math.PI)); }
  image(c, village(false, true), -56, tilt);
  c.save(); c.translate(-56, Math.round(tilt)); crowd(c, 0.9, { still: true }); c.restore();
  if (!m.calm && t > 1.5 && t < 1.7) veil(c, '#e8d0ff', 0.55 * (1 - (t - 1.5) / 0.2));
};

const HUSHSKY = () => once('hush-sky', () => canvas(VIEW_W, VIEW_H, (c) => {
  dither(c, ['#0a0518', '#120926', '#1d0f38', '#2b154c', '#3b1c60', '#4c2472'], VIEW_H, VIEW_W);
  for (let i = 0; i < 40; i++) { const y = noise(i, 91) * 150; px(c, noise(i, 92) * 300, y, '#3b1c60', 20 + noise(i, 93) * 50, 1); }
}));
const STOLEN = 'HELLOSINGLAUGHNAMEFRIENDHELPSTORYYESNOMUM';
function drift(c: C, t: number, cx: number, cy: number, n: number, alpha = 1) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + t * (0.25 + (i % 3) * 0.08);
    const d = 74 + (i % 5) * 17;
    letter(c, STOLEN[i % STOLEN.length]!, cx + Math.cos(a) * d * 1.25, cy + Math.sin(a) * d * 0.62, i % 3 ? '#a77be0' : '#f0d8ff', alpha * (0.45 + 0.5 * Math.sin(t * 1.5 + i) ** 2));
  }
}
const hush: Scene = (m) => {
  const { c, t, line } = m;
  c.drawImage(HUSHSKY(), 0, 0);
  const come = 1 - (1 - span(t, 0, 1.6)) ** 3;
  const y = mix(-120, -2, come) + Math.sin(t * 1.3) * 2;
  shine(c, 160, 80, 120, [80, 30, 130], 0.7 + Math.sin(t * 2) * 0.2);
  shake(c, m, line === 0 && m.lineT < 0.7 ? 1.4 : 0);
  for (let i = 0; i < 9; i++) { const s = i - 4; tendril(c, t, [160 + s * 13, y + 66 + Math.abs(s) * 2], [160 + s * 46, 196 - Math.abs(s) * 10], 24, i * 1.9, 14); }
  image(c, once('mask', () => hushMask(1)), 95, y);
  const pulse = 0.55 + Math.sin(t * 3) * 0.25 + (line === 0 && m.lineT < 1 ? 0.4 : 0);
  for (const s of [-1, 1]) shine(c, 160 + s * 20, y + 70, 20, [170, 70, 240], pulse);
  drift(c, t, 160, 78, 22, come);
  // Roofs below show how big he is.
  for (let i = 0; i < 12; i++) { const [x, h] = [i * 29 - 8, 8 + noise(i, 95) * 12]; px(c, x, 180 - h, '#07040f', 24, h); for (let r = 0; r < 8; r++) px(c, x - 3 + r * 1.6, 180 - h - r, '#07040f', 30 - r * 3.2); }
};

const WORDS = [['HELP!', 42, 0.3], ['MUM!', 112, 0.9], ['RUN!', 176, 1.5], ['NO!', 246, 2.1]] as const;
const steal: Scene = (m) => {
  const { c, t } = m;
  c.translate(0, -10);
  image(c, village(false), -40, 0);
  shine(c, 160, 0, 120, [90, 40, 150], 0.8 + Math.sin(t * 3) * 0.15);
  shine(c, 160, -6, 60, [150, 80, 210], 1);
  CROWD.filter((p) => p.y === 151).forEach((p) => image(c, person(p.who, { silenced: t > 1.2 + noise(p.x, 1) * 2.4, up: true }), p.x - 40, p.y - 19));
  WORDS.forEach(([word, x, start], i) => {
    const gone = t > start + 0.5 + word.length * 0.16;
    const w = word.length * 8 + 9;
    const tremble = !gone && t > start && !m.calm ? Math.round(Math.sin(t * 50)) : 0;
    image(c, person(i, { up: !gone, sing: !gone, silenced: gone }), x + tremble, 152);
    c.globalAlpha = gone ? 1 - span(t, start + 1.2, start + 2) : span(t, i * 0.05, i * 0.05 + 0.2);
    const bx = x + 8 - w / 2;
    px(c, bx, 129, '#1a1030', w, 16); px(c, bx - 1, 130, '#1a1030', w + 2, 14); px(c, bx + 1, 130, gone ? '#8b8aa8' : '#ffffff', w - 2, 14); px(c, bx, 131, gone ? '#8b8aa8' : '#ffffff', w, 12); px(c, x + 6, 144, gone ? '#8b8aa8' : '#ffffff', 4, 3); px(c, x + 5, 145, '#1a1030', 1, 2); px(c, x + 10, 145, '#1a1030', 1, 2);
    c.globalAlpha = 1;
    [...word].forEach((ch, k) => {
      const v = span(t, start + 0.5 + k * 0.16, start + 1.9 + k * 0.16);
      const [lx, ly] = [bx + 5 + k * 8, 133];
      if (v <= 0) { c.font = "8px 'Press Start 2P'"; c.textBaseline = 'top'; c.fillStyle = '#b3282d'; c.fillText(ch, Math.round(lx + tremble), ly); return; }
      if (v >= 1) return;
      const e = v * v;
      letter(c, ch, mix(lx, 158, e) + Math.sin(v * 9 + k) * 14 * (1 - v), mix(ly, -8, e) - Math.sin(v * Math.PI) * 10, v < 0.3 ? '#ffffff' : '#d9a8ff');
      shine(c, mix(lx, 158, e) + 4, mix(ly, -8, e) + 2, 9, [90, 50, 130]);
    });
  });
  for (let i = 0; i < 26; i++) { const v = (t * 0.6 + noise(i, 3)) % 1; px(c, mix(noise(i, 4) * VIEW_W, 160, v * v), mix(150, 0, v), i % 2 ? '#b98af0' : '#7a5cc0', 1, 3); }
};

const FLOOR = 166;
/** The street is drawn higher on the screen, so the text never covers anyone's feet. */
const LIFT = -20;
const bigStreet = () => once('street', () => canvas(VIEW_W, VIEW_H + 24, (c) => {
  dither(c, ['#0a0820', '#100c2c', '#19123c', '#24184e', '#301e5c'], 150, VIEW_W);
  for (const [x, w, h] of [[-30, 96, 104], [84, 58, 78], [196, 66, 86], [270, 90, 110]] as const) {
    const y = 150 - h;
    px(c, x, y, '#1b1738', w, h); px(c, x + w - 9, y, '#141030', 9, h);
    for (let r = 0; r < 26; r++) px(c, x - 10 + r, y - r, r % 5 === 0 ? '#1d1840' : '#2a2252', w + 20 - r * 2);
    for (let i = 0; i < 2; i++) { px(c, x + 12 + i * (w - 42), y + 18, '#0c0a20', 16, 20); px(c, x + 13 + i * (w - 42), y + 19, '#171a3a', 14, 18); px(c, x + 19 + i * (w - 42), y + 19, '#0c0a20', 2, 18); }
    px(c, x, y + h * 0.5, '#0f0c26', w, 4);
  }
  px(c, 0, 148, '#0a0820', VIEW_W, 56);
  for (let row = 0, y = 149; y < VIEW_H + 24; row++, y += 6 + row * 2) for (let x = -((row % 2) * 15); x < VIEW_W; x += 30) { const n = noise(x, y); px(c, x, y, n > 0.5 ? '#38305e' : '#302852', 29, 5 + row * 2); px(c, x, y, '#4a4076', 29); }
}));
const pose = (key: string, make: () => Canvas) => once(`pose-${key}`, make);
const shadow = (c: C, x: number, y: number, w = 26) => { c.globalAlpha = 0.45; px(c, x - w / 2, y - 1, '#05030f', w, 3); c.globalAlpha = 1; };

const push: Scene = (m) => {
  const { c, t, tail } = m;
  c.translate(0, LIFT);
  c.drawImage(bigStreet(), 0, 0);
  shine(c, 300, 10, 120, [80, 34, 130], 0.9);
  const hit = tail < 0 ? 0 : tail;
  const shoved = hit > 0.45;
  shake(c, m, shoved && hit < 0.75 ? 2 : 0);
  // The hand falls towards the hero. Kai takes the hero's place.
  const fall = tail < 0 ? ease(span(t, 0, 1.6)) * 0.62 : mix(0.62, 1, ease(span(hit, 0.55, 1.25)));
  const [hx, hy] = [mix(300, 176, fall), mix(-20, 104, fall)];
  const grab = span(hit, 1.2, 1.5);
  // The hero.
  const f = span(hit, 0.45, 1.35);
  const heroX = 178 + f * 82;
  if (hit < 0.45) { shadow(c, 178, FLOOR); figure(c, pose('hero-fear', () => heroFigure(POSES.fear)), 178 + (t < 0.4 || m.calm ? 0 : Math.round(Math.sin(t * 40) * 0.6)), FLOOR); }
  else if (f < 1) { shadow(c, heroX, FLOOR); figure(c, pose('hero-fly', () => heroFigure(POSES.fly)), heroX, FLOOR - Math.sin(f * Math.PI) * 20, true); }
  else { shadow(c, 260, FLOOR, 40); figure(c, pose('hero-sit', () => heroFigure(POSES.sit)), 260, FLOOR, true); }
  // Kai.
  if (tail < 0) { if (m.line >= 0) { const x = mix(-20, 70, span(m.lineT, 0, 1.2)); shadow(c, x, FLOOR); figure(c, pose(`kai-run-${Math.floor(t * 14) % 8}`, () => kaiFigure(RUN[Math.floor(t * 14) % 8]!, true)), x, FLOOR); } }
  else if (hit < 0.45) { const x = mix(70, 156, hit / 0.45); shadow(c, x, FLOOR); figure(c, pose(`kai-run-${Math.floor(t * 14) % 8}`, () => kaiFigure(RUN[Math.floor(t * 14) % 8]!, true)), x, FLOOR); }
  else { shadow(c, 162, FLOOR); figure(c, hit < 1.2 ? pose('kai-shove', () => kaiFigure(POSES.shove, true)) : pose('kai-caught', () => kaiFigure(POSES.fear, true)), 162, FLOOR); }
  tendril(c, t, [330, -40], [hx, hy], 34, 1, 12);
  claw(c, hx, hy, grab);
  if (grab > 0) for (let i = 0; i < 3; i++) if (grab > i / 3) tendril(c, t, [186, 112 + i * 12], [146, 118 + i * 13], 9, i, 4);
  if (shoved && hit < 0.6) {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; for (let k = 8; k < 26; k += 2) px(c, 188 + Math.cos(a) * k, 124 + Math.sin(a) * k, '#fff3d0', 2, 2); }
    if (!m.calm) veil(c, '#ffffff', 0.5 * (1 - (hit - 0.45) / 0.15));
  }
  // Speed lines while everything hangs in the air.
  if (hit > 0.45 && hit < 1.3) for (let i = 0; i < 18; i++) px(c, noise(i, 5) * 300, 40 + noise(i, 6) * 118, '#6a5a9c', 12 + noise(i, 8) * 26, 1);
};

const taken: Scene = (m) => {
  const { c, t, tail } = m;
  c.translate(0, LIFT);
  c.drawImage(bigStreet(), 0, 0);
  const pull = tail < 0 ? 0 : ease(span(tail, 0.1, 1));
  const close = tail < 0 ? 0 : span(tail, 1, 1.7);
  shake(c, m, tail > 0 && tail < 1 ? 1.4 : 0);
  if (close < 1) rift(c, t, 1 - close, 2);
  const y = mix(FLOOR - 22, 134, ease(span(t, 0, 1.4))) + Math.sin(t * 2) * 3 - pull * 76;
  const x = 150 + Math.sin(t * 1.4) * 3 + pull * 8;
  if (pull < 1) {
    tendril(c, t, [160, 44], [x, y - 34], 26, 0, 10);
    figure(c, pose(`kai-drag-${tail < 0}`, () => kaiFigure({ ...POSES.dragged, rot: 0.12 }, true, tail < 0)), x, y);
    for (let i = 0; i < 3; i++) tendril(c, t, [x + 15, y - 33 + i * 9], [x - 14, y - 29 + i * 9], 7, i, 3);
  }
  shine(c, 160, 34, 60, [80, 36, 130], (1 - close) * 0.8);
  // His last words are pulled out of the air too.
  if (tail >= 0) [..."DON'TTRUSTTHEVOICE"].forEach((ch, i) => { const v = span(tail, i * 0.03, 0.7 + i * 0.03); if (v > 0 && v < 1) letter(c, ch, mix(70 + i * 10, 158, v * v), mix(150, 34, v), '#8fe8d0', 1 - v * 0.4); });
  // The bell falls.
  if (tail >= 0) { const v = span(tail, 0.35, 1.3); const by = v < 0.7 ? mix(90, FLOOR - 3, (v / 0.7) ** 2) : FLOOR - 3 - Math.sin(((v - 0.7) / 0.3) * Math.PI) * 9; bell(c, 158 + v * 16, by); }
  shadow(c, 244, FLOOR, 36);
  figure(c, pose('hero-reach', () => heroFigure({ ...POSES.kneel, chest: [7, -13], hf: [15, -7], hb: [2, 15] })), 244, FLOOR, true);
  if (close > 0) veil(c, '#05030f', close * 0.4);
};
function bell(c: C, x: number, y: number) {
  px(c, x - 1, y - 6, '#6b4a3a', 2, 2); px(c, x - 3, y - 4, '#1a1030', 7, 8); px(c, x - 2, y - 4, '#ffd166', 5, 5); px(c, x - 2, y - 4, '#fff0b0', 1, 4); px(c, x - 4, y + 1, '#1a1030', 9, 3); px(c, x - 3, y + 1, '#e0a83e', 7, 1); px(c, x, y + 3, '#a06a24', 1, 1);
}

const alone: Scene = ({ c, t, line, lineT, tail }) => {
  const voice = line >= 1 || tail >= 0;
  c.translate(0, LIFT);
  c.drawImage(bigStreet(), 0, 0);
  veil(c, '#0a1030', 0.35);
  // One moonbeam on the hero.
  c.globalAlpha = 0.1; c.fillStyle = '#a8c0ff'; c.beginPath(); c.moveTo(128, 0); c.lineTo(164, 0); c.lineTo(196, FLOOR + 6); c.lineTo(92, FLOOR + 6); c.fill(); c.globalAlpha = 1;
  for (let i = 0; i < 44; i++) { const v = (t * (0.05 + noise(i, 1) * 0.06) + noise(i, 2)) % 1; px(c, noise(i, 3) * VIEW_W + Math.sin(t + i) * 6, v * VIEW_H, i % 3 ? '#4a4c78' : '#7d80b0'); }
  shadow(c, 142, FLOOR, 36);
  figure(c, voice ? pose('hero-look', () => heroFigure(POSES.lookUp)) : pose('hero-kneel', () => heroFigure(POSES.kneel)), 142, FLOOR);
  bell(c, 168, FLOOR - 3);
  const glint = (t * 0.6) % 1;
  if (glint < 0.25) { px(c, 164, FLOOR - 9, '#ffffff', 7, 1); px(c, 167, FLOOR - 12, '#ffffff', 1, 7); }
  shine(c, 168, FLOOR - 4, 14, [90, 60, 20]);
  if (voice) {
    // The voice looks kind: a small, warm light.
    const come = line === 1 ? ease(span(lineT, 0, 1.8)) : 1;
    const [x, y] = [mix(330, 226, come) + Math.sin(t * 1.3) * 5, 96 + Math.sin(t * 2.1) * 5];
    shine(c, x, y, 60, [30, 80, 100], 0.8); shine(c, x, y, 24, [90, 190, 210], 0.8 + Math.sin(t * 6) * 0.2);
    c.fillStyle = '#eaffff'; c.beginPath(); c.arc(Math.round(x), Math.round(y), 4, 0, 7); c.fill();
    for (let i = 1; i < 9; i++) px(c, x + i * 5 + Math.sin(t * 5 + i) * 2, y + Math.sin(t * 2.1 - i * 0.5) * 4, i % 2 ? '#a8f0ff' : '#5fb8d8', 2, 2);
    // Sound waves: the only voice left.
    for (let k = 0; k < 2; k++) { const v = (t * 0.7 + k / 2) % 1; c.globalAlpha = (1 - v) * 0.7; c.strokeStyle = '#a8f0ff'; c.beginPath(); c.arc(Math.round(x), Math.round(y), 7 + v * 20, Math.PI * 0.75, Math.PI * 1.25); c.stroke(); c.globalAlpha = 1; }
  }
};

const POWERS: [string, Rgb][] = [['#ff8a3d', [255, 110, 40]], ['#4fb8ff', [40, 130, 255]], ['#9bd06a', [90, 170, 50]], ['#d8f4ff', [130, 190, 200]]];
const title: Scene = ({ c, t }) => {
  c.drawImage(once('title', () => canvas(VIEW_W, VIEW_H, (b) => {
    dither(b, ['#080a24', '#0d1034', '#151646', '#201c5a', '#30246c', '#472e7c', '#643c86'], VIEW_H, VIEW_W);
    for (let i = 0; i < 90; i++) px(b, noise(i, 1) * VIEW_W, noise(i, 2) * 110, i % 4 ? '#6a66a8' : '#ffffff');
    for (let x = 0; x < VIEW_W; x++) px(b, x, 128 - 14 * Math.sin(x * 0.02 + 1) - 6 * Math.sin(x * 0.07), '#241a50', 1, 90);
    // A far castle on a cloud: where the story goes.
    for (const [x, y, w, h] of [[262, 58, 8, 16], [272, 50, 10, 24], [284, 60, 8, 14]] as const) { px(b, x, y, '#1a1440', w, h); for (let r = 0; r < 6; r++) px(b, x - 1 + r * 0.8, y - r, '#1a1440', w + 2 - r * 1.7); }
    px(b, 274, 58, '#d08cff', 2, 3); px(b, 252, 73, '#3f3278', 52, 4); px(b, 246, 76, '#4d3c88', 62, 4); px(b, 256, 80, '#3f3278', 40, 3);
    for (let x = 0; x < VIEW_W; x++) { const h = 56 + 12 * Math.cos((x - 160) * 0.014); px(b, x, VIEW_H - h, '#0c0824', 1, h); if (x % 3) px(b, x, VIEW_H - h - noise(x, 9) * 3, '#0c0824', 1, 4); }
  })), 0, 0);
  const rise = ease(span(t, 0, 1.4));
  shine(c, 160, 92, 60, [50, 40, 90], rise);
  figure(c, pose('hero-stand', () => heroFigure(POSES.stand)), 160, 115);
  POWERS.forEach(([color, glowing], i) => {
    const on = span(t, 0.6 + i * 0.35, 1.1 + i * 0.35);
    if (!on) return;
    const a = t * 0.7 + (i / 4) * Math.PI * 2;
    const [x, y] = [160 + Math.cos(a) * 52 * on, 88 + Math.sin(a) * 12];
    shine(c, x, y, 24, glowing.map((v) => Math.round(v * 0.7)) as Rgb, on);
    px(c, x - 2, y - 3, color, 5, 7); px(c, x - 3, y - 2, color, 7, 5); px(c, x - 1, y - 2, '#ffffff', 2, 2);
  });
};

export const SCENES: Record<string, Scene> = { festival, friends, silence, sky, hush, steal, push, taken, alone, title };
