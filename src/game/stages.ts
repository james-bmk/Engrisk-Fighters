import { canvas, cloud, glow, lantern, VIEW_H, VIEW_W, type Canvas } from './pixelArt';

/** Where the fighters stand, in 320x180 art pixels. */
export const FLOOR_Y = 154;

export const noise = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
type Px = (x: number, y: number, color: string, w?: number, h?: number) => void;

function paint(draw: (px: Px, c: CanvasRenderingContext2D) => void): Canvas {
  return canvas(VIEW_W, VIEW_H, (c) => draw((x, y, color, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }, c));
}

/** Sky bands with a rough, dithered edge between them. */
function sky(px: Px, colors: string[], bottom: number) {
  const band = bottom / colors.length;
  colors.forEach((color, i) => {
    px(0, i * band, color, VIEW_W, band + 1);
    if (i > 0) for (let x = 0; x < VIEW_W; x += 2) px(x + (i % 2), i * band - 1, color);
  });
}
function stars(px: Px, n: number, bottom: number) {
  for (let i = 0; i < n; i++) px(Math.floor(noise(i, 1) * VIEW_W), Math.floor(noise(i, 2) * bottom), i % 5 ? '#b9b0f0' : '#ffffff');
}
function ridge(px: Px, color: string, base: number, height: number, seed: number) {
  for (let x = 0; x < VIEW_W; x++) {
    const h = height * (0.55 + 0.25 * Math.sin(x * 0.03 + seed) + 0.14 * Math.sin(x * 0.083 + seed * 2) + 0.06 * Math.sin(x * 0.23 + seed));
    px(x, base - h, color, 1, h);
  }
}
const light = (c: CanvasRenderingContext2D, x: number, y: number, r: number, color: [number, number, number]) => {
  c.globalCompositeOperation = 'lighter';
  c.drawImage(glow(r, color), x - r, y - r);
  c.globalCompositeOperation = 'source-over';
};
function lamp(c: CanvasRenderingContext2D, x: number, base: number) {
  c.drawImage(lantern(true), x - 6, base - 29);
  light(c, x, base - 22, 26, [255, 160, 60]);
}

/** Volt: tiled festival roof above the village, under a storm. */
const rooftop = () => paint((px, c) => {
  sky(px, ['#0d0b28', '#141038', '#1e1750', '#2c1f66', '#43297a', '#5f3787'], 140);
  for (let i = 0; i < 9; i++) c.drawImage(cloud(), i * 40 - 18, (i % 3) * 8 - 6);
  ridge(px, '#231a4e', 128, 46, 1);
  px(0, 128, '#231a4e', VIEW_W, 16);
  // Village roofs with lit windows.
  for (let i = 0; i < 11; i++) {
    const x = i * 31 - 8;
    const h = 24 + noise(i, 3) * 26;
    const y = 140 - h;
    px(x, y, '#191238', 27, h);
    for (let r = 0; r < 9; r++) px(x - 5 + r, y - r, r % 3 ? '#2b1f58' : '#3a2a70', 37 - r * 2, 1);
    for (let wy = y + 7; wy < 132; wy += 10) for (let wx = x + 5; wx < x + 22; wx += 9) if (noise(wx, wy) > 0.4) { px(wx, wy, '#ffb84d', 4, 5); px(wx, wy, '#ffe9a0', 4, 2); }
  }
  // Strings of small lanterns.
  for (const [x0, y0] of [[0, 84], [160, 78]] as const) {
    for (let i = 0; i <= 160; i++) {
      const y = y0 + Math.sin((i / 160) * Math.PI) * 14;
      px(x0 + i, y, '#120c30');
      if (i % 20 === 10) { px(x0 + i - 2, y + 1, '#d0453c', 5, 6); px(x0 + i - 1, y + 2, '#ffd98a', 3, 4); light(c, x0 + i, y + 4, 11, [255, 140, 60]); }
    }
  }
  // The roof they fight on.
  px(0, 143, '#120c30', VIEW_W, 37);
  px(0, 144, '#5fb0c4', VIEW_W, 2);
  px(0, 146, '#3b86a0', VIEW_W, 5);
  px(0, 150, '#1f4a66', VIEW_W, 1);
  for (let y = 151; y < VIEW_H; y += 6) {
    for (let x = -((y / 6) % 2 < 1 ? 0 : 8); x < VIEW_W; x += 16) {
      const tone = noise(x, y);
      px(x, y, tone > 0.6 ? '#2f6f8c' : '#285a78', 15, 6);
      px(x, y, '#3b86a0', 15, 1);
      px(x + 15, y, '#173a55', 1, 6);
      px(x, y + 5, '#173a55', 16, 1);
    }
  }
  for (const x of [9, 311]) { px(x - 6, 134, '#120c30', 12, 11); px(x - 5, 135, '#d0453c', 10, 9); px(x - 5, 135, '#f07a5a', 10, 2); }
});

