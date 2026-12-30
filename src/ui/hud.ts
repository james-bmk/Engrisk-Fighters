import characters from '../../content/characters.json';
import combat from '../../content/combat.json';
import { canUseUltimate, TICKS_PER_SECOND } from '../core/combat/engine';
import type { MatchController } from '../app/matchController';
import { el } from './dom';
import { STRINGS as S } from './strings';

function panel(side: 'player' | 'opponent', name: string) {
  const hp = el('i');
  const energy = el('i');
  const value = el('b', { testid: `${side}-hp` });
  const node = el(
    'div',
    { className: `panel ${side}` },
    el('span', {}, `${name} `, value),
    el('div', { className: 'bar hp' }, hp),
    el('div', { className: 'bar energy', testid: `${side}-energy` }, energy),
  );
  return { node, hp, energy, value };
}

export function createHud() {
  const player = panel('player', characters.blaze.name);
  const opponent = panel('opponent', characters.volt.name);
  const banner = el('div', { className: 'banner', testid: 'banner' });
  const prompt = el('div', { className: 'ultimate-prompt', testid: 'ultimate-prompt' }, S.ultimateReady);
  const help = el('div', { className: 'help' }, S.controls.map(([k, w]) => `${k} ${w}`).join('  ·  '));
  const node = el('div', { className: 'hud', hidden: true }, player.node, opponent.node, banner, prompt, help);

  return {
    node,
    update(c: MatchController) {
      const { state, rules } = c;
      for (const [ui, f] of [[player, state.player], [opponent, state.opponent]] as const) {
        ui.hp.style.width = `${(f.hp / rules.maxHp) * 100}%`;
        ui.energy.style.width = `${(f.energy / combat.energy.max) * 100}%`;
        ui.value.textContent = String(f.hp);
      }
      // Only the player has an Ultimate in this prototype.
      opponent.energy.parentElement!.hidden = true;
      prompt.hidden = !canUseUltimate(state, combat);
      let text = '';
      if (state.phase === 'countdown') text = String(Math.ceil((combat.countdownTicks - state.phaseTick) / (TICKS_PER_SECOND / 2)));
      else if (state.phase === 'fight' && state.phaseTick < 40) text = S.fight;
      else if (state.phase === 'fight' && state.suddenDeath) text = S.suddenDeath;
      if (banner.textContent !== text) banner.textContent = text;
      banner.classList.toggle('small', text === S.suddenDeath);
    },
  };
}
