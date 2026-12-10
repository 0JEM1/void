import { BESTIARY, CATEGORIES, RECIPES, upgradeRecipe, type Recipe } from '../data/bestiary';
import { gearDef } from '../data/creationData';
import { ZONES } from '../data/worldMap';
import type { Game } from '../game/engine';
import type { QuickSlotItem } from '../types/game';
import { $, click, esc, modal } from './dom';
export function openBestiary(game: Game) {
  const { body } = modal('Bestiary');
  const s = game.s, smith = s.joinedGuild === 'warriors';
  let tab = 0, filter = 'All', note = '';
  const gold = (r: Recipe) => Math.round(r.gold * (r.forge && smith ? 0.7 : 1));
  const can = (r: Recipe) => s.gold >= gold(r) && Object.entries(r.needs).every(([m, n]) => (s.materials[m] ?? 0) >= n) && !s.inventory.includes(r.name);
  const recipes = () => [...RECIPES, ...(s.weapon && (s.weaponUpgrades[s.weapon] ?? 0) < 5 ? [upgradeRecipe((s.weaponUpgrades[s.weapon] ?? 0) + 1)] : [])];
  const craft = (r: Recipe) => {
    if (!can(r)) return;
    if (r.bonus) { s.inventory.push(r.name); if (!gearDef(r.name)) s.stats[r.bonus[0]] += r.bonus[1]; }
    else if (r.forge) { if (!s.weapon) return; s.weaponUpgrades[s.weapon] = (s.weaponUpgrades[s.weapon] ?? 0) + 1; }
    else {
      const name = r.name as QuickSlotItem['name'];
      let i = s.quickSlots.findIndex((q) => q?.name === name);
      if (i < 0) i = s.quickSlots.indexOf(null);
      if (i < 0) { note = 'No free quick slot.'; return; }
      s.quickSlots[i] = { name, qty: (s.quickSlots[i]?.qty ?? 0) + 1 };
    }
    s.gold -= gold(r);
    for (const [m, n] of Object.entries(r.needs)) s.materials[m] -= n;
    note = `Made ${r.name}.`;
  };
  const draw = () => {
    const html = tab === 0
      ? `<select class="btn" aria-label="Category">${['All', ...CATEGORIES].map((c) => `<option ${c === filter ? 'selected' : ''}>${c}</option>`).join('')}</select>`
        + Object.values(BESTIARY).filter((e) => filter === 'All' || e.category === filter).map((e) => {
          const seen = s.bestiary[e.id];
          return `<section class="border border-violet-900 p-2">${seen ? `<h3>${esc(e.name)}</h3><p class="text-sm">${e.category}${e.zoneId ? `, ${esc(ZONES[e.zoneId].name)}` : ''}<br>Kills: ${seen.kills}. Weak to ${e.weakness}. Drops ${e.dropMaterial}.<br>${e.lore}</p>` : '<h3>???</h3>'}</section>`;
        }).join('')
      : `<p>Gold ${s.gold}. ${s.weapon ?? 'Unarmed'} +${s.weapon ? s.weaponUpgrades[s.weapon] ?? 0 : 0}${smith ? '. Smith bonus: 30% less forging gold' : ''}.</p>
        <p class="text-sm">${Object.entries(s.materials).filter(([, n]) => n > 0).map(([m, n]) => `${m} x${n}`).join(', ') || 'No materials yet.'}</p>`
        + recipes().map((r, i) => `<button class="btn w-full" data-craft="${i}" ${can(r) ? '' : 'disabled'}>${r.forge ? 'Forge' : 'Brew'} ${r.name}<br><small>${Object.entries(r.needs).map(([m, n]) => `${n} ${m}`).join(', ')}, ${gold(r)} gold</small></button>`).join('') + `<p role="status">${note}</p>`;
    body.innerHTML = `<div class="flex gap-2">${['Compendium', 'Alchemy and forging'].map((t, i) => `<button class="btn" data-tab="${i}" aria-pressed="${i === tab}">${t}</button>`).join('')}</div>${html}`;
    click(body, '[data-tab]', (el) => { tab = +el.dataset.tab!; draw(); });
    click(body, '[data-craft]', (el) => { craft(recipes()[+el.dataset.craft!]); draw(); });
    if (tab === 0) $<HTMLSelectElement>('select', body).onchange = (e) => { filter = (e.target as HTMLSelectElement).value; draw(); };
  };
  draw();
}
