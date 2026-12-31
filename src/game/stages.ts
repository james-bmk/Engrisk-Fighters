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

/** Nix: a frozen shrine under northern lights. */
const shrine = () => paint((px, c) => {
  sky(px, ['#0a1236', '#10204f', '#173268', '#214a82', '#33689c', '#5a93bd'], 142);
  stars(px, 70, 90);
  for (let x = 0; x < VIEW_W; x += 2) {
    const y = 30 + Math.sin(x * 0.025) * 12 + Math.sin(x * 0.07) * 5;
    for (const [d, color] of [[0, 'rgba(120,255,214,0.32)'], [12, 'rgba(110,190,255,0.24)'], [24, 'rgba(180,130,255,0.18)']] as const) px(x, y + d, color, 2, 16);
  }
  ridge(px, '#7fa9cf', 142, 64, 3); ridge(px, '#4d78aa', 143, 44, 6);
  // The gate, heavy with snow.
  for (const x of [112, 200]) { px(x - 1, 72, '#101a3c', 12, 74); px(x, 72, '#c2394f', 10, 74); px(x, 72, '#e8697a', 3, 74); }
  px(92, 62, '#101a3c', 138, 12); px(94, 63, '#c2394f', 134, 9); px(94, 58, '#eef8ff', 134, 6); px(104, 84, '#101a3c', 114, 8); px(105, 85, '#a82f48', 112, 6); px(105, 83, '#eef8ff', 112, 3);
  for (let i = 0; i < 22; i++) { const x = 96 + i * 6; const h = 3 + noise(i, 5) * 9; px(x, 72, '#a8f0ff', 2, h); px(x, 72, '#ffffff', 1, h * 0.6); }
  // Snowy pines.
  for (const [x, s] of [[24, 1.2], [58, 0.8], [262, 0.9], [298, 1.25]] as const) for (let r = 0; r < 5; r++) for (let k = 0; k < 14; k++) { const w = (k + 4) * s * (0.6 + r * 0.22); px(x - w / 2, 142 - (72 - r * 14 - k) * s, k < 4 ? '#e4f4ff' : '#2b5a7c', w, 2); }
  px(0, 143, '#101a3c', VIEW_W, 37);
  for (let y = 144; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x += 2) { const n = noise(x, y); px(x, y, y < 147 ? '#ffffff' : n > 0.97 ? '#ffffff' : (x + y * 3) % 61 < 3 ? '#d6f6ff' : y < 158 ? '#8cc6e6' : '#6ba9d2', 2, 1); }
  lamp(c, 84, 146); lamp(c, 238, 146);
  for (let i = 0; i < 60; i++) px(noise(i, 51) * VIEW_W, noise(i, 52) * 142, '#ffffff');
});

/** Bramble: an overgrown glasshouse in the morning. */
const garden = () => paint((px, c) => {
  sky(px, ['#2f7f8a', '#4fa39a', '#7cc4a4', '#aeddac', '#dcefb4', '#fff3b8'], 142);
  light(c, 236, 46, 58, [150, 130, 60]);
  ridge(px, '#5fa67a', 142, 40, 4);
  // Iron ribs of the glasshouse.
  for (let i = 0; i < 9; i++) { const x = i * 40; px(x, 26, '#1f4a42', 3, 118); px(x, 26, '#3f8a72', 1, 118); }
  for (const y of [26, 66, 104]) px(0, y, '#1f4a42', VIEW_W, 3);
  for (let x = 0; x < VIEW_W; x++) { const y = 26 - Math.sin((x / VIEW_W) * Math.PI) * 22; px(x, y, '#1f4a42', 1, 3); }
  for (let i = 0; i < 9; i++) for (let k = 0; k < 16; k++) px(i * 40 + 8 + k, 60 - k * 1.6, 'rgba(255,255,255,0.35)', 2, 2);
  // Hanging leaves and flowers.
  for (let i = 0; i < 46; i++) { const x = noise(i, 61) * VIEW_W; const h = 14 + noise(i, 62) * 44 * (0.4 + Math.abs(x - 160) / 160); px(x, 0, '#2c6b45', 2, h); for (let k = 4; k < h; k += 5) px(x + (k % 2 ? 2 : -3), k, k % 3 ? '#4f9e4e' : '#7fcf58', 3, 3); if (i % 4 === 0) { px(x - 2, h, '#e2457f', 6, 5); px(x, h + 1, '#fff3a0', 2, 2); } }
  for (const [x, s] of [[22, 26], [60, 16], [262, 18], [300, 28]] as const) for (let k = 0; k < 6; k++) { const a = -Math.PI * (0.12 + k * 0.152); for (let r = 0; r < s; r++) px(x + Math.cos(a) * r, 142 + Math.sin(a) * r * 1.25 + (r * r) / s / 4, r % 4 ? '#3f8f4a' : '#7fcf58', 4 - r / s * 2, 3); }
  px(0, 143, '#12241c', VIEW_W, 37);
  for (let row = 0, y = 144; y < VIEW_H; row++, y += 9) for (let x = -((row % 2) * 12); x < VIEW_W; x += 24) { const n = noise(x, y); px(x, y, n > 0.5 ? '#b08a68' : '#9b7558', 23, 8); px(x, y, '#d2ad84', 23, 1); if (n > 0.55) px(x + n * 14, y, '#5fae48', 7, 3); }
  for (let i = 0; i < 70; i++) px(noise(i, 71) * VIEW_W, 141 - noise(i, 72) * 4, i % 3 ? '#4f9e4e' : '#b8ee6a', 2, 5);
});

