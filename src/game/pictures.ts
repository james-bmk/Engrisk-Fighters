import { blazePicture } from './fighters/blaze';
import { bramblePicture } from './fighters/bramble';
import { grumblePicture } from './fighters/grumble';
import { nixPicture } from './fighters/nix';
import { rivetPicture } from './fighters/rivet';
import { vesperPicture } from './fighters/vesper';
import { voltPicture } from './fighters/volt';
import type { Canvas } from './pixelArt';

const DRAW: Record<string, () => Canvas> = { volt: voltPicture, grumble: grumblePicture, vesper: vesperPicture, nix: nixPicture, bramble: bramblePicture, rivet: rivetPicture, blaze: blazePicture };
/** Where the face is in each picture: left, top and size. */
const FACE: Record<string, [x: number, y: number, size: number]> = { blaze: [38, 24, 22], volt: [48, 31, 24], grumble: [78, 44, 30], vesper: [70, 48, 26], nix: [56, 41, 22], bramble: [73, 43, 32], rivet: [71, 53, 24] };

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
