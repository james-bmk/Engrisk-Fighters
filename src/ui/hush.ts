import './hush.css';
import { ELEMENTS, FOES, ITEMS, QUESTS, STORY, WORLD, areaSpec, elementSpec, type EndingLine, type Quest } from '../core/hush/content';
import { cooldownTicks, ENERGY, type Foe, type HeroInfo, type World } from '../core/hush/engine';
import { BAG_SIZE, baseOf, dustOf, heroStats, MAX_PLUS, nameOf, sellPrice, statOf, upgradeCost, type Loot } from '../core/hush/loot';
import { TILE, type Area } from '../core/hush/map';
import { questCount, questState } from '../core/hush/quests';
import { activeRanks, has, MAX_RANK, xpToNext, type HushSave, type Level } from '../core/hush/save';
import { SKILL_KEYS, SLOTS, type Element, type Item, type Prop, type SkillKey, type Slot, type StatKey } from '../core/hush/types';
import { VILLAGERS, villager } from '../game/cutscene/cast';
import { foeFrames, heroFrames, kaiFrames, spirit } from '../game/hush/foeArt';
import { iconArt, potionArt } from '../game/hush/worldArt';
import { canvas, type Canvas } from '../game/pixelArt';
import { el } from './dom';
import { button } from './study';

/** Interface text of the adventure. */
export const T = {
  chapter: 'CHAPTER', goal: 'GOAL', level: 'Level', back: 'Back', close: 'Close (Esc)', next: 'Continue (Enter)',
  choose: 'Choose your element', chooseVi: 'Chọn một hệ. Em sẽ dùng hệ này trong cả cuộc phiêu lưu.', name: 'Your name', start: 'Begin the adventure', strong: 'Strong against',
  bag: 'Bag (B)', skills: 'Skills (T)', map: 'Map (M)', quests: 'Quests (Q)', questsVi: 'Tìm người có dấu ! trên đầu. Dấu vàng: có việc cần nhờ em. Dấu xanh: quay lại nhận quà.', questDone: 'Done', questReady: 'Go back to', questNew: (area: string) => `Somebody needs help: ${area}`, questOpen: 'New quest', questBag: 'Make room in your bag first. Then come back!', questBagVi: 'Túi đang đầy. Em mở túi (B), bán hoặc phá bớt đồ rồi quay lại nhận quà nhé.', wearing: 'Wearing', empty: 'Empty', slots: { weapon: 'Weapon', armor: 'Armor', boots: 'Boots', charm: 'Charm' } as Record<Slot, string>,
  wear: 'Wear', off: 'Take off', breakIt: (n: number) => `Break: +${n} dust`, sell: (n: number) => `Sell: +${n} coins`, plus: (n: number) => `Upgrade: ${n} dust`, sure: 'Press again',
  bagEmpty: 'Your bag is empty. Beat monsters and open chests!', pick: 'Choose an item to see more.', now: 'Now', drink: 'Drink (R)',
  points: (n: number) => `${n} skill ${n === 1 ? 'point' : 'points'}`, rank: 'Rank', locked: 'Not found yet', improve: 'Improve', stolen: 'Stolen!',
  rankVi: 'Mỗi lần lên level em được 1 điểm. Bậc 3: skill rộng hơn. Bậc 5: hồi nhanh hẳn.',
  shop: "Penny's Cart", shopVi: 'Bán đồ thừa lấy xu, mua bình máu để dành.', buy: (n: number) => `Buy a potion: ${n} coins`,
  travel: 'Travel to a campfire', travelVi: 'Bấm vào một lửa trại đã thắp để tới đó.', noFires: 'Light a campfire first.',
  won: 'You found', bagFull: 'Your bag is full. The chest keeps it for you.', bagFullVi: 'Em mở túi (B), bán hoặc phá bớt đồ, rồi quay lại lấy. Không cần trả lời lại.', take: 'Take your item', newSkill: 'NEW SKILL', press: 'Press',
  paused: 'PAUSED', resume: 'Resume', menu: 'Main Menu', restart: 'Start a new adventure', restartSure: 'Press again: this deletes the old one', difficulty: 'Monsters', levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' } as Record<Level, string>,
  help: 'WASD walk · J attack · K block · L roll · I O P skills · U Ultimate · E open, talk · R potion · B bag · T skills · M map · Q quests · Esc pause',
  fell: 'You fell...', softerVi: 'Lần này quái đánh nhẹ hơn một chút. Em thử lại nhé!', fellVi: 'Không sao cả! Em tỉnh lại bên lửa trại và không mất gì.', wake: 'Get up (Enter)',
  theEnd: 'THE END', stats: (s: HushSave) => `${T.level} ${s.level}  ·  ${s.kills} monsters beaten  ·  ${s.flags.filter((f) => f.startsWith('chest:')).length} chests opened`, stay: 'Keep exploring', other: { destroy: 'There is another ending: what if you give him his name back?', name: 'There is another ending: what if you destroy the mask?' }, otherAsk: 'See the other ending',
  uses: { chest: 'Open', npc: 'Talk', captive: 'Give the voice back', shrine: 'Touch', stone: 'Read', sign: 'Read', shop: 'Shop', camp: 'Light the fire', key: 'Take the key', door: 'Open', find: 'Look' } as Partial<Record<Prop['type'], string>>, rest: 'Rest', opened: 'Empty chest',
  ask: { chest: 'The chest asks you...', captive: 'Find the right words', door: 'The stone asks you...', quest: 'One question before your reward', ultimate: 'ULTIMATE! Use your English' },
  good: { chest: 'Right! The chest opens!', captive: 'Right! The voice comes back!', door: 'Right! The door opens!', quest: 'Right! Here is your reward!', ultimate: '' },
  unsure: 'Interesting! One more question to be sure.', unsureVi: 'Game chưa chắc câu của em đúng hay sai, nên không tính là sai. Em chọn đáp án cho một câu nữa để đi tiếp nhé.',
  missed: 'Good try! Look at the answer, then try another one.', again: 'Another question (Enter)', done: { chest: 'Open it! (Enter)', captive: 'Listen (Enter)', door: 'Go on (Enter)', quest: 'Take it (Enter)', ultimate: '' },
};
export type AskKind = keyof typeof T.ask;