/** Rivet: inside the great clock tower. */
const clockwork = () => paint((px, c) => {
  sky(px, ['#1c1024', '#2a1830', '#3a2238', '#4a2c3c', '#5a3840', '#6a4444'], 142);
  for (let y = 0; y < 142; y += 8) for (let x = -((y / 8) % 2) * 9; x < VIEW_W; x += 18) if (noise(x, y) > 0.55) px(x, y, 'rgba(0,0,0,0.16)', 17, 7);
  const gear = (gx: number, gy: number, r: number, color: string, shine: string) => {
    for (let y = -r - 4; y <= r + 4; y++) for (let x = -r - 4; x <= r + 4; x++) {
      const d = Math.hypot(x, y); const a = Math.atan2(y, x);
      const teeth = Math.sin(a * Math.round(r / 2.4)) > 0 ? r + 4 : r;
      if (d > teeth || d < r * 0.2 || (d > r * 0.38 && d < r * 0.74 && Math.abs(Math.sin(a * 2.5)) > 0.35)) continue;
      px(gx + x, gy + y, d > r - 2 && y < 0 ? shine : color);
    }
  };
  gear(44, 54, 34, '#5a3a34', '#8a5a40'); gear(286, 40, 40, '#5a3a34', '#8a5a40'); gear(92, 108, 20, '#7a4c34', '#b87c46'); gear(238, 104, 24, '#7a4c34', '#b87c46');
  // The clock face, seen from behind with the evening light in it.
  c.fillStyle = '#1d1420'; c.beginPath(); c.arc(160, 64, 46, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffdf9a'; c.beginPath(); c.arc(160, 64, 42, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffc46a'; c.beginPath(); c.arc(160, 64, 34, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 12; i++) px(159 + Math.cos(i * 0.5236) * 38, 63 + Math.sin(i * 0.5236) * 38, '#1d1420', 3, 3);
  for (let i = 0; i < 30; i++) px(160 + i * 0.5, 64 - i, '#1d1420', 2, 2);
  for (let i = 0; i < 20; i++) px(160 - i, 64 - i * 0.35, '#1d1420', 2, 2);
  light(c, 160, 64, 70, [130, 80, 30]);
  for (const [x, y] of [[20, 96], [126, 34], [204, 22], [306, 84]] as const) { px(x, 0, '#1d1420', 1, y); px(x - 3, y, '#1d1420', 7, 9); px(x - 2, y + 1, '#d99a3a', 5, 7); }
  px(0, 143, '#1d1420', VIEW_W, 37);
  for (let row = 0, y = 144; y < VIEW_H; row++, y += 12) for (let x = -((row % 2) * 20); x < VIEW_W; x += 40) { px(x, y, noise(x, y) > 0.5 ? '#6f6878' : '#625b6c', 39, 11); px(x, y, '#9a93a4', 39, 1); for (const k of [2, 35]) px(x + k, y + 3, '#d99a3a', 2, 2); }
  lamp(c, 66, 146); lamp(c, 256, 146);
});

export const STAGES: Record<string, () => Canvas> = { volt: rooftop, grumble: quarry, vesper: wood, nix: shrine, bramble: garden, rivet: clockwork };
