import characters from '../../content/characters.json';
import combat from '../../content/combat.json';
import { canUseUltimate, TICKS_PER_SECOND } from '../core/combat/engine';
import type { PlayerState } from '../core/combat/types';
import type { MatchController } from '../app/matchController';
import { facePicture } from '../game/pictures';
import { el } from './dom';
import { STRINGS as S } from './strings';

function panel(side: 'player' | 'opponent') {
  const hp = el('i');
  const second = el('i');
  const name = el('span');
  const value = el('b', { testid: `${side}-hp` });
  const face = el('div', { className: 'hud-portrait' });
  const node = el(
    'div',
    { className: `panel ${side}` },
    face,
    el('div', { className: 'bars' },
      el('div', { className: 'who-line' }, name, value),
      el('div', { className: 'bar hp' }, hp),
      el('div', { className: `bar ${side === 'player' ? 'energy' : 'poise'}`, testid: side === 'player' ? 'player-energy' : 'opponent-poise' }, second)),
  );
  return { node, hp, second, value, name, face };
}

export function createHud() {
  const player = panel('player');
  const opponent = panel('opponent');
  player.name.textContent = characters.blaze.name;
  player.face.append(facePicture('blaze'));
  const banner = el('div', { className: 'banner', testid: 'banner' });
  const prompt = el('div', { className: 'ultimate-prompt', testid: 'ultimate-prompt' }, S.ultimateReady);
  const skills = ([
    ['O', 'fireball', (p) => p.fireballCooldown, combat.fireball.cooldown],
    ['Q', 'rising', (p) => p.cooldowns.rising, combat.rising.cooldown],
    ['E', 'rush', (p) => p.cooldowns.rush, combat.rush.cooldown],
    ['F', 'shield', (p) => p.cooldowns.shield, combat.fireShield.cooldown],
  ] as [string, string, (p: PlayerState) => number, number][]).map(([key, id, left, full]) => {
    const name = S.controls.find(([k]) => k === key)![1];
    return { left, full, node: el('div', { className: 'skill', testid: `${id}-ready` }, el('b', {}, key), ` ${name}`) };
  });
  const skillKeys = ['O', 'Q', 'E', 'F'];
  const combo = el('div', { className: 'combo', testid: 'combo' });
  const help = el('div', { className: 'help' }, ...S.controls.slice(0, -1).filter(([k]) => !skillKeys.includes(k)).flatMap(([k, w]) => [el('b', {}, k), ` ${w}  `]));
  const node = el('div', { className: 'hud', hidden: true }, player.node, opponent.node, banner, prompt, el('div', { className: 'skills' }, ...skills.map((s) => s.node)), combo, help);

  return {
    node,
    /** Shows who the player is up against. */
    start({ boss }: MatchController) {
      opponent.name.textContent = boss.name;
      opponent.face.replaceChildren(facePicture(boss.id));
    },
    update(c: MatchController) {
      const { state, boss } = c;
      for (const [ui, f] of [[player, state.player], [opponent, state.opponent]] as const) {
        ui.hp.style.width = `${(f.hp / f.maxHp) * 100}%`;
        ui.value.textContent = String(f.hp);
      }
      const { player: p, opponent: b } = state;
      player.second.style.width = `${(p.energy / combat.energy.max) * 100}%`;
      opponent.second.style.width = `${b.action === 'stunned' ? (b.actionTick / combat.boss.stunTicks) * 100 : (b.poise / boss.poise) * 100}%`;
      opponent.node.classList.toggle('stunned', b.action === 'stunned');
      opponent.node.classList.toggle('enraged', b.enraged);
      prompt.hidden = !canUseUltimate(state, combat);
      for (const s of skills) {
        s.node.classList.toggle('ready', s.left(p) === 0);
        s.node.style.setProperty('--wait', `${(s.left(p) / s.full) * 100}%`);
      }
      combo.hidden = p.combo < 2 || state.phase !== 'fight';
      const hits = `${p.combo} ${S.hits}`;
      if (!combo.hidden && combo.textContent !== hits) combo.textContent = hits;
      let text = '';
      if (state.phase === 'countdown') text = state.phaseTick < combat.countdownTicks * 0.67 ? `${boss.name}\n${boss.title}` : String(Math.ceil((combat.countdownTicks - state.phaseTick) / (TICKS_PER_SECOND / 2)));
      else if (state.phase === 'fight' && state.combatTicks < 40) text = S.fight;
      else if (state.phase === 'fight' && state.suddenDeath) text = S.suddenDeath;
      if (banner.textContent !== text) banner.textContent = text;
      banner.classList.toggle('small', text === S.suddenDeath);
      banner.classList.toggle('intro', text.includes('\n'));
    },
  };
}