const vi = (text: string, className = 'vi') => el('p', { className, lang: 'vi' }, text);
const icons = new Map<string, Canvas>();
function icon(item: Item) {
  const base = baseOf(ITEMS, item);
  if (!icons.has(base.id)) icons.set(base.id, iconArt(base.icon, base.color));
  return canvas(30, 30, (c) => c.drawImage(icons.get(base.id)!, 0, 0));
}

export function portraitOf(who: string, hero: Element): Canvas {
  const people: Record<string, () => [Canvas, string]> = {
    Kai: () => [kaiFrames(false).down0!, '#1f5a58'], 'Masked Kai': () => [kaiFrames(true).down0!, '#2a1d4d'],
    Mia: () => [villager(VILLAGERS[1]!), '#24506b'], 'Grandpa Ben': () => [villager(VILLAGERS[2]!), '#3a2b5e'], Lily: () => [villager(VILLAGERS[3]!), '#24506b'], Penny: () => [villager(VILLAGERS[3]!), '#5e3a2b'],
    'Farmer Tom': () => [villager(VILLAGERS[4]!), '#3f5a2b'], 'Ranger Ivy': () => [villager(VILLAGERS[1]!), '#2f5d3a'], Noah: () => [villager(VILLAGERS[0]!), '#24506b'], Sam: () => [villager(VILLAGERS[4]!), '#3a2b5e'],
    'Captain Rosa': () => [villager(VILLAGERS[1]!), '#6b2f3a'], Max: () => [villager(VILLAGERS[0]!), '#5e4a2b'], Nina: () => [villager(VILLAGERS[3]!), '#3a4a7a'],
    Echo: () => [spirit(['#ffffff', '#a8f0ff', '#62b4dc'])[0]!, '#1c3560'], 'Bell Keeper': () => [foeFrames('bellkeeper')[0]!, '#33245c'], Hush: () => [foeFrames('hush')[0]!, '#1a1040'], Orin: () => [foeFrames('hush')[0]!, '#6b5a2a'],
  };
  const [picture, back] = people[who]?.() ?? [heroFrames(hero).down0!, '#5a2a4d'];
  const node = canvas(24, 20, (c) => {
    c.fillStyle = back;
    c.fillRect(0, 0, 24, 20);
    c.fillStyle = 'rgba(255,255,255,0.10)';
    for (let i = 0; i < 24; i++) c.fillRect(i, 19 - ((i * 7) % 11), 1, 20);
    if (who === 'Memory stone' || who === 'Sign') { c.fillStyle = '#7f849e'; c.fillRect(6, 3, 12, 17); c.fillStyle = '#8ff0ff'; for (const y of [7, 11, 15]) c.fillRect(8, y, 8, 1); return; }
    const big = picture.width > 40;
    const top = who === 'Bell Keeper' ? 2 : 3;
    if (big) c.drawImage(picture, picture.width / 2 - 21, top, 42, 35, 0, 0, 24, 20);
    else c.drawImage(picture, Math.round(12 - picture.width / 2), Math.max(1, 20 - picture.height + (picture.height > 18 ? 3 : 0)));
  });
  node.className = 'face';
  return node;
}

