/** A cutscene is data (content/cutscenes): shots in order, each with a drawn scene and a few lines. */
export type Speaker = 'narrator' | 'kai' | 'hush' | 'voice';
export interface Line {
  who: Speaker;
  say: string;
  vi: string;
  /** Goes on by itself after this many seconds. Without it, the line waits for the player. */
  auto?: number;
  shout?: boolean;
}
export interface Shot {
  scene: string;
  /** Seconds of picture before the first line. */
  wait?: number;
  /** Seconds of picture after the last line. */
  after?: number;
  lines: Line[];
}
export interface Cutscene { id: string; title: string; shots: Shot[] }

const LETTERS_PER_SECOND = 32;

/** Keeps time for a cutscene. It draws nothing, so it can be tested without a browser. */
export class CutscenePlayer {
  shotIndex = 0;
  /** Seconds since the shot began. */
  t = 0;
  /** -1 before the first line; lines.length after the last one. */
  line = -1;
  lineT = 0;
  private full = false;
  /** The last shot stays on screen, so the ending can offer choices. */
  ended = false;

  constructor(readonly script: Cutscene) {}

  get shot(): Shot { return this.script.shots[this.shotIndex]!; }
  get current(): Line | null { return this.shot.lines[this.line] ?? null; }
  get typed(): number {
    const line = this.current;
    return !line ? 0 : this.full ? line.say.length : Math.min(line.say.length, Math.floor(this.lineT * LETTERS_PER_SECOND));
  }
  get waiting(): boolean {
    const line = this.current;
    return line !== null && line.auto === undefined && this.typed === line.say.length;
  }

  tick(dt: number) {
    this.t += dt;
    this.lineT += dt;
    const { lines, wait = 0, after = 0 } = this.shot;
    if (this.line === -1) { if (this.t >= wait) this.go(); }
    else if (this.line >= lines.length) { if (this.lineT >= after) this.nextShot(); }
    else {
      const { auto, say } = lines[this.line]!;
      if (auto !== undefined && this.lineT >= say.length / LETTERS_PER_SECOND + auto) this.go();
    }
  }

  /** The player's button: first finish the text, then move on. */
  next() {
    if (this.current && this.typed < this.current.say.length) this.full = true;
    else if (this.current) this.go();
    else if (this.line === -1 && this.shot.lines.length) this.go();
    else this.nextShot();
  }

  private go() {
    this.line++;
    this.lineT = 0;
    this.full = false;
    if (this.line >= this.shot.lines.length && !this.shot.after) this.nextShot();
  }

  private nextShot() {
    if (this.shotIndex === this.script.shots.length - 1) {
      this.ended = true;
      return;
    }
    this.shotIndex++;
    this.t = 0;
    this.line = -1;
    this.lineT = 0;
    this.full = false;
  }
}
