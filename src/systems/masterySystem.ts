import { classBonus, gearDef } from '../data/creationData';
import type { GearSlot, LifeSkill, Primary, SaveData, Track } from '../types/game';
export const DISCIPLINES = ['Swordsmanship', 'Heavy Arms', 'Polearms', 'Daggers', 'Archery', 'Spellcraft', 'Unarmed'];
export const TECHNIQUES = ['Basic Strike', 'Parry & Deflect', 'Evasive Step'];
export const masteryNeed = (level: number) => 50 + level * 25;
/** Adds practice XP (Human +10%). Returns the new level if it rose. */
export function train(book: Record<string, Track>, key: string, amount: number): number | null {
  const t = (book[key] ??= { level: 0, xp: 0 });
  const before = t.level;
  t.xp += Math.round(amount * 1.1);
  while (t.xp >= masteryNeed(t.level)) { t.xp -= masteryNeed(t.level); t.level++; }
  return t.level > before ? t.level : null;
}
export const masteryRows = (book: Record<string, Track>, keys: string[]) => keys.map((k) => {
  const t = book[k] ?? { level: 0, xp: 0 };
  return `<p class="text-sm">${k}: level ${t.level}<progress class="w-full" max="${masteryNeed(t.level)}" value="${t.xp}"></progress></p>`;
}).join('');