/* ---- Screens ---- */
export function createHero(chosen: Element | null, name: string, on: { pick(e: Element, name: string): void; start(name: string): void; back(): void }) {
  const input = el('input', { type: 'text', value: name, maxLength: 14, testid: 'hero-name', placeholder: T.name, spellcheck: false, onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); on.start(input.value); } } });
  input.setAttribute('aria-label', T.name);
  return el('div', { className: 'screen page hush-create', testid: 'hush-create' },
    el('header', {}, button(T.back, on.back, 'back', 'chip'), el('h1', {}, T.choose)), vi(T.chooseVi),
    el('div', { className: 'elements' }, ...ELEMENTS.map((e) => {
      const card = el('button', { type: 'button', className: `element ${chosen === e.id ? 'selected' : ''}`, testid: `element-${e.id}`, onclick: () => on.pick(e.id, input.value) },
        heroFrames(e.id).down0!, el('b', {}, e.name), el('span', {}, e.about), el('span', { className: 'vi', lang: 'vi' }, e.aboutVi),
        el('ul', {}, ...SKILL_KEYS.map((k) => el('li', {}, el('kbd', {}, k.toUpperCase()), e.skills[k].name))), el('small', {}, `${T.strong} ${elementSpec(e.strong).name}`));
      card.style.setProperty('--tone', e.color);
      return card;
    })),
    el('div', { className: 'row' }, input, button(T.start, () => on.start(input.value), 'hush-begin', 'primary small')));
}

export function chapterCard(n: number, done: () => void) {
  const c = STORY.chapters[n - 1]!;
  return el('div', { className: 'screen hush-chapter', testid: 'chapter-card', onclick: done }, el('small', {}, `${T.chapter} ${n}`), el('h1', {}, c.name), vi(c.vi), button(T.next, done, 'chapter-next', 'primary small'));
}

const statLine = (key: StatKey, value: number) => `${ITEMS.stats[key].name} +${value}${ITEMS.stats[key].flat ? '' : '%'}`;
function itemCard(item: Item, compare: Item | null | undefined) {
  const { name, vi: viName } = nameOf(ITEMS, item);
  const rarity = ITEMS.rarity[item.rarity]!;
  const keys = [...new Set([...Object.keys(item.stats), ...Object.keys(compare?.stats ?? {})])] as StatKey[];
  return el('div', { className: `item-card r${item.rarity}` }, el('div', { className: 'item-top' }, icon(item), el('div', {}, el('b', {}, `${name}${item.plus ? ` +${item.plus}` : ''}`), el('span', { lang: 'vi' }, viName), el('small', {}, `${rarity.name} ${T.slots[baseOf(ITEMS, item).slot]}`))),
    el('ul', {}, ...keys.map((k) => {
      const [mine, worn] = [statOf(item, k), compare ? statOf(compare, k) : 0];
      const diff = mine - worn;
      return el('li', {}, mine ? statLine(k, mine) : `${ITEMS.stats[k].name} 0`, ...(compare !== undefined && diff ? [el('em', { className: diff > 0 ? 'up' : 'down' }, `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)}`)] : []));
    })),
    ...(item.perk ? [el('p', { className: 'perk' }, el('b', {}, ITEMS.perks[item.perk].name), ` ${ITEMS.perks[item.perk].text}`), vi(ITEMS.perks[item.perk].vi)] : []));
}

export interface BagActions { select(uid: number | null): void; wear(uid: number): void; off(slot: Slot): void; breakDown(uid: number): void; sell(uid: number): void; upgrade(item: Item): void; drink(): void; buy(): void; tab(name: Panel): void; close(): void }
export type Panel = 'bag' | 'skills' | 'map' | 'quests';
const tabs = (now: Panel, save: HushSave, on: { tab(name: Panel): void; close(): void }) => el('header', {}, ...(['bag', 'skills', 'map', 'quests'] as const).map((t) => button(`${T[t]}${t === 'skills' && save.points ? ` ●` : ''}`, () => on.tab(t), `tab-${t}`, t === now ? 'chip selected' : 'chip')),
  el('span', {}, `${save.name} · ${T.level} ${save.level}`), button(T.close, on.close, 'panel-close', 'chip'));

