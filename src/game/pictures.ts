import { blazePicture } from './fighters/blaze';
import { grumblePicture } from './fighters/grumble';
import { vesperPicture } from './fighters/vesper';
import { voltPicture } from './fighters/volt';
import type { Canvas } from './pixelArt';

const DRAW: Record<string, () => Canvas> = { volt: voltPicture, grumble: grumblePicture, vesper: vesperPicture, blaze: blazePicture };
/** Where the face is in each picture: left, top and size. */
const FACE: Record<string, [x: number, y: number, size: number]> = { blaze: [38, 24, 22], volt: [48, 31, 24], grumble: [78, 44, 30], vesper: [70, 48, 26] };

function copy(source: Canvas, x: number, y: number, w: number, h: number): Canvas {
  const node = document.createElement('canvas');
  node.width = w;
  node.height = h;
  node.getContext('2d')!.drawImage(source, -x, -y);
  return node;
}

const cache = new Map<string, Canvas>();
function picture(id: string) {
  if (!cache.has(id)) cache.set(id, DRAW[id]!());
  return cache.get(id)!;
}

/** A standing boss for the menu, the same drawing as in the fight. */
export function bossPicture(id: string): Canvas {
  const p = picture(id);
  return copy(p, 0, 0, p.width, p.height);
}
export function facePicture(id: string): Canvas {
  const [x, y, size] = FACE[id]!;
  const c = copy(picture(id), x, y, size, size);
  c.className = 'hud-face';
  return c;
}
