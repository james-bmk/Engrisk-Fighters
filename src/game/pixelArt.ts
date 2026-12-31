/**
 * Original 16-bit style pixel art for the village, drawn in code at 320x180
 * and shown three times larger. No third-party images are used.
 */
export type Canvas = HTMLCanvasElement;
export const VIEW_W = 320;
export const VIEW_H = 180;

export function canvas(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): Canvas {
  const node = document.createElement('canvas');
  node.width = w;
  node.height = h;
  paint(node.getContext('2d')!);
  return node;
}

/** Small repeatable noise, so the ground looks the same on every visit. */
const noise = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

export type Colors = Record<string, string>;
export function sprite(rows: string[], colors: Colors): Canvas {
  return canvas(Math.max(...rows.map((r) => r.length)), rows.length, (c) => {
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const color = colors[ch];
      if (color) { c.fillStyle = color; c.fillRect(x, y, 1, 1); }
    }));
  });
}

/* People: head and body rows, plus three leg poses shared by everyone. */
const LEGS = {
  down: [
    ['....kbbkkbbk....', '....kbbkkbbk....', '....kookkook....', '....kkk..kkk....'],
    ['....kbbkkbbk....', '....kookkbbk....', '....kkkkkook....', '........kkk.....'],
    ['....kbbkkbbk....', '....kbbkkook....', '....kookkkkk....', '.....kkk........'],
  ],
  side: [
    ['.....kbbbbk.....', '.....kbbbbk.....', '.....koooook....', '.....kkkkkkk....'],
    ['....kbbkkbbk....', '...kbbk..kbbk...', '...kook..koook..', '...kkk...kkkk...'],
    ['.....kbbbbk.....', '.....kbbkbbk....', '.....kookoook...', '.....kkk.kkk....'],
  ],
};

export const BLAZE: Colors = {
  k: '#1a1030', H: '#e2492c', h: '#9c2320', y: '#ffa63d', t: '#ffe08a', T: '#d99a3a', s: '#f7c79d', d: '#cf8f6b',
  e: '#2a1a3a', w: '#ffffff', r: '#c22f3a', R: '#7d1c36', b: '#34386b', o: '#7a4a33', g: '#ffd166',
};
const BLAZE_ROWS = {
  down: [
    '.....k...kk.....',
    '...kkHkkkHHkk...',
    '..kHyHHHHyHHHk..',
    '.kHyyHHHyyHHHHk.',
    '.kHHHHHHHHHHHHk.',
    '.kHhHHhHHhHHhHk.',
    '.kttttttttttttk.',
    '.khsskssssksshk.',
    '.khdskssssksdhk.',
    '..kdssssssssdk..',
    '...kkddssddkk...',
    '..kttttttttttk..',
    '.krrRttttttRrrk.',
    '.krrRrrggrrRrrk.',
    '.kssRrrggrrRssk.',
    '..kkRRRRRRRRkk..',
  ],
  up: [
    '.....k...kk.....',
    '...kkHkkkHHkk...',
    '..kHyHHHHyHHHk..',
    '.kHyHHHHyyHHHHk.',
    '.kHHHHHHHHHHHHk.',
    '.kHhHHhHHhHHhHk.',
    '.kttttttttttttk.',
    '.khHHhHHHHhHHhk.',
    '.khhHHhHHhHHhhk.',
    '..khhhhhhhhhhk..',
    '...kkhhhhhhkk...',
    '..kttttttttttk..',
    '.krrRTTttTTRrrk.',
    '.krrRrTttTrRrrk.',
    '.kssRrrttrrRssk.',
    '..kkRRRRRRRRkk..',
  ],
  side: [
    '....kk..kk......',
    '..kkHHkkHHkk....',
    '.kHHyHHHyHHHk...',
    'kHHyyHHyyHHHHk..',
    'kHHHHHHHHHHHHk..',
    '.khHHhHHhHHHhk..',
    'kttttttttttttk..',
    'tkhHHhsssskssk..',
    '.khhhdsssskwsk..',
    '..khhdsssssssk..',
    '...kkkddsssdk...',
    '.kttttttttttk...',
    'ktTkRrrrrrgk....',
    '.kk.kRrssrgk....',
    '....kRrssrgk....',
    '....kRRRRRRk....',
  ],
};