const purse = (save: HushSave) => el('div', { className: 'purse' }, el('span', { testid: 'coins' }, `${save.coins} coins`), el('span', { testid: 'dust' }, `${save.dust} dust`), el('span', { testid: 'potions' }, `${save.potions} potions`));

/** The bag, and the same list at the shop. */
export function bagScreen(save: HushSave, selected: number | null, shop: boolean, on: BagActions) {
  const stats = heroStats(save);
  const all = [...SLOTS.map((s) => save.equip[s]), ...save.bag].filter((i): i is Item => Boolean(i));
  const item = all.find((i) => i.uid === selected) ?? null;
  const worn = item && save.equip[baseOf(ITEMS, item).slot]?.uid === item.uid;
  const cell = (i: Item | null | undefined, key: string, label = '') => {
    const b = el('button', { type: 'button', className: `cell ${i ? `r${i.rarity}` : ''} ${i && i.uid === selected ? 'selected' : ''}`, testid: key, disabled: !i, title: i ? nameOf(ITEMS, i).name : label, ariaLabel: i ? nameOf(ITEMS, i).name : label || T.empty, onclick: () => on.select(i!.uid) }, ...(i ? [icon(i)] : label ? [el('small', {}, label)] : []));
    if (i?.plus) b.append(el('em', {}, `+${i.plus}`));
    return b;
  };
  const breaking = (label: string, act: () => void, id: string, sure: boolean) => { const b = button(label, () => { if (!sure || b.dataset.sure) act(); else { b.dataset.sure = '1'; b.textContent = T.sure; } }, id, 'chip'); return b; };
  return el('div', { className: 'screen page hush-panel', testid: shop ? 'shop' : 'bag' },
    shop ? el('header', {}, el('h1', {}, T.shop), el('span', { lang: 'vi' }, T.shopVi), button(T.close, on.close, 'panel-close', 'chip')) : tabs('bag', save, on),
    el('div', { className: 'bag-layout' },
      el('section', { className: 'branch' }, el('h2', {}, T.wearing), el('div', { className: 'worn' }, ...SLOTS.map((s) => cell(save.equip[s], `slot-${s}`, T.slots[s]))),
        el('dl', {}, ...([['Health', stats.maxHp], ['Attack', `${Math.round(stats.damage * 100)}%`], ['Skill power', `${Math.round(stats.skill * 100)}%`], ['Armor', `${Math.round(stats.armor * 100)}%`], ['Speed', `${Math.round(stats.speed * 100)}%`], ['Lucky hit', `${Math.round(stats.crit * 100)}%`]] as const).flatMap(([k, v]) => [el('dt', {}, k), el('dd', { testid: `stat-${k.replace(' ', '-').toLowerCase()}` }, String(v))]))),
      el('section', { className: 'branch' }, purse(save), el('div', { className: 'cells' }, ...Array.from({ length: BAG_SIZE }, (_, i) => cell(save.bag[i], `bag-${i}`))), ...(save.bag.length ? [] : [el('p', { className: 'muted' }, T.bagEmpty)]),
        el('div', { className: 'row' }, shop ? button(T.buy(ITEMS.potion.price), on.buy, 'buy-potion', 'primary small') : button(T.drink, on.drink, 'drink', 'chip'))),
      el('section', { className: 'branch detail', testid: 'item-detail' }, ...(item ? [
        itemCard(item, worn ? undefined : save.equip[baseOf(ITEMS, item).slot]),
        el('div', { className: 'actions' },
          ...(worn ? [button(T.off, () => on.off(baseOf(ITEMS, item).slot), 'take-off', 'chip')] : [button(T.wear, () => on.wear(item.uid), 'wear', 'primary small')]),
          ...(item.plus < MAX_PLUS && !shop ? [(() => { const b = button(T.plus(upgradeCost(item)), () => on.upgrade(item), 'upgrade', 'chip'); b.disabled = save.dust < upgradeCost(item); return b; })()] : []),
          ...(worn ? [] : [shop ? breaking(T.sell(sellPrice(item)), () => on.sell(item.uid), 'sell', item.rarity === 2) : breaking(T.breakIt(dustOf(item)), () => on.breakDown(item.uid), 'break', item.rarity > 0)])),
      ] : [el('p', { className: 'muted' }, T.pick)]))));
}