export const LIFE_SKILLS: LifeSkill[] = ['Cook', 'Woodcutter', 'Angler', 'Tailor', 'Miner', 'Alchemist', 'Carpenter', 'Blacksmith'];
export interface Craft { name: string; needs: Record<string, number> }
const craft = (name: string, needs: Record<string, number>): Craft => ({ name, needs });
export const CRAFTS: Partial<Record<LifeSkill, Craft[]>> = {
  Cook: [craft('Spiced Fish', { 'Fresh Fish': 1 }), craft('Trail Ration', { 'Wild Herbs': 2 }), craft('Hearty Stew', { 'Fresh Fish': 1, 'Wild Herbs': 1 })],
  Alchemist: [craft('Health Potion', { 'Wild Herbs': 2 }), craft('Mana Pill', { 'Wild Herbs': 3 }), craft('Rune Amulet', { 'Wild Herbs': 3, 'Rune Fragment': 2 })],
  Tailor: [craft('Traveler Cloak', { 'Flax Cloth': 2, Timber: 1 }), craft('Leather Hood', { 'Flax Cloth': 2, 'Beast Hide': 1 }), craft('Bone Pendant', { 'Flax Cloth': 1, 'Spirit Ash': 1 }),
    craft('Leather Bracer', { 'Flax Cloth': 2, 'Beast Hide': 1 }), craft('Jade Band', { 'Flax Cloth': 2, 'Rune Fragment': 1 }), craft('Utility Belt', { 'Flax Cloth': 3, 'Beast Hide': 1 }),
    craft('Scout Leggings', { 'Flax Cloth': 3, 'Beast Hide': 2 }), craft('Swift Boots', { 'Flax Cloth': 3, 'Beast Hide': 2, 'Rune Fragment': 1 })],
  Carpenter: [craft('Wooden Staff', { Timber: 3 }), craft('Shortbow', { Timber: 4 }), craft('Wooden Shield', { Timber: 5 })],
  Blacksmith: [craft('Iron Longsword', { 'Iron Ore': 4, Timber: 1 }), craft('Iron Dagger', { 'Iron Ore': 2, Timber: 1 }), craft('Iron Battle Axe', { 'Iron Ore': 5, Timber: 2 }),
    craft('Iron Helm', { 'Iron Ore': 4 }), craft('Iron Bracer', { 'Iron Ore': 3 }), craft('Copper Ring', { 'Iron Ore': 2 }), craft('Signet Ring', { 'Iron Ore': 3, 'Rune Fragment': 1 }),
    craft('Girdle of Might', { 'Iron Ore': 4, 'Beast Hide': 1 }), craft('Iron Greaves', { 'Iron Ore': 5 }), craft('Iron Sabatons', { 'Iron Ore': 4, Timber: 1 }), craft('Steel Claymore', { 'Iron Ore': 8, 'Rune Fragment': 2 }), craft('Twin Fang Stilettos', { 'Iron Ore': 6, 'Spirit Ash': 2 }),
    craft('Halberd of the Watch', { 'Iron Ore': 8, Timber: 2, 'Rune Fragment': 1 }), craft('Runed Aether Staff', { Timber: 4, 'Rune Fragment': 4 }), craft('Composite Warbow', { Timber: 6, 'Beast Hide': 3 }),
    craft('Shattered Oathblade', { 'Iron Ore': 12, 'Rune Fragment': 4, 'Spirit Ash': 3 }), craft('Crimson Nodachi', { 'Iron Ore': 12, 'Rune Fragment': 4, 'Spirit Ash': 3 }),
    craft('Dragonbone Maul', { 'Iron Ore': 12, 'Dragon Scale': 2, 'Spirit Ash': 2 }), craft('Tempest Glaive', { 'Iron Ore': 12, 'Rune Fragment': 5, 'Spirit Ash': 2 }),
    craft('Voidsteel Blade', { 'Void Core': 2, 'Iron Ore': 15, 'Rune Fragment': 5 }), craft('Ashen Executioner', { 'Void Core': 2, 'Iron Ore': 15, 'Dragon Scale': 2 }),
    craft('Seraphic Spear', { 'Void Core': 2, 'Dragon Scale': 3, 'Spirit Ash': 4 }),
    craft('Reinforce +1', { 'Iron Ore': 3 })],
};
const MASTERY_BONUS: Record<Primary, string[]> = {
  str: ['Swordsmanship', 'Heavy Arms', 'Polearms', 'Woodcutter', 'Carpenter', 'Blacksmith'],
  agi: ['Daggers', 'Archery', 'Unarmed', 'Evasive Step', 'Tailor'],
  con: ['Miner', 'Parry & Deflect'], int: ['Spellcraft', 'Alchemist'], wis: ['Cook'], lck: ['Angler'],
};
/** stats are totals; bonusStats records the bonus share inside them. Applies only what changed. */
export function syncBonus(s: SaveData) {
  const all: Record<string, Track> = { ...s.weaponMastery, ...s.skillMastery, ...s.lifeSkills };
  // drop equipped copies the player no longer owns
  for (const [slot, item] of Object.entries(s.equippedGear) as [GearSlot, string][]) {
    const owned = s.inventory.filter((n) => n === item).length, used = Object.values(s.equippedGear).filter((n) => n === item).length;
    if (used > owned) delete s.equippedGear[slot];
  }
  const worn = Object.values(s.equippedGear);
  const next = classBonus(s.mainClass);
  for (const k of Object.keys(next) as Primary[]) {
    for (const name of MASTERY_BONUS[k]) next[k] += Math.floor((all[name]?.level ?? 0) / 2);
    for (const item of worn) next[k] += gearDef(item)?.bonus[k] ?? 0;
    const d = next[k] - s.bonusStats[k];
    s.stats[k] += d;
    if (k === 'con') s.stats.health += 8 * d;
    if (k === 'int') s.stats.mana += 6 * d;
  }
  const pool = { health: 0, mana: 0, aura: 0 };
  for (const item of worn) { const d = gearDef(item); pool.health += d?.hp ?? 0; pool.mana += d?.mp ?? 0; pool.aura += d?.sta ?? 0; }
  for (const k of ['health', 'mana', 'aura'] as const) s.stats[k] += pool[k] - s.gearPools[k];
  s.gearPools = pool;
  s.currentHp = Math.min(s.currentHp, s.stats.health); s.currentMp = Math.min(s.currentMp, s.stats.mana); s.currentAura = Math.min(s.currentAura, s.stats.aura);
  s.bonusStats = next;
}