/** Grumble: an old quarry at sunset. */
const quarry = () => paint((px, c) => {
  sky(px, ['#35205a', '#5d2f6b', '#93446f', '#cf6a62', '#f19a5d', '#ffc873'], 118);
  px(236, 56, '#fff0b8', 26, 26); px(232, 60, '#fff0b8', 34, 18); light(c, 249, 69, 40, [255, 170, 90]);
  ridge(px, '#7a3d63', 122, 58, 2);
  ridge(px, '#54305a', 134, 42, 5);
  px(0, 134, '#54305a', VIEW_W, 10); px(0, 139, '#472b46', VIEW_W, 5);
  // Rock pillars in layers.
  for (const [x, w, top] of [[-6, 44, 44], [62, 20, 92], [226, 22, 88], [278, 50, 34]] as const) {
    for (let y = top; y < 150; y++) {
      const edge = Math.round(Math.sin(y * 0.35) * 2 + (Math.floor(y / 11) % 2) * 3);
      const strata = Math.floor(y / 7) % 3;
      px(x + edge, y, ['#8a5a62', '#74495a', '#633d54'][strata]!, w);
      px(x + edge, y, '#a87468', 5);
      px(x + edge + w - 8, y, '#472b46', 8);
    }
    px(x - 1, top - 2, '#3a2340', w + 6, 2); px(x + 1, top, '#c08a72', w, 2);
    for (let i = 0; i < w; i += 5) px(x + i, top - 3, '#5c9e4a', 4, 3 + (i % 3));
  }
  // A wooden crane left by the workers.
  px(92, 72, '#3a2340', 5, 74); px(93, 72, '#8c5839', 2, 74); px(80, 74, '#3a2340', 62, 4); px(80, 75, '#a86f48', 62, 2);
  for (let i = 0; i < 26; i++) px(97 + i, 100 - i, '#3a2340', 2, 2);
  px(136, 78, '#3a2340', 1, 26); px(130, 104, '#3a2340', 13, 11); px(131, 105, '#857a78', 11, 9); px(131, 105, '#b3a595', 11, 2);
  // Stone slabs.
  px(0, 143, '#3a2340', VIEW_W, 37);
  for (let row = 0, y = 144; y < VIEW_H; row++, y += 5 + row * 2) {
    const h = 4 + row * 2;
    for (let x = -((row % 2) * 17); x < VIEW_W; x += 34) {
      const n = noise(x, y);
      px(x, y, n > 0.6 ? '#9b7a72' : n > 0.3 ? '#8a6b69' : '#7a5d62', 33, h);
      px(x, y, '#c29c88', 33, 1);
      if (n > 0.5) { px(x + 9 + n * 10, y + 1, '#54405a', 1, h - 1); px(x + 10 + n * 10, y + h / 2, '#54405a', 4, 1); }
    }
  }
  lamp(c, 52, 146); lamp(c, 214, 146);
  light(c, 160, 176, 60, [120, 60, 20]);
});

/** Vesper: a moonlit wood where the stolen lanterns hang in the trees. */
const wood = () => paint((px, c) => {
  sky(px, ['#070d2b', '#0b1640', '#102352', '#173462', '#1f4a70', '#2a637c'], 142);
  stars(px, 60, 80);
  c.fillStyle = '#e8f3ff'; c.beginPath(); c.arc(160, 54, 31, 0, Math.PI * 2); c.fill();
  for (const [x, y, r] of [[148, 44, 6], [172, 62, 8], [166, 38, 3], [150, 68, 4]] as const) { c.fillStyle = '#c3d8f0'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  light(c, 160, 54, 62, [90, 130, 190]);
  for (let layer = 0; layer < 3; layer++) {
    const color = ['#17395a', '#112a4a', '#0b1c38'][layer]!;
    for (let i = 0; i < 12 - layer * 2; i++) {
      const x = noise(i, 10 + layer) * 330 - 5;
      if (layer > 0 && x > 88 && x < 232) continue;
      const w = 4 + layer * 4 + noise(i, 20) * 4;
      px(x, 0, color, w, 146);
      for (let b = 0; b < 5; b++) { const by = 16 + b * 21 + noise(i, b) * 14; for (let k = 0; k < 12 + layer * 4; k++) px(b % 2 ? x - k : x + w + k, by - k * 0.6, color, 2, 2); }
    }
    for (let x = 0; x < VIEW_W; x += 3) px(x, 0, color, 3, (26 - layer * 7) * (0.6 + noise(x, layer) * 0.8) * (0.5 + Math.abs(x - 160) / 160));
  }
  for (const [x, y] of [[30, 58], [64, 40], [254, 44], [292, 62], [100, 30], [222, 28]] as const) {
    px(x, 0, '#050d20', 1, y); px(x - 3, y, '#1d0f33', 7, 10); px(x - 2, y + 1, '#ff9b3d', 5, 8); px(x - 1, y + 2, '#fff0b0', 3, 5); light(c, x, y + 5, 20, [255, 140, 50]);
  }
  for (let i = 0; i < 34; i++) px(noise(i, 31) * VIEW_W, 70 + noise(i, 32) * 68, i % 3 ? '#9ff0c8' : '#fff3a0');
  // Forest floor.
  px(0, 143, '#06122a', VIEW_W, 37);
  for (let y = 145; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) { const n = noise(x, y); px(x, y, n > 0.95 ? '#4fa57a' : n < 0.08 ? '#123a48' : y < 149 ? '#2b7060' : (x * 0.5 + y * 2) % 23 < 9 ? '#1f5a56' : '#1b4e50'); }
  for (let i = 0; i < 120; i++) { const x = noise(i, 41) * VIEW_W; const h = 2 + noise(i, 42) * 5; px(x, 145 - h, i % 3 ? '#2b7060' : '#4fa57a', 1, h + 1); }
  for (const [x, s] of [[24, 1], [74, 0], [248, 0], [300, 1]] as const) {
    px(x, 138 - s * 3, '#e9dcff', 3, 8 + s * 3); px(x - 4 - s, 134 - s * 3, '#1d0f33', 11 + s * 2, 5); px(x - 3 - s, 134 - s * 3, '#6fe3d6', 9 + s * 2, 3); px(x - 1, 135 - s * 3, '#ffffff', 2, 1); light(c, x + 1, 136, 16, [60, 200, 190]);
  }
});

export const STAGES: Record<string, () => Canvas> = { volt: rooftop, grumble: quarry, vesper: wood };