export function skillsScreen(save: HushSave, on: { improve(k: SkillKey): void; tab(name: Panel): void; close(): void }) {
  const e = elementSpec(save.element);
  const active = activeRanks(save);
  return el('div', { className: 'screen page hush-panel', testid: 'skills' }, tabs('skills', save, on),
    el('div', { className: 'row' }, el('h2', { testid: 'skill-points' }, T.points(save.points)), vi(T.rankVi)),
    el('div', { className: 'skill-list' }, ...SKILL_KEYS.map((k) => {
      const [skill, rank] = [e.skills[k], save.ranks[k]];
      const b = button(T.improve, () => on.improve(k), `improve-${k}`, 'primary small');
      b.disabled = save.points < 1 || rank < 1 || rank >= MAX_RANK;
      const card = el('section', { className: `branch skill-card ${rank ? '' : 'locked'}`, testid: `skill-${k}` }, el('kbd', {}, k.toUpperCase()), el('div', {}, el('h2', {}, skill.name), vi(skill.vi), el('p', { className: 'gold' }, !rank ? T.locked : active[k] ? `${T.rank} ${rank}  ${'★'.repeat(rank)}${'☆'.repeat(MAX_RANK - rank)}` : T.stolen)), b);
      card.style.setProperty('--tone', e.color);
      return card;
    })));
}

const MAP_COLORS: Record<string, string> = { '.': '#3f7a5a', ',': '#cfa377', _: '#7d78a2', '=': '#c98f5e', '^': '#a85a6a', '~': '#2f6fb0', T: '#1f4d44', '#': '#1a1438', O: '#474068', ' ': '#16204a' };
export function mapPicture(area: Area, scale: number): Canvas {
  return canvas(area.w * scale, area.h * scale, (c) => area.grid.forEach((row, y) => row.forEach((t, x) => { c.fillStyle = MAP_COLORS[t] ?? '#000'; c.fillRect(x * scale, y * scale, scale, scale); })));
}
export interface Mark { x: number; y: number; color: string; size?: number }
const PROP_COLORS: Partial<Record<Prop['type'], string>> = { camp: '#ff9a3d', chest: '#ffd166', shrine: '#d08cff', stone: '#8ff0ff', captive: '#ff8fa3', shop: '#ffffff', exit: '#7ff0d0', crystal: '#7ff5ff', key: '#ffd166', find: '#b8ff9f' };
export const markOf = (p: Prop, on: boolean): Mark | null => (PROP_COLORS[p.type] && !(on && ['chest', 'captive', 'stone', 'key', 'crystal', 'find'].includes(p.type)) ? { x: p.x + (p.w ?? 1) / 2, y: p.y + 0.5, color: PROP_COLORS[p.type]! } : null);

export function mapScreen(save: HushSave, area: Area, marks: Mark[], canTravel: boolean, on: { travel(camp: string): void; tab(name: Panel): void; close(): void }) {
  const scale = Math.max(4, Math.floor(Math.min(520 / area.w, 372 / area.h)));
  const picture = mapPicture(area, scale);
  const c = picture.getContext('2d')!;
  for (const m of marks) { const r = (m.size ?? 1) * 4; c.fillStyle = '#150d2c'; c.fillRect(m.x * scale - r - 1, m.y * scale - r - 1, r * 2 + 2, r * 2 + 2); c.fillStyle = m.color; c.fillRect(m.x * scale - r, m.y * scale - r, r * 2, r * 2); }
  return el('div', { className: 'screen page hush-panel', testid: 'map' }, tabs('map', save, on),
    el('div', { className: 'map-layout' }, el('div', { className: 'map-picture' }, el('b', {}, area.spec.name), picture),
      el('section', { className: 'branch' }, el('h2', {}, T.travel), vi(T.travelVi), ...(save.camps.length ? WORLD.flatMap((a) => a.props.filter((p) => p.type === 'camp' && save.camps.includes(`${a.id}/${p.id}`)).map((p) => {
        const b = button(`${p.name}${p.name === a.name ? '' : ` (${a.name})`}`, () => on.travel(`${a.id}/${p.id}`), `travel-${a.id}-${p.id}`, 'chip');
        b.disabled = !canTravel;
        return b;
      })) : [el('p', { className: 'muted' }, T.noFires)]))));
}

