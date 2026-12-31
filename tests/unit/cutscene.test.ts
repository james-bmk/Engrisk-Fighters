import { describe, expect, it } from 'vitest';
import opening from '../../content/cutscenes/opening.json';
import { CutscenePlayer, type Cutscene } from '../../src/core/cutscene/cutscene';

const script = opening as Cutscene;
const run = (p: CutscenePlayer, seconds: number) => { for (let i = 0; i < seconds * 60; i++) p.tick(1 / 60); };
const small = (): CutscenePlayer => new CutscenePlayer({ id: 'x', title: 'X', shots: [
  { scene: 'a', wait: 1, lines: [{ who: 'kai', say: 'Hello there', vi: 'Chào' }] },
  { scene: 'b', wait: 0.5, after: 1, lines: [{ who: 'kai', say: 'Hey', vi: 'Này', auto: 0.5 }] },
  { scene: 'c', lines: [] },
] });

describe('cutscene player', () => {
  it('waits for the player on a normal line, however long that takes', () => {
    const p = small();
    run(p, 0.5);
    expect(p.current).toBeNull();
    run(p, 60);
    expect(p.shot.scene).toBe('a');
    expect(p.waiting).toBe(true);
  });

  it('first finishes the text, then goes on', () => {
    const p = small();
    run(p, 1.1);
    expect(p.typed).toBeLessThan(11);
    p.next();
    expect(p.typed).toBe(11);
    expect(p.shot.scene).toBe('a');
    p.next();
    expect(p.shot.scene).toBe('b');
  });

  it('plays an automatic line and the picture after it without a press', () => {
    const p = small();
    p.next(); p.next(); p.next();
    expect(p.shot.scene).toBe('b');
    run(p, 1.3);
    expect(p.shot.scene).toBe('b');
    expect(p.current).toBeNull();
    run(p, 1.2);
    expect(p.shot.scene).toBe('c');
  });

  it('stays on the last shot at the end', () => {
    const p = small();
    for (let i = 0; i < 40; i++) p.next();
    run(p, 5);
    expect(p.shot.scene).toBe('c');
    expect(p.ended).toBe(true);
  });
});

describe('opening script', () => {
  const lines = script.shots.flatMap((s) => s.lines);
  it('has short English lines, each with Vietnamese help', () => {
    for (const { say, vi } of lines) {
      expect(vi.trim(), say).not.toBe('');
      for (const sentence of say.split(/[.!?]+/)) expect(sentence.trim().split(/\s+/).length, sentence).toBeLessThanOrEqual(8);
    }
  });
  it('keeps the warning that the whole story depends on, before the unknown voice speaks', () => {
    const warning = lines.findIndex((l) => l.who === 'kai' && l.say === "Don't trust the voice!");
    expect(warning).toBeGreaterThan(-1);
    expect(lines.findIndex((l) => l.who === 'voice')).toBeGreaterThan(warning);
  });
});