const MIA: Colors = {
  k: '#1a1030', H: '#5b3b8c', h: '#3b2466', y: '#8d62c9', t: '#6fe3d6', T: '#2f9aa0', s: '#e9b088', d: '#b9775c',
  e: '#2a1a3a', w: '#ffffff', r: '#f2b63c', R: '#b8742a', g: '#fff1c9', b: '#3f5a7d', o: '#4a3040',
};
const MIA_ROWS = [
  '......kkkk......',
  '....kkHHHHkk....',
  '..kkHyyHHHHHkk..',
  '.kHHyHHHHHHHHHk.',
  '.kTttTkHHkTttTk.',
  '.kTttTTTTTTttTk.',
  '.kHkkHHHHHHkkHk.',
  '.kHsskssssksshk.',
  '.kHsdkssssksdHk.',
  '.kHkdssssssdkHk.',
  '.kHHkkdssdkkHHk.',
  '.khkgggggggggkh.',
  '..krrRggggRrrk..',
  '..krrRrrrrRrrk..',
  '..kssRrTTrRssk..',
  '...kkRRRRRRkk...',
];

const ROBOT_ROWS = [
  '.........kk.........',
  '.........ak.........',
  '.........kk.........',
  '.....kkkkkkkkkk.....',
  '....kLLLLLLLLMMk....',
  '...kLLLLLLLLMMMMk...',
  '...kLkkkkkkkkkkMk...',
  '..kkLkeekkkkeekMkk..',
  '..kMLkeekkkkeekMDk..',
  '..kkLkkkkkkkkkkMkk..',
  '...kMMMMMMMMMMDDk...',
  '....kkkkkkkkkkkk....',
  '..kkkMMMMMMMMMDkkk..',
  '.kLMkLLLcccLMMDkMDk.',
  '.kLMkLLcCCCcMMDkMDk.',
  '.kLMkLLcCCCcMMDkMDk.',
  '.kLMkMMMcccMMMDkMDk.',
  '.kkkkMMMMMMMMDDkkkk.',
  '.kLMkDDDDDDDDDDkMDk.',
  '..kk.kkkkkkkkkk.kk..',
  '.....kLMk..kLMk.....',
  '.....kMMk..kMMk.....',
  '....kLMMDkkLMMDk....',
  '....kkkkkkkkkkkk....',
];
const ROBOT: Colors = { k: '#141a30', L: '#9fc0cf', M: '#6b8ea6', D: '#46617d', a: '#5a3b46', e: '#2a3350', c: '#33415f', C: '#1b2340' };
const ROBOT_ON: Colors = { ...ROBOT, a: '#ff6b5a', e: '#7ff5ff', c: '#d58cff', C: '#fbe6ff' };

export type Facing = 'down' | 'up' | 'side';
export const blazeFrames = (colors: Colors = BLAZE): Record<string, Canvas> =>
  Object.fromEntries((['down', 'up', 'side'] as const).flatMap((f) =>
    [0, 1, 2].map((i) => [`${f}${i}`, sprite([...BLAZE_ROWS[f], ...LEGS[f === 'side' ? 'side' : 'down'][i]!], colors)])));
export const mia = () => sprite([...MIA_ROWS, ...LEGS.down[0]!], MIA);
export const robot = (awake: boolean) => sprite(ROBOT_ROWS, awake ? ROBOT_ON : ROBOT);