/** All side quests. The ones not met yet only say where somebody is waiting. */
export function questsScreen(save: HushSave, on: { tab(name: Panel): void; close(): void }) {
  const done = QUESTS.filter((q) => questState(save, q) === 'done').length;
  return el('div', { className: 'screen page hush-panel', testid: 'quests' }, tabs('quests', save, on), el('div', { className: 'row' }, el('b', { className: 'gold', testid: 'quest-count' }, `${done} / ${QUESTS.length}`), vi(T.questsVi)),
    el('div', { className: 'quest-list' }, ...QUESTS.map((q) => {
      const state = questState(save, q);
      const [area, who] = q.giver.split('/') as [string, string];
      const place = save.flags.includes(`been:${area}`) ? areaSpec(area).name : '???';
      if (state === 'new') return el('section', { className: 'branch quest new', testid: `quest-${q.id}` }, el('h2', {}, '? ? ?'), el('p', {}, T.questNew(place)));
      const [have, need] = questCount(save, q);
      const giver = areaSpec(area).props.find((p) => p.id === who)!.name!;
      return el('section', { className: `branch quest ${state}`, testid: `quest-${q.id}` }, el('h2', {}, q.name), el('p', {}, state === 'done' ? `★ ${T.questDone}` : state === 'ready' ? `${T.questReady} ${giver} (${place})` : `${q.goal}${need > 1 ? ` (${have}/${need})` : ''}`), ...(state === 'done' ? [] : [vi(q.goalVi)]));
    })));
}
/** Passing on a message: which one did the hero hear? */
export function tellScreen(q: Quest, order: number[], missed: boolean, pick: (option: number) => void) {
  const { ask, options, why } = q.tell!;
  return el('div', { className: 'screen dim', testid: 'tell' }, el('div', { className: 'window tell' }, el('div', { className: 'title' }, ask), ...order.map((i) => button(options[i]!, () => pick(i), `tell-${i}`, 'option')), ...(missed ? [vi(why)] : [])));
}

export function rewardScreen(loot: Loot, note: string | null, close: () => void) {
  return el('div', { className: 'screen dim', testid: 'reward' }, el('div', { className: 'window reward' }, el('div', { className: 'title' }, T.won),
    'item' in loot ? itemCard(loot.item, undefined) : el('div', { className: 'item-card' }, el('div', { className: 'item-top' }, ...('potions' in loot ? [potionArt()] : []), el('b', { className: 'gold' }, 'potions' in loot ? `${loot.potions} potions` : `${loot.coins} coins`))),
    ...(note ? [el('p', { className: 'gold', testid: 'reward-note' }, note), vi(T.bagFullVi)] : []), el('div', { className: 'row end' }, button(T.next, close, 'reward-next', 'primary small'))));
}
export function skillFound(save: HushSave, k: SkillKey, close: () => void) {
  const e = elementSpec(save.element);
  const node = el('div', { className: 'screen dim', testid: 'skill-found' }, el('div', { className: 'window reward' }, el('div', { className: 'title' }, T.newSkill), el('div', { className: 'found' }, el('kbd', {}, k.toUpperCase()), el('div', {}, el('h1', {}, e.skills[k].name), vi(e.skills[k].vi, 'vi big'), el('p', { className: 'gold' }, k === 'u' ? 'Fill the yellow bar, then press U.' : `${T.press} ${k.toUpperCase()}`))), el('div', { className: 'row end' }, button(T.next, close, 'skill-next', 'primary small'))));
  node.style.setProperty('--tone', e.color);
  return node;
}
export function pauseHush(save: HushSave, sound: boolean, on: { resume(): void; menu(): void; level(l: Level): void; sound(): void; restart(): void }) {
  const again = button(T.restart, () => { if (again.dataset.sure) on.restart(); else { again.dataset.sure = '1'; again.textContent = T.restartSure; } }, 'hush-restart', 'chip tiny');
  return el('div', { className: 'screen dim', testid: 'hush-pause' }, el('h1', {}, T.paused), el('p', { className: 'narrow' }, T.help),
    el('div', { className: 'row' }, el('span', {}, T.difficulty), ...(['easy', 'normal', 'hard'] as const).map((l) => button(T.levels[l], () => on.level(l), `hush-${l}`, save.difficulty === l ? 'chip selected' : 'chip')), button(`Sound: ${sound ? 'On' : 'Off'}`, on.sound, 'hush-sound', 'chip')),
    el('div', { className: 'row' }, button(T.resume, on.resume, 'resume', 'primary'), button(T.menu, on.menu, 'to-menu', 'chip')), again);
}
export const fallenScreen = (softer: boolean, wake: () => void) => el('div', { className: 'screen dim', testid: 'fallen' }, el('h1', {}, T.fell), vi(T.fellVi, 'vi big narrow'), ...(softer ? [vi(T.softerVi, 'vi narrow')] : []), button(T.wake, wake, 'wake', 'primary small'));

