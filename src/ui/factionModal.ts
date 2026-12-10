import { COMPANIONS, CONSUMABLES, FACTIONS, GEAR, GUILDS, ZONE_FACTION, getRepTier } from '../data/factions';
import { gearDef, SHOP } from '../data/creationData';
import { syncBonus } from '../systems/masterySystem';
import { HUBS } from '../data/quests';
import { ZONES } from '../data/worldMap';
import type { Game } from '../game/engine';
import type { CompanionId, GuildId, QuickSlotItem } from '../types/game';
import { click, esc, modal } from './dom';
export function openFactions(game: Game) {
  const { body } = modal('Factions');
  const s = game.s;
  let tab = 0, pending = '';
  const btn = (attr: string, label: string, off = false) => `<button class="btn" ${attr} ${off ? 'disabled' : ''}>${label}</button>`;
  const price = (base: number) => Math.round(base * getRepTier(game.rep()).price);
  const gear = (name: string) => GEAR.find((g) => name.endsWith(g.name));
  const draw = () => {
    const zone = s.currentZoneId, faction = FACTIONS[ZONE_FACTION[zone]] ?? 'Traveller';
    let html: string;
    if (tab === 0) {
      html = Object.entries(FACTIONS).map(([id, name]) => {
        const r = s.reputation[id] ?? 0, t = getRepTier(r);
        return `<div><b>${name}</b>: ${t.name} (${r})<meter class="w-full" min="-100" max="100" value="${r}"></meter><small>${t.effect}</small></div>`;
      }).join('');
    } else if (tab === 1 && ![...HUBS, 'forest_road'].includes(zone)) {
      html = `<p>Visit a hub: ${HUBS.map((h) => ZONES[h].name).join(', ')}.</p>`;
    } else if (tab === 1) {
      html = (zone === 'forest_road' ? [] : (Object.keys(GUILDS) as GuildId[])).map((g) => `<div>${btn(`data-join="${g}"`, s.joinedGuild === g ? `Member: ${FACTIONS[g]}` : pending === g ? 'Confirm (permanent)' : `Join ${FACTIONS[g]}`, !!s.joinedGuild)}<p class="text-sm">${GUILDS[g].perk}</p></div>`).join('')
        + `<h3>${faction} merchant. Gold: ${s.gold}</h3>`
        + Object.entries(CONSUMABLES).map(([n, p]) => btn(`data-buy="${n}"`, `Buy ${n} (${price(p)})`, s.gold < price(p))).join('')
        + GEAR.filter((g) => zone !== 'forest_road' && game.rep() >= g.minRep).map((g) => btn(`data-buy="${faction} ${g.name}"`, `Buy ${g.name}, +${g.bonus} ${g.stat} (${price(g.price)})`, s.gold < price(g.price) || s.inventory.includes(`${faction} ${g.name}`))).join('')
        + '<h3>Weapons</h3>' + Object.entries(SHOP).map(([n, [, , p]]) => btn(`data-weapon="${n}"`, `Buy ${n} (${price(p)})`, s.gold < price(p) || s.inventory.includes(n))).join('')
        + '<h3>Sell for half</h3>'
        + s.quickSlots.map((q) => (q && q.qty ? btn(`data-sell="${q.name}"`, `${q.name} x${q.qty}`) : '')).join('')
        + s.inventory.filter(gear).map((n) => btn(`data-sell="${esc(n)}"`, esc(n))).join('');
    } else {
      html = (Object.keys(COMPANIONS) as CompanionId[]).map((id) => {
        const c = COMPANIONS[id], mine = s.activeCompanionId === id;
        return `<div><b>${c.name}</b><p class="text-sm">${c.role}. Found in ${ZONES[c.zone].name}.</p>${mine ? btn('data-pal=""', 'Dismiss') : btn(`data-pal="${id}"`, 'Recruit', zone !== c.zone)}</div>`;
      }).join('');
    }
    body.innerHTML = `<div class="flex gap-2">${['Standing', 'Guild and shop', 'Companions'].map((t, i) => `<button class="btn" data-tab="${i}" aria-pressed="${i === tab}">${t}</button>`).join('')}</div>${html}`;
    click(body, '[data-tab]', (el) => { tab = +el.dataset.tab!; draw(); });
    click(body, '[data-join]', (el) => { const g = el.dataset.join as GuildId; if (pending === g) game.joinGuild(g); else pending = g; draw(); });
    click(body, '[data-pal]', (el) => { game.recruit((el.dataset.pal || null) as CompanionId | null); draw(); });
    click(body, '[data-buy]', (el) => {
      const name = el.dataset.buy!, g = gear(name);
      if (g) { s.gold -= price(g.price); s.inventory.push(name); if (!gearDef(name)) s.stats[g.stat] += g.bonus; }
      else {
        const item = name as QuickSlotItem['name'];
        let i = s.quickSlots.findIndex((q) => q?.name === item);
        if (i < 0) i = s.quickSlots.indexOf(null);
        if (i < 0) return;
        s.quickSlots[i] = { name: item, qty: (s.quickSlots[i]?.qty ?? 0) + 1 };
        s.gold -= price(CONSUMABLES[item]);
      }
      draw();
    });
    click(body, '[data-weapon]', (el) => { const n = el.dataset.weapon!; s.gold -= price(SHOP[n][2]); s.inventory.push(n); draw(); });
    click(body, '[data-sell]', (el) => {
      const name = el.dataset.sell!, g = gear(name), q = s.quickSlots.find((x) => x?.name === name);
      if (g) { s.inventory.splice(s.inventory.indexOf(name), 1); if (gearDef(name)) syncBonus(s); else s.stats[g.stat] -= g.bonus; s.gold += g.price / 2; }
      else if (q && q.qty) { q.qty--; s.gold += Math.floor(CONSUMABLES[q.name] / 2); }
      draw();
    });
  };
  draw();
}