const CAT_ROWS = [
  '..kk......kk....',
  '.kook....kook...',
  '.koookkkkoook...',
  '.kooooooooook...',
  '.kokkoookkook...',
  '.koooowoooook.k.',
  '..kowwwwwook.kok',
  '...kkkkkkkkkkook',
  '..koooowoooooook',
  '.koobooboobooook',
  '.kwwoooooooowwk.',
  '..kkkkkkkkkkkk..',
];
const CAT: Colors = { k: '#2a1838', o: '#f0a04b', w: '#fff1d6', b: '#c26f2e' };
export const cat = () => sprite(CAT_ROWS, CAT);
export const drum = () => canvas(18, 16, (c) => {
  const px = (x: number, y: number, color: string, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  px(1, 1, '#2a1838', 16, 14); px(2, 2, '#fff1d6', 14, 3); px(2, 5, '#ffd166', 14, 9); px(2, 5, '#fff0a8', 3, 9); px(13, 5, '#d99a3a', 3, 9);
  px(2, 6, '#c22f3a', 14, 1); px(2, 12, '#c22f3a', 14, 1); for (const x of [4, 8, 12]) px(x, 7, '#c22f3a', 1, 5);
});

/** Head and shoulders for the dialogue box. */
export function portrait(who: string): Canvas {
  const [rows, colors, bg] = who === 'Mia' ? [MIA_ROWS, MIA, '#24506b'] as const
    : who === 'Robot' ? [ROBOT_ROWS.slice(2, 18), ROBOT_ON, '#3a2b5e'] as const
    : who === 'Cat' ? [CAT_ROWS, CAT, '#2f5d50'] as const
    : [BLAZE_ROWS.down, BLAZE, '#5a2a4d'] as const;
  return canvas(24, 20, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 24, 20);
    c.fillStyle = 'rgba(255,255,255,0.10)';
    for (let i = 0; i < 24; i++) c.fillRect(i, 19 - ((i * 7) % 11), 1, 20);
    c.drawImage(sprite([...rows], colors), who === 'Robot' ? 2 : 4, who === 'Cat' ? 8 : 4);
  });
}

/* The world. */
export const RIVER = { x: 228, w: 32 };
export const BRIDGE = { x: 222, y: 98, w: 44, h: 22 };

const inPath = (x: number, y: number) => {
  const wobble = Math.sin(x * 0.21) * 1.6 + Math.sin(y * 0.33) * 1.6;
  const plaza = ((x - 160) / 44) ** 2 + ((y - 110) / 20) ** 2 < 1 + wobble * 0.03;
  return plaza || (Math.abs(x - 160) < 12 + wobble && y < 112) || (Math.abs(y - 110) < 9 + wobble && x > 34 && x < 292);
};