/** The last choice: finish a sentence, and the sentence happens. */
export function endingScreen(missed: { which: 'destroy' | 'name'; text: string } | null, order: number[], pick: (which: 'destroy' | 'name', option: number) => void) {
  const card = (which: 'destroy' | 'name') => {
    const e: EndingLine = STORY.ending[which];
    return el('section', { className: 'branch', testid: `ending-${which}` }, el('h2', {}, e.start), ...order.map((i) => button(e.options[i]!, () => pick(which, i), `ending-${which}-${i}`, 'option')), ...(missed?.which === which ? [vi(missed.text)] : []));
  };
  return el('div', { className: 'screen dim', testid: 'ending' }, el('div', { className: 'window ending' }, el('div', { className: 'title' }, STORY.ending.ask), el('div', { className: 'missions' }, card('destroy'), card('name'))));
}
export function creditsScreen(save: HushSave, on: { stay(): void; menu(): void; other(): void }) {
  return el('div', { className: 'screen hush-chapter', testid: 'the-end' }, el('small', {}, 'HUSH: THE VOICE THIEF'), el('h1', {}, T.theEnd), el('p', {}, save.name), el('p', {}, T.stats(save)), el('p', { className: 'gold' }, T.other[save.ending!]),
    el('div', { className: 'row' }, button(T.stay, on.stay, 'stay', 'primary small'), button(T.otherAsk, on.other, 'other-ending', 'chip'), button(T.menu, on.menu, 'to-menu', 'chip')));
}

