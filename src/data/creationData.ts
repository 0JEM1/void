import type { Affinity, Element, MainClass, Stats } from '../types/game';
interface ClassDef { color: string; stat: 'strength' | 'speed' | 'mind'; bonus: Partial<Stats>; power: Affinity; manifest: string; dash: string; subclasses: string[]; weapons: string[]; icon: string }
export const CLASSES: Record<MainClass, ClassDef> = {
  Warrior: { color: '#4a72e0', stat: 'strength', bonus: { strength: 3, aura: 30 }, power: 'Physical Magic', dash: 'Warrior’s Charge',
    manifest: 'Hardened mana (aura): body reinforcement, weapon coating, shockwave impact. +3 Strength, +30 Aura.',
    subclasses: ['Paladin', 'Barbarian', 'Monk', 'Cleric'], weapons: ['Longsword', 'Battle Axe', 'Mace', 'War Hammer', 'Spear', 'Halberd', 'Gauntlets', 'Shield'],
    icon: '<path d="M4 20L19 5V3h2v3L6 21M5 15l4 4M20 20L6 6M3 8q0-5 6-5v4L6 9z"/>' },
  Mage: { color: '#a070e0', stat: 'mind', bonus: { mind: 3, mana: 40 }, power: 'Elemental & Spirit Magic', dash: 'Mage’s Blink',
    manifest: 'Flowing mana: Octagram spellcasting, medium channelling, mana barrier. +3 Mind, +40 MP.',
    subclasses: ['Druid', 'Enchanter', 'Necromancer', 'Sorcerer', 'Bard'], weapons: ['Magic Staff', 'Wand', 'Quarterstaff', 'Sword of Qi'],
    icon: '<path d="M2 20h15M4 20l6-16 5 16M16 13l5-8M20 2v4M18 4h4"/>' },
  Rogue: { color: '#94a3b8', stat: 'speed', bonus: { speed: 3, mana: 15, aura: 15 }, power: 'Shadow & Kinetic Aura', dash: 'Rogue’s Shadow Step',
    manifest: 'Hybrid agile mana: swift burst aura, critical precision, stealth step. +3 Speed, +15 MP, +15 Aura.',
    subclasses: ['Archer', 'Assassin', 'Ranger'], weapons: ['Dagger', 'Twin Swords', 'Bow', 'Crossbow', 'Throwing Knives', 'Claws', 'Katana', 'Whip'],
    icon: '<path d="M12 2C6 5 7 11 8 13h8c1-2 2-8-4-11zM10 9h1m2 0h1M4 14l7 7m9-7l-7 7M4 20l4-3m12 3l-4-3"/>' },
};
export const HIDDEN_POWER: Record<string, Affinity> = { Gunslinger: 'Ballistic Qi / Ignition Mana', Spellsword: 'Dual Flowing + Hardened Mana Resonance' };
export const ELEMENTS: Element[] = ['Fire', 'Metal', 'Rock', 'Wood', 'Water', 'Ice', 'Wind', 'Lightning'];
/** Human growth per level, including the +10% versatility trait. */
export const GROWTH: Stats = { strength: 1.1, speed: 1.1, mind: 1.1, mana: 11, health: 11, aura: 5.5 };
export const isBow = (weapon: string) => weapon === 'Bow' || weapon === 'Crossbow';
export const hasAffinity = (c: MainClass, weapon: string | null) => CLASSES[c].weapons.includes(weapon ?? '');
export const weaponStat = (weapon: string | null) => Object.values(CLASSES).find((c) => c.weapons.includes(weapon ?? ''))?.stat ?? 'strength';
export const affinityBadge = (c: MainClass, weapon: string | null) => (hasAffinity(c, weapon) ? 'Class Affinity Match (+25% Mastery)' : 'Off-Affinity Weapon (100% Stat Scaling)');
export const classTitle = (s: { level: number; mainClass: MainClass; subClass: string | null }) => `Level ${s.level} Human [${s.subClass ?? s.mainClass}]`;
export function computeStats(c: MainClass): Stats {
  const stats: Stats = { strength: 10, speed: 10, mind: 10, mana: 100, health: 100, aura: 50 };
  for (const [k, v] of Object.entries(CLASSES[c].bonus)) stats[k as keyof Stats] += v;
  return stats;
}
export const xpForLevel = (level: number) => 10000 * 2.5 ** (level - 1);

export interface Build { mainClass: MainClass; weapon: string; stats: Stats }
export interface Talent { name: string; needs: string; effect: string; ok: (b: Build) => boolean }
const t = (name: string, effect: string, needs = 'None', ok: Talent['ok'] = () => true): Talent => ({ name, effect, needs, ok });
const wields = (...w: string[]) => (b: Build) => w.includes(b.weapon);
export const TALENTS: Talent[] = [
  t('Iron Body', '+10% max HP', 'STR 12 or Warrior', (b) => b.stats.strength >= 12 || b.mainClass === 'Warrior'),
  t('Drana Overdrive', 'In Drana State: +40% damage at double strain'),
  t('Eagle Eye', '+15% ranged accuracy', 'Bow or Mind 12', (b) => isBow(b.weapon) || b.stats.mind >= 12),
  t('Qi Conductor', '+15% aura coating', 'Sword of Qi or staff', wields('Sword of Qi', 'Quarterstaff', 'Magic Staff')),
  t('Shadow Step', 'Longer dodge', 'Speed 12 or Rogue', (b) => b.stats.speed >= 12 || b.mainClass === 'Rogue'),
  t('Alchemical Blood', 'Potions +25%', 'Mind 12', (b) => b.stats.mind >= 12),
  t('Unbreakable Posture', 'Posture breaks 20% slower', 'STR 12 or Shield', (b) => b.stats.strength >= 12 || b.weapon === 'Shield'),
  t('Beast Tamer', 'Better taming odds'),
  t('Silent Chant', 'Cast without incantation', 'Mind 12', (b) => b.stats.mind >= 12),
  t('Dual Wield Prodigy', '+12% off-hand damage', 'Twin Swords, Dagger or Claws', wields('Twin Swords', 'Dagger', 'Claws')),
  t('Aura Armour', 'Aura blocks 10% more', 'Aura 60', (b) => b.stats.aura >= 60),
  t('Mana Spring', 'Faster MP regen', 'MP 120', (b) => b.stats.mana >= 120),
  t('Survivor’s Grit', 'Once per rest, survive at 1 HP'),
  t('Quick Study', 'Skills mature faster'),
  t('Keen Awareness', 'Spots ambushes'),
  t('Silver Tongue', 'Better shop prices'),
  t('Octagram Student', 'Learn neighbouring elements sooner', 'Mage', (b) => b.mainClass === 'Mage'),
  t('Soul Sight', 'See hidden spirits', 'Mage', (b) => b.mainClass === 'Mage'),
  t('Fast Recovery', '+20% HP regen', 'Warrior or HP 130', (b) => b.mainClass === 'Warrior' || b.stats.health >= 130),
  t('Spear Wall', 'Stops charges', 'Spear or Halberd', wields('Spear', 'Halberd')),
  t('Sunder', 'Cracks armour', 'Axe, mace or hammer', wields('Battle Axe', 'Mace', 'War Hammer')),
  t('Binding Lash', 'Chance to root', 'Whip', wields('Whip')),
];
