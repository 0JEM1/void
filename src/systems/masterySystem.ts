import { classBonus } from '../data/creationData';
import type { LifeSkill, Primary, SaveData, Track } from '../types/game';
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
  Cook: [craft('Spiced Fish', { 'Fresh Fish': 1 }), craft('Trail Ration', { 'Wild Herbs': 2 })],
  Alchemist: [craft('Health Potion', { 'Wild Herbs': 2 }), craft('Mana Pill', { 'Wild Herbs': 3 })],
  Tailor: [craft('Traveler Cloak', { 'Flax Cloth': 2, Timber: 1 })],
  Carpenter: [craft('Wooden Staff', { Timber: 3 }), craft('Shortbow', { Timber: 4 }), craft('Wooden Shield', { Timber: 5 })],
  Blacksmith: [craft('Iron Longsword', { 'Iron Ore': 4, Timber: 1 }), craft('Iron Dagger', { 'Iron Ore': 2, Timber: 1 }), craft('Iron Battle Axe', { 'Iron Ore': 5, Timber: 2 }), craft('Reinforce +1', { 'Iron Ore': 3 })],
};
const MASTERY_BONUS: Record<Primary, string[]> = {
  str: ['Swordsmanship', 'Heavy Arms', 'Polearms', 'Woodcutter', 'Carpenter', 'Blacksmith'],
  agi: ['Daggers', 'Archery', 'Unarmed', 'Evasive Step', 'Tailor'],
  con: ['Miner', 'Parry & Deflect'], int: ['Spellcraft', 'Alchemist'], wis: ['Cook'], lck: ['Angler'],
};
const GEAR_BONUS: Record<string, Partial<Record<Primary, number>>> = { 'Traveler Cloak': { agi: 1, con: 1 }, 'Wooden Shield': { con: 2 } };
/** stats are totals; bonusStats records the bonus share inside them. Applies only what changed. */
export function syncBonus(s: SaveData) {
  const all: Record<string, Track> = { ...s.weaponMastery, ...s.skillMastery, ...s.lifeSkills };
  const next = classBonus(s.mainClass);
  for (const k of Object.keys(next) as Primary[]) {
    for (const name of MASTERY_BONUS[k]) next[k] += Math.floor((all[name]?.level ?? 0) / 2);
    for (const item of s.inventory) next[k] += GEAR_BONUS[item]?.[k] ?? 0;
    const d = next[k] - s.bonusStats[k];
    s.stats[k] += d;
    if (k === 'con') s.stats.health += 8 * d;
    if (k === 'int') s.stats.mana += 6 * d;
  }
  s.bonusStats = next;
}