/** Ground, river, wall and sky: everything the player walks in front of. */
export const ground = () => canvas(VIEW_W, VIEW_H, (c) => {
  const px = (x: number, y: number, color: string, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  // Evening sky and far hills behind the wall.
  ['#1b1446', '#2a1b5c', '#432470', '#6b2f7c', '#a24478', '#e0706a'].forEach((color, i) => px(0, i * 5, color, VIEW_W, 5));
  for (let i = 0; i < 46; i++) px(Math.floor(noise(i, 1) * VIEW_W), Math.floor(noise(i, 2) * 17), i % 5 ? '#cfc4ff' : '#ffffff');
  px(268, 5, '#ffe9b0', 10, 10); px(266, 7, '#ffe9b0', 14, 6); px(272, 6, '#f3cf8d', 3, 3); px(276, 11, '#f3cf8d', 2, 2);
  for (let x = 0; x < VIEW_W; x++) {
    const h = 9 + Math.sin(x * 0.045) * 5 + Math.sin(x * 0.11 + 2) * 3;
    px(x, 30 - Math.round(h), '#3a2464', 1, 20);
    px(x, 32 - Math.round(h * 0.55 + Math.sin(x * 0.3)), '#2a1c50', 1, 20);
  }
  // Grass.
  for (let y = 44; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const n = noise(x, y);
      const patch = Math.sin(x * 0.07) + Math.sin(y * 0.11 + x * 0.03);
      px(x, y, n > 0.965 ? '#6bb368' : n < 0.05 ? '#2c6b52' : patch > 0.7 ? '#43905c' : patch < -0.9 ? '#357a57' : '#3c8559');
    }
  }
  for (let i = 0; i < 150; i++) { // tufts
    const [x, y] = [Math.floor(noise(i, 7) * 316), 48 + Math.floor(noise(i, 8) * 128)];
    px(x, y, '#2c6b52', 1, 2); px(x + 2, y, '#2c6b52', 1, 2); px(x + 1, y + 1, '#6bb368', 1, 2);
  }
  // Path with a dark edge and small stones.
  for (let y = 44; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      if (!inPath(x, y)) continue;
      const edge = !inPath(x, y - 1) || !inPath(x - 1, y) || !inPath(x + 1, y) || !inPath(x, y + 1);
      const n = noise(x + 9, y);
      px(x, y, edge ? '#8b6450' : n > 0.96 ? '#e9c795' : n < 0.05 ? '#a87c5d' : '#cfa377');
    }
  }
  for (let i = 0; i < 60; i++) { // paving in the plaza
    const [x, y] = [122 + Math.floor(noise(i, 21) * 74), 94 + Math.floor(noise(i, 22) * 31)];
    if (inPath(x - 2, y - 2) && inPath(x + 7, y + 5)) { px(x, y, '#b98d68', 6, 3); px(x, y, '#e0b98a', 5, 1); }
  }
  for (let i = 0; i < 70; i++) { // flowers
    const [x, y] = [Math.floor(noise(i, 11) * 314), 50 + Math.floor(noise(i, 12) * 124)];
    if (inPath(x, y) || inPath(x + 3, y + 3) || (x > RIVER.x - 6 && x < RIVER.x + RIVER.w + 3)) continue;
    const color = ['#ff8fa3', '#ffd166', '#c9b6ff', '#ffffff'][i % 4]!;
    px(x + 1, y, color); px(x, y + 1, color, 3, 1); px(x + 1, y + 2, color); px(x + 1, y + 1, '#fff6c8');
  }
  // River with banks.
  for (let y = 44; y < VIEW_H; y++) {
    const sway = Math.round(Math.sin(y * 0.09) * 2);
    px(RIVER.x - 3 + sway, y, '#8b6450', 3); px(RIVER.x - 1 + sway, y, '#5a4256', 2);
    px(RIVER.x + sway, y, '#2f6fb0', RIVER.w); px(RIVER.x + sway, y, '#1f4b86', 4); px(RIVER.x + sway + 4, y, '#275d9c', 4);
    px(RIVER.x + RIVER.w + sway, y, '#8b6450', 3);
  }
  // Stone wall.
  for (let y = 28; y < 48; y += 5) {
    for (let x = -((y / 5) % 2) * 6; x < VIEW_W; x += 12) {
      const n = noise(x, y);
      px(x, y, n > 0.6 ? '#6f6a93' : n > 0.3 ? '#625d86' : '#575278', 11, 4);
      px(x, y, '#8a86ad', 10, 1); px(x + 11, y, '#383358', 1, 5); px(x, y + 4, '#383358', 12, 1);
    }
  }
  for (let x = 0; x < VIEW_W; x += 14) { px(x, 23, '#383358', 10, 6); px(x + 1, 24, '#7d78a2', 8, 5); px(x + 1, 24, '#a29ec2', 8, 1); }
  c.fillStyle = 'rgba(20,12,50,0.35)';
  c.fillRect(0, 48, VIEW_W, 3);
});

