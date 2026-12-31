/* eslint-disable @typescript-eslint/no-explicit-any */
export interface BotOptions { element: string; smart: number; react: number; until: string; seconds: number; difficulty?: string; seed?: number; patch?: Record<string, unknown> }

/**
 * Plays the adventure with the keyboard, inside the page, faster than real time.
 * It walks, fights, answers and reads like a player; it never changes the game's state.
 */
export async function playHush(o: BotOptions): Promise<any> {
  const hush = (window as any).__test.hush;
  const TILE = 16;
  const held = new Set<string>();
  const key = (code: string, type: 'keydown' | 'keyup') => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
  const press = (code: string) => { key(code, 'keydown'); key(code, 'keyup'); };
  const hold = (codes: string[]) => {
    for (const c of [...held]) if (!codes.includes(c)) { key(c, 'keyup'); held.delete(c); }
    for (const c of codes) if (!held.has(c)) { key(c, 'keydown'); held.add(c); }
  };
  const id = (name: string) => document.querySelector<HTMLButtonElement>(`#game [data-testid="${name}"], [data-testid="${name}"]`);
  const rest = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const log: string[] = [];
  const stats = { deaths: 0, asked: 0, missed: 0, typed: 0, ticks: 0, chests: 0, draws: 0 };
  let last = '';
  const note = (text: string) => { if (text !== last) { last = text; log.push(`${Math.round(stats.ticks / 60)}s ${text}`); } };

  // The same seed plays the same game: only the player's steps move the time.
  let s = (o.seed ?? 1) >>> 0;
  const random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  hush.manual(true);
  hush.begin(o.element, { difficulty: o.difficulty ?? 'easy', ...o.patch });
  const end = Date.now() + o.seconds * 1000;
  const blockedBy = (w: any) => {
    const exits = new Map<string, string>();
    for (const p of w.area.spec.props) if (p.type === 'exit') for (let i = 0; i < (p.w ?? 1); i++) exits.set(`${p.x + i},${p.y}`, p.id);
    return exits;
  };
  /** Shortest walk over open tiles, to a tile that `at` accepts. */
  const path = (w: any, at: (x: number, y: number) => boolean, exit = '') => {
    const exits = blockedBy(w);
    const start: [number, number] = [Math.floor(w.hero.x / TILE), Math.floor(w.hero.y / TILE)];
    const from = new Map<string, string>([[String(start), '']]);
    const queue = [start];
    for (const [x, y] of queue) {
      if (at(x, y)) { const steps: [number, number][] = []; let k = `${x},${y}`; while (k) { steps.unshift(k.split(',').map(Number) as [number, number]); k = from.get(k)!; } return steps; }
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
        const k = `${x + dx},${y + dy}`;
        const tile = w.area.grid[y + dy]?.[x + dx];
        if (from.has(k) || !tile || !'.,_=^'.includes(tile) || w.blocks.has(k) || (exits.has(k) && exits.get(k) !== exit)) continue;
        from.set(k, `${x},${y}`);
        queue.push([x + dx, y + dy]);
      }
    }
    return null;
  };
  const toProp = (w: any, p: any) => path(w, (x, y) => (p.type === 'exit' ? x >= p.x && x < p.x + (p.w ?? 1) && y === p.y : Math.abs(y - p.y) + Math.max(0, p.x - x, x - (p.x + (p.w ?? 1) - 1)) <= 1), p.id);

  let plan = false;
  let aim: { id: string; area: string; step: number } | undefined;
  let stuck = 0;
  let spot = '';
  let skip = new Set<string>();
  const fixed = new Set<string>();
  let turn = 0;
  const draw = async () => { stats.draws++; await rest(); };
  while (Date.now() < end) {
    // Drawing is the slow part without a graphics card, so the page draws only now and then.
    if (hush.busy() || ++turn % 12 === 0) await draw(); else await Promise.resolve();
    const save = hush.save();
    if (id('the-end')) { id('stay')!.click(); await rest(); return { over: 'ending', log, stats, save: hush.save() }; }
    if (save.flags.includes(o.until)) return { over: o.until, log, stats, save };
    // Screens first.
    if (id('ending')) { note('choose the ending'); id('ending-name-0')!.click(); continue; }
    if (id('challenge')) {
      hold([]);
      const { question, result } = hush.asking();
      if (result) { if (!result.correct) stats.missed++; id('unleash')!.click(); continue; }
      stats.asked++;
      const right = random() < o.smart;
      if (question.typed) {
        stats.typed++;
        const input = document.querySelector<HTMLInputElement>('[data-testid=answer]')!;
        input.value = right ? question.options[question.answerIndex] : 'I do not know';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        id('check')!.click();
      } else { const wrong = [...document.querySelectorAll<HTMLButtonElement>('.option:enabled')].filter((b) => b.dataset.testid !== `option-${question.answerIndex}`); (right || !wrong.length ? id(`option-${question.answerIndex}`)! : wrong[0]!).click(); }
      continue;
    }
    const next = ['talk-next', 'chapter-next', 'reward-next', 'skill-next', 'wake'].map(id).find(Boolean);
    if (next) { hold([]); if (next.dataset.testid === 'wake') { stats.deaths++; note('fell'); } next.click(); continue; }
    if (hush.busy()) { hold([]); await new Promise((r) => setTimeout(r, 30)); continue; }
    // Spend points and wear better things.
    if (save.points > 0 && !fixed.has(`${save.level}`)) {
      fixed.add(`${save.level}`);
      hold([]);
      press('KeyT');
      const best = [...document.querySelectorAll<HTMLButtonElement>('[data-testid^="improve"]:enabled')];
      best[save.level % Math.max(1, best.length)]?.click();
      press('Escape');
      continue;
    }
    const worth = (i: any) => (i ? i.level + i.rarity * 4 : -1);
    const better = save.bag.find((i: any) => !fixed.has(`i${i.uid}`));
    if (better) {
      fixed.add(`i${better.uid}`);
      hold([]);
      press('KeyB');
      id(`bag-${save.bag.indexOf(better)}`)?.click();
      const wear = id('wear');
      const slot = Object.values(save.equip) as any[];
      if (wear && worth(better) >= Math.min(...slot.map(worth))) wear.click();
      press('Escape');
      continue;
    }
    const w = hush.world();
    const h = w.hero;
    const area = w.area.spec;
    if (stats.ticks % 12 === 0) plan = random() < o.react;
    const dirs = (dx: number, dy: number, slack = 3) => [...(Math.abs(dx) > slack ? [dx > 0 ? 'KeyD' : 'KeyA'] : []), ...(Math.abs(dy) > slack ? [dy > 0 ? 'KeyS' : 'KeyW'] : [])];
    const go = (steps: [number, number][] | null) => {
      if (!steps) return hold([]);
      const [x, y] = steps[1] ?? steps[0]!;
      const [dx, dy] = [x * TILE + 8 - h.x, y * TILE + 9 - h.y];
      // One axis at a time around corners.
      hold(dirs(dx, dy, steps.length > 1 ? 2.5 : 1.5));
    };
    if (h.hp < w.info.stats.maxHp * 0.4 && save.potions > 0) press('KeyR');
    const foes = w.foes.filter((f: any) => f.hp > 0 && f.state !== 'idle' && f.state !== 'sleep').map((f: any) => ({ f, d: Math.hypot(f.x - h.x, f.y - h.y) })).sort((a: any, b: any) => a.d - b.d);
    const near = foes.find((x: any) => x.d < 150);
    let slow = false;
    if (near) {
      const { f, d } = near;
      note(`fight ${f.kind} in ${area.id}`);
      const danger = w.zones.find((z: any) => z.side === 'foe' && Math.hypot(z.x - h.x, z.y - h.y) < z.r + 8);
      slow = true;
      if (danger && plan) { hold(dirs((h.x - danger.x) || 9, (h.y - danger.y) * 2, 0)); press('KeyL'); }
      else if (plan && d < 60 && foes.some((x: any) => x.f.state === 'wind' && x.f.t < 10)) hold(['KeyK']);
      else if (d < 26 + (f.spec.size ?? 8) * 0.5) {
        const face = Math.abs(f.x - h.x) > Math.abs(f.y - h.y) ? (f.x > h.x ? 'KeyD' : 'KeyA') : f.y > h.y ? 'KeyS' : 'KeyW';
        hold([face]);
        press('KeyJ');
      } else go(path(w, (x, y) => x === Math.floor(f.x / TILE) && y === Math.floor(f.y / TILE)) ?? null);
      if (d < 90 && plan) for (const k of ['KeyI', 'KeyO', 'KeyP', 'KeyU']) press(k);
    } else {
      const shown = new Set<string>(hush.shown());
      const list = area.props.filter((p: any) => shown.has(p.id) && !skip.has(p.id) && (['sign', 'shop'].includes(p.type) || (p.type === 'chest' && save.bag.length >= 24) ? false : !hush.done(p.id)) && ['captive', 'chest', 'camp', 'shrine', 'stone', 'key', 'crystal', 'foes', 'boss', 'door'].includes(p.type) && !(p.type === 'door' && (p.lock === 'key' ? save.keys < 1 : p.lock !== 'rune' || p.needs?.some((n: string) => !save.flags.includes(n)))));
      // Keeps walking to one of several equal goals: the nearest one can change halfway, for ever, on two sides of a river.
      const wanted = hush.goal();
      const spec = (p: any) => area.props.find((q: any) => q.id === p);
      if (!aim || aim.area !== area.id || aim.step !== save.step || hush.done(aim.id) || spec(aim.id)?.type !== spec(wanted)?.type) aim = { id: wanted, area: area.id, step: save.step };
      const goal = spec(aim.id);
      const ways = list.map((p: any) => ({ p, steps: toProp(w, p) })).filter((x: any) => x.steps).sort((a: any, b: any) => a.steps.length - b.steps.length);
      const goalWay = goal && toProp(w, goal);
      const extra = ways.find((x: any) => (x.p.type === 'chest' && x.steps.length < 18) || (x.p.type === 'camp' && x.steps.length < 14));
      const pick = extra ?? (goalWay ? { p: goal, steps: goalWay } : ways.find((x: any) => x.p.type !== 'chest') ?? ways[0]);
      // The hero's own stone wall may stand all around.
      if (!pick && w.walls.length) { hold([]); hush.step(4); stats.ticks += 4; continue; }
      if (!pick) return { over: 'nowhere to go', log, stats, save, area: area.id, goal: goal?.id, at: [h.x / TILE, h.y / TILE] };
      note(`${pick.p.type} ${pick.p.id} in ${area.id} (step ${save.step})`);
      go(pick.steps);
      if (pick.p.type === 'crystal' && pick.steps.length < 2) { hold(dirs(pick.p.x * TILE + 8 - h.x, pick.p.y * TILE + 8 - h.y)); press('KeyJ'); } else if (hush.near() === pick.p.id) {
        hold([]);
        if (pick.p.type === 'chest') stats.chests++;
        press('KeyE');
      }
      const now = `${Math.round(h.x / 6)},${Math.round(h.y / 6)}`;
      stuck = now === spot ? stuck + 1 : 0;
      spot = now;
      if (stuck > 400) return { over: 'stuck', log, stats, save, area: area.id, pick: pick.p.id, at: [h.x / TILE, h.y / TILE], steps: pick.steps.slice(0, 4), near: hush.near() };
    }
    const n = slow ? 3 : 4;
    hush.step(n);
    stats.ticks += n;
  }
  return { over: 'time', log, stats, save: hush.save(), busy: hush.busy(), area: hush.world()?.area.spec.id, at: [hush.world()?.hero.x / TILE, hush.world()?.hero.y / TILE], screen: document.body.innerText.slice(0, 300) };
}