/* ---- What is on the screen while playing ---- */
export function hushHud() {
  const hp = el('i'); const energy = el('i'); const xp = el('i');
  const hpText = el('b', { testid: 'hush-hp' });
  const name = el('span');
  const portrait = el('div', { className: 'hud-portrait' });
  const items = el('div', { className: 'hush-items', testid: 'hush-items' });
  const goal = el('p', { testid: 'hush-goal' });
  const goalVi = el('small', { lang: 'vi' });
  const count = el('b', {});
  const side = el('p', { className: 'side', testid: 'hush-side', hidden: true });
  const prompt = el('div', { className: 'use', testid: 'use', hidden: true });
  const toast = el('div', { className: 'toasts', testid: 'toasts' });
  const ready = el('div', { className: 'ultimate-prompt', testid: 'hush-ultimate', hidden: true }, 'Press U: ULTIMATE!');
  const skills = el('div', { className: 'skills' });
  const boss = el('div', { className: 'boss-bar', hidden: true, testid: 'boss-bar' });
  const bossName = el('b'); const bossTip = el('small', { lang: 'vi' }); const bossHp = el('i'); const bossPoise = el('i');
  boss.append(bossName, el('div', { className: 'bar hp' }, bossHp), el('div', { className: 'bar poise' }, bossPoise), bossTip);
  const place = el('div', { className: 'place', testid: 'place' });
  const mini = el('canvas', { width: 132, height: 92 });
  const node = el('div', { className: 'hud hush-hud', hidden: true },
    el('div', { className: 'panel player' }, portrait, el('div', { className: 'bars' }, el('div', { className: 'who-line' }, name, hpText), el('div', { className: 'bar hp' }, hp), el('div', { className: 'bar energy', testid: 'hush-energy' }, energy), el('div', { className: 'bar xp' }, xp))),
    items, ready, el('div', { className: 'hush-goal' }, mini, el('div', {}, count, goal, goalVi, side)), boss, toast, place, skills, prompt, el('div', { className: 'help' }, 'J attack   K block   L roll   E use   R potion   B bag   T skills   M map   Q quests'));
  let skillNodes: { key: SkillKey; node: HTMLElement }[] = [];
  let mapOf: Area | null = null;
  let mapCache: Canvas | null = null;
  const set = (n: HTMLElement, text: string) => { if (n.textContent !== text) n.textContent = text; };
  return {
    node,
    /** After anything that changes who the hero is. */
    start(save: HushSave) {
      const e = elementSpec(save.element);
      node.style.setProperty('--tone', e.color);
      const f = portraitOf('', save.element);
      f.className = 'hud-face';
      portrait.replaceChildren(f);
      const ranks = activeRanks(save);
      skillNodes = SKILL_KEYS.map((key) => ({ key, node: el('div', { className: `skill ${ranks[key] ? '' : 'locked'}`, testid: `hud-${key}` }, el('b', {}, key.toUpperCase()), ` ${ranks[key] ? e.skills[key].name : '?'}`) }));
      skills.replaceChildren(...skillNodes.map((s) => s.node));
    },
    goal(chapter: number, text: string, viText: string) { set(count, chapter ? `${T.chapter} ${chapter}` : T.goal); set(goal, text); set(goalVi, viText); },
    side(text: string | null) { side.hidden = text === null; set(side, text ?? ''); },
    place(text: string, viText: string) { place.replaceChildren(el('b', {}, text), el('span', { lang: 'vi' }, viText)); place.style.animation = 'none'; void place.offsetWidth; place.style.animation = ''; },
    toast(text: string, className = '') { const t = el('p', { className }, text); toast.append(t); while (toast.children.length > 4) toast.firstChild!.remove(); setTimeout(() => t.remove(), 3600); },
    prompt(text: string | null, x = 0, y = 0) { prompt.hidden = text === null; if (text !== null) { set(prompt, text); prompt.style.left = `${Math.max(120, Math.min(840, x))}px`; prompt.style.top = `${Math.max(120, Math.min(470, y))}px`; } },
    update(w: World, save: HushSave, info: HeroInfo, marks: () => Mark[]) {
      const h = w.hero;
      hp.style.width = `${(h.hp / info.stats.maxHp) * 100}%`;
      hp.classList.toggle('low', h.hp < info.stats.maxHp * 0.3);
      energy.style.width = `${(h.energy / ENERGY) * 100}%`;
      xp.style.width = `${(save.xp / xpToNext(save.level)) * 100}%`;
      set(hpText, `${h.hp} / ${info.stats.maxHp}`);
      set(name, `${save.name}  Lv ${save.level}`);
      set(items, `R: ${save.potions} potions   ${save.coins} coins${save.keys ? `   ${save.keys} key` : ''}${save.points ? `   T: ${T.points(save.points)}!` : ''}`);
      ready.hidden = h.energy < ENERGY || info.ranks.u < 1;
      for (const s of skillNodes) {
        const full = s.key === 'u' ? ENERGY : cooldownTicks(info, s.key);
        const left = s.key === 'u' ? ENERGY - h.energy : h.cool[s.key];
        s.node.classList.toggle('ready', info.ranks[s.key] > 0 && left <= 0 && h.silence <= 0);
        s.node.style.setProperty('--wait', `${(left / full) * 100}%`);
      }
      const b = w.foes.find((f): f is Foe => Boolean(f.spec.boss) && f.state !== 'sleep');
      boss.hidden = !b;
      if (b) {
        set(bossName, `${b.spec.name}${b.element ? `  ·  ${elementSpec(b.element).name}` : ''}`);
        boss.style.setProperty('--tone', b.element ? elementSpec(b.element).color : '#d08cff');
        set(bossTip, b.spec.tipVi ?? '');
        bossHp.style.width = `${(b.hp / b.maxHp) * 100}%`;
        bossPoise.style.width = `${Math.min(100, b.stun > 0 ? 100 : (b.poise / (b.spec.poise! * (b.maxHp / b.spec.hp))) * 100)}%`;
        boss.classList.toggle('stunned', b.stun > 0);
      }
      if (w.tick % 6 && mapOf === w.area) return;
      if (mapOf !== w.area) { mapOf = w.area; mapCache = mapPicture(w.area, 4); }
      const c = mini.getContext('2d')!;
      c.fillStyle = '#0b0820';
      c.fillRect(0, 0, 132, 92);
      const [ox, oy] = [66 - (h.x / TILE) * 4, 46 - (h.y / TILE) * 4];
      c.drawImage(mapCache!, Math.round(ox), Math.round(oy));
      for (const f of w.foes) if (f.state !== 'sleep' || f.spec.boss) { c.fillStyle = '#ff5a4a'; c.fillRect(ox + (f.x / TILE) * 4 - 1, oy + (f.y / TILE) * 4 - 1, 3, 3); }
      for (const m of marks()) { const s = 2 * (m.size ?? 1); const [x, y] = [Math.max(2, Math.min(130, ox + m.x * 4)), Math.max(2, Math.min(90, oy + m.y * 4))]; c.fillStyle = '#150d2c'; c.fillRect(x - s - 1, y - s - 1, s * 2 + 2, s * 2 + 2); c.fillStyle = m.color; c.fillRect(x - s, y - s, s * 2, s * 2); }
      c.fillStyle = '#ffffff';
      c.fillRect(64, 44, 4, 4);
    },
  };
}
export const bossTitle = (kind: string) => FOES[kind]!.title ?? '';
export const areaName = (id: string) => areaSpec(id);
export const talkedTo = (save: HushSave, id: string) => { const lines = STORY.chatter[id] ?? []; return lines.filter(([flag]) => !flag || (flag === 'ending' ? save.ending !== null : has(save, flag))).at(-1); };