export const bridge = () => canvas(BRIDGE.w, BRIDGE.h + 10, (c) => {
  const px = (x: number, y: number, color: string, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  px(4, 24, 'rgba(15,20,60,0.55)', 36, 8);
  px(0, 3, '#4a2a2c', 44, 22);
  for (let x = 1; x < 43; x += 5) { px(x, 4, '#a86f48', 4, 19); px(x, 4, '#c98f5e', 1, 19); px(x + 1, 9 + (x % 3) * 3, '#8c5839', 2, 1); }
  for (const y of [0, 21]) { px(0, y, '#4a2a2c', 44, 5); px(0, y + 1, '#d9a066', 44, 2); }
  for (const x of [0, 20, 40]) for (const y of [0, 20]) { px(x, y, '#4a2a2c', 4, 8); px(x + 1, y, '#e8b878', 2, 5); }
});

export const house = () => canvas(66, 58, (c) => {
  const px = (x: number, y: number, color: string, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  px(6, 26, '#2a1838', 54, 31); px(7, 27, '#e8c79a', 52, 29); px(7, 27, '#b98d68', 52, 3); px(7, 50, '#b98d68', 52, 6);
  for (const x of [7, 30, 56]) { px(x, 27, '#6b3f34', 3, 29); }
  // Roof in rows of tiles.
  for (let y = 0; y < 28; y++) {
    const inset = Math.max(0, 11 - Math.floor(y * 0.42));
    px(inset, y, '#2a1838', 66 - inset * 2, 1);
    if (y > 0 && y < 27) for (let x = inset + 1; x < 65 - inset; x++) {
      const row = Math.floor(y / 4);
      const seam = (x + row * 3) % 7 === 0;
      px(x, y, y % 4 === 3 || seam ? '#285a78' : y % 4 === 0 ? '#5fb0c4' : '#3b86a0');
    }
  }
  px(46, 0, '#2a1838', 9, 12); px(47, 1, '#9b5a4a', 7, 10); px(47, 1, '#c97b60', 7, 2);
  px(35, 36, '#2a1838', 13, 21); px(36, 37, '#8c4a3a', 11, 19); px(36, 37, '#b3654a', 2, 19); px(44, 46, '#ffd166', 2, 2);
  px(13, 34, '#2a1838', 14, 12); px(14, 35, '#ffd98a', 12, 10); px(19, 35, '#6b3f34', 2, 10); px(14, 39, '#6b3f34', 12, 1); px(15, 36, '#fff3c4', 3, 2);
  px(12, 46, '#6b3f34', 16, 3); px(14, 45, '#ff8fa3', 2, 2); px(19, 45, '#ffd166', 2, 2); px(23, 45, '#ff8fa3', 2, 2);
  // Gear sign: this is an inventor's workshop.
  px(50, 34, '#2a1838', 8, 8); px(51, 35, '#ffd166', 6, 6); px(53, 37, '#2a1838', 2, 2);
});

function leafy(size: number, seed: number, dark = '#1f5148', mid = '#2f7a55', light = '#5fb56a') {
  return (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const [dx, dy] = [(x - size / 2 + 0.5) / (size / 2), (y - size / 2 + 0.5) / (size / 2)];
      const r = dx * dx + dy * dy + Math.sin(Math.atan2(dy, dx) * 9 + seed) * 0.07;
      if (r > 1) continue;
      const lightness = -dx * 0.5 - dy * 0.8 + (noise(x >> 1, (y >> 1) + seed) - 0.5) * 0.9;
      c.fillStyle = r > 0.88 ? '#142f38' : lightness > 0.45 ? light : lightness > -0.15 ? mid : dark;
      c.fillRect(ox + x, oy + y, 1, 1);
    }
  };
}

export const bigTree = () => canvas(56, 66, (c) => {
  c.fillStyle = 'rgba(15,12,45,0.35)'; c.fillRect(10, 60, 38, 5);
  c.fillStyle = '#2a1838'; c.fillRect(21, 38, 15, 26); c.fillRect(17, 59, 23, 5);
  c.fillStyle = '#7a4a3a'; c.fillRect(22, 38, 13, 25); c.fillRect(18, 60, 21, 3);
  c.fillStyle = '#a0694c'; c.fillRect(23, 38, 3, 24); c.fillStyle = '#5a3432'; c.fillRect(31, 40, 3, 22); c.fillRect(27, 46, 2, 5);
  leafy(30, 1)(c, 0, 14); leafy(30, 4)(c, 26, 14); leafy(38, 2)(c, 9, 0); leafy(24, 3, '#1f5148', '#2f7a55', '#7ac873')(c, 16, 20);
});
export const smallTree = () => canvas(26, 36, (c) => {
  c.fillStyle = 'rgba(15,12,45,0.35)'; c.fillRect(5, 32, 17, 3);
  c.fillStyle = '#2a1838'; c.fillRect(10, 22, 7, 13); c.fillStyle = '#7a4a3a'; c.fillRect(11, 22, 5, 12); c.fillStyle = '#a0694c'; c.fillRect(11, 22, 2, 12);
  leafy(26, 6)(c, 0, 0);
});
export const cloud = () => canvas(64, 30, (c) => {
  for (const [size, x, y, seed] of [[22, 0, 7, 1], [26, 38, 3, 2], [30, 16, 0, 3]] as const) leafy(size, seed, '#1c1836', '#2c2650', '#453c70')(c, x, y);
});
export const bush = () => canvas(16, 14, (c) => leafy(14, 5)(c, 1, 0));

export const well = () => canvas(28, 34, (c) => {
  const px = (x: number, y: number, color: string, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  px(1, 30, 'rgba(15,12,45,0.35)', 26, 4);
  px(4, 6, '#2a1838', 3, 16); px(21, 6, '#2a1838', 3, 16); px(5, 6, '#a0694c', 1, 16); px(22, 6, '#a0694c', 1, 16);
  px(1, 4, '#2a1838', 26, 6); px(4, 0, '#2a1838', 20, 6); px(5, 1, '#c97b60', 18, 4); px(2, 5, '#9b5a4a', 24, 4); px(5, 1, '#e39a78', 18, 1);
  px(13, 10, '#e9c795', 1, 7); px(11, 15, '#6b3f34', 5, 4);
  px(2, 18, '#2a1838', 24, 14); px(3, 19, '#8a86ad', 22, 12); px(5, 19, '#1f4b86', 18, 4); px(7, 20, '#5fa3d8', 6, 1);
  for (const [x, y] of [[3, 24], [10, 24], [17, 24], [6, 28], [13, 28], [20, 28]] as const) { px(x, y, '#b5b1d2', 6, 1); px(x + 6, y, '#575278', 1, 4); px(x, y + 3, '#575278', 7, 1); }
});

export const barrels = () => canvas(34, 30, (c) => {
  const barrel = (x: number, y: number) => {
    c.fillStyle = '#2a1838'; c.fillRect(x, y, 15, 18);
    c.fillStyle = '#a0694c'; c.fillRect(x + 1, y + 1, 13, 16);
    c.fillStyle = '#c98f5e'; c.fillRect(x + 3, y + 1, 3, 16);
    c.fillStyle = '#7a4a3a'; c.fillRect(x + 11, y + 1, 3, 16);
    c.fillStyle = '#575278'; c.fillRect(x + 1, y + 5, 13, 2); c.fillRect(x + 1, y + 12, 13, 2);
    c.fillStyle = '#f4ead0'; c.fillRect(x + 2, y + 1, 11, 3);
  };
  c.fillStyle = 'rgba(15,12,45,0.35)'; c.fillRect(1, 26, 32, 4);
  barrel(9, 0); barrel(1, 10); barrel(18, 10);
});

export const board = () => canvas(30, 28, (c) => {
  const px = (x: number, y: number, color: string, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  px(3, 25, 'rgba(15,12,45,0.35)', 24, 3);
  for (const x of [4, 23]) { px(x, 4, '#2a1838', 4, 23); px(x + 1, 4, '#a0694c', 2, 22); }
  px(0, 2, '#2a1838', 30, 18); px(1, 3, '#c98f5e', 28, 16); px(1, 3, '#e8b878', 28, 1); px(1, 0, '#2a1838', 28, 3); px(2, 1, '#9b5a4a', 26, 2);
  px(4, 6, '#fff6dc', 10, 11); px(16, 5, '#fff6dc', 10, 9);
  for (let i = 0; i < 4; i++) { px(5, 8 + i * 2, '#7d78a2', 7 - (i % 2) * 2, 1); if (i < 3) px(17, 7 + i * 2, '#7d78a2', 7 - (i % 2) * 2, 1); }
});

/** open: 0 closed to 1 fully open. */
export const gate = (open: number) => canvas(56, 48, (c) => {
  const px = (x: number, y: number, color: string, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  px(10, 14, '#150d33', 36, 34);
  // Festival light behind the gate.
  px(12, 16, '#ff9b5a', 32, 32); px(16, 22, '#ffc873', 24, 26); px(21, 30, '#ffeeb0', 14, 18);
  const w = Math.round(17 * (1 - open * 0.82));
  for (const side of [0, 1]) {
    const x = side ? 45 - w : 11;
    px(x, 15, '#2a1838', w, 33);
    if (w > 4) { px(x + 1, 16, '#8c3a44', w - 2, 32); for (let i = 3; i < w - 1; i += 4) px(x + i, 16, '#6a2738', 1, 32); px(x + 1, 24, '#ffd166', w - 2, 2); px(x + 1, 39, '#ffd166', w - 2, 2); }
  }
  for (const x of [4, 45]) { px(x, 10, '#2a1838', 8, 38); px(x + 1, 10, '#d0453c', 6, 37); px(x + 1, 10, '#f07a5a', 2, 37); px(x, 43, '#2a1838', 8, 5); px(x + 1, 44, '#575278', 6, 4); }
  px(0, 3, '#2a1838', 56, 8); px(1, 4, '#d0453c', 54, 5); px(1, 4, '#f07a5a', 54, 1); px(3, 0, '#2a1838', 50, 4); px(4, 1, '#3b86a0', 48, 2);
  px(22, 7, '#2a1838', 12, 8); px(23, 8, '#ffd166', 10, 6); px(26, 9, '#c22f3a', 4, 4);
});

export const lantern = (lit: boolean) => canvas(12, 30, (c) => {
  const px = (x: number, y: number, color: string, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  px(3, 28, 'rgba(15,12,45,0.35)', 7, 2);
  px(5, 12, '#2a1838', 3, 17); px(6, 12, '#a0694c', 1, 16);
  px(1, 1, '#2a1838', 10, 13); px(4, 0, '#2a1838', 4, 1);
  const [body, light, rib] = lit ? ['#ff8a3d', '#ffe9a0', '#ffb84d'] : ['#7d4a5c', '#9b6475', '#6a3b50'];
  px(2, 2, body, 8, 11); px(4, 3, light, 4, 9); px(2, 5, rib, 8, 1); px(2, 9, rib, 8, 1);
});

export const glow = (radius: number, color: [number, number, number]) => canvas(radius * 2, radius * 2, (c) => {
  // Stepped rings keep the light in pixel-art style.
  for (let i = 6; i > 0; i--) {
    c.fillStyle = `rgba(${color.join(',')},0.075)`;
    c.beginPath();
    c.arc(radius, radius, (radius * i) / 6, 0, Math.PI * 2);
    c.fill();
  }
});

export const fence = () => canvas(20, 14, (c) => {
  const px = (x: number, y: number, color: string, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  px(0, 4, '#2a1838', 20, 4); px(0, 5, '#c98f5e', 20, 2); px(0, 9, '#2a1838', 20, 3); px(0, 10, '#a0694c', 20, 1);
  for (const x of [2, 12]) { px(x, 0, '#2a1838', 5, 14); px(x + 1, 1, '#c98f5e', 3, 12); px(x + 1, 1, '#e8b878', 1, 12); }
});
