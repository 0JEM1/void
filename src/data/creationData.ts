import type { Affinity, Element, MainClass, Stat, Stats } from '../types/game';
type Primary = 'str' | 'agi' | 'int' | 'wis';
const WEAPONS: Record<string, [Primary, string, MainClass]> = {
  Longsword: ['str', 'Swordsmanship', 'Warrior'], Katana: ['agi', 'Swordsmanship', 'Warrior'], 'Twin Swords': ['agi', 'Swordsmanship', 'Warrior'],
  'Battle Axe': ['str', 'Heavy Arms', 'Warrior'], 'War Hammer': ['str', 'Heavy Arms', 'Warrior'], Spear: ['str', 'Polearms', 'Warrior'],
  'Magic Staff': ['int', 'Spellcraft', 'Mage'], 'Arcane Wand': ['int', 'Spellcraft', 'Mage'], 'Wooden Staff': ['wis', 'Polearms', 'Mage'], 'Sword of Qi': ['int', 'Swordsmanship', 'Mage'],
  Dagger: ['agi', 'Daggers', 'Rogue'], Claws: ['agi', 'Unarmed', 'Rogue'], Longbow: ['agi', 'Archery', 'Rogue'], Crossbow: ['agi', 'Archery', 'Rogue'],
};
const owned = (c: MainClass) => Object.keys(WEAPONS).filter((w) => WEAPONS[w][2] === c);
interface ClassDef { color: string; bonus: Partial<Stats>; power: Affinity; manifest: string; dash: string; subclasses: string[]; weapons: string[]; icon: string }
export const CLASSES: Record<MainClass, ClassDef> = {
  Warrior: { color: '#4a72e0', bonus: { str: 3, con: 2, health: 20, aura: 30 }, power: 'Martial Vigor & Kinetic Force', dash: 'Warrior’s Charge',
    manifest: 'Physical impact, posture break and heavy gear. +3 STR, +2 CON.', subclasses: ['Paladin', 'Barbarian', 'Monk', 'Cleric'], weapons: owned('Warrior'),
    icon: '<path d="M4 20L19 5V3h2v3L6 21M5 15l4 4M20 20L6 6M3 8q0-5 6-5v4L6 9z"/>' },
  Mage: { color: '#a070e0', bonus: { int: 3, wis: 2, mana: 40 }, power: 'Arcane & Elemental Resonance', dash: 'Mage’s Blink',
    manifest: 'Spell damage, elemental effects and spirit wards. +3 INT, +2 WIS.', subclasses: ['Druid', 'Enchanter', 'Necromancer', 'Sorcerer', 'Bard'], weapons: owned('Mage'),
    icon: '<path d="M2 20h15M4 20l6-16 5 16M16 13l5-8M20 2v4M18 4h4"/>' },
  Rogue: { color: '#34b89a', bonus: { agi: 3, lck: 2, mana: 15, aura: 15 }, power: 'Shadow Step & Lethal Precision', dash: 'Rogue’s Shadow Step',
    manifest: 'Evasion, critical weak-point strikes and loot luck. +3 AGI, +2 LCK.', subclasses: ['Archer', 'Assassin', 'Ranger'], weapons: owned('Rogue'), // TBD: further Rogue subclass
    icon: '<path d="M12 2C6 5 7 11 8 13h8c1-2 2-8-4-11zM10 9h1m2 0h1M4 14l7 7m9-7l-7 7M4 20l4-3m12 3l-4-3"/>' },
};
export const HIDDEN_POWER: Record<string, Affinity> = { Gunslinger: 'Ballistic Qi / Ignition Mana', Spellsword: 'Dual Flowing + Hardened Mana Resonance' };
export const ELEMENTS: Element[] = ['Fire', 'Metal', 'Rock', 'Wood', 'Water', 'Ice', 'Wind', 'Lightning'];
export const PRIMARY: Stat[] = ['str', 'agi', 'con', 'int', 'wis', 'lck'];
export const GROWTH: Stats = { str: 1, agi: 1, con: 1, int: 1, wis: 1, lck: 1, mana: 10, health: 10, aura: 5 };
export const isBow = (w: string) => w === 'Longbow' || w === 'Crossbow';
export const hasAffinity = (c: MainClass, w: string | null) => CLASSES[c].weapons.includes(w ?? '');
export const weaponStat = (w: string | null): Primary => WEAPONS[w ?? '']?.[0] ?? 'str';
export const disciplineOf = (w: string) => WEAPONS[w]?.[1] ?? 'Heavy Arms';
export const affinityBadge = (c: MainClass, w: string | null) => (hasAffinity(c, w) ? 'Class Affinity Match (+25% Mastery)' : 'Off-Affinity Weapon (100% Stat Scaling)');
export const classTitle = (s: { level: number; mainClass: MainClass; subClass: string | null }) => `Level ${s.level} Human [${s.subClass ?? s.mainClass}]`;
export const statLine = (x: Stats) => `${PRIMARY.map((k) => `${k.toUpperCase()} ${x[k]}`).join(', ')}. HP ${x.health}, MP ${x.mana}, Stamina ${x.aura}`;
export function computeStats(c: MainClass): Stats {
  const stats: Stats = { str: 10, agi: 10, con: 10, int: 10, wis: 10, lck: 10, mana: 100, health: 100, aura: 50 };
  for (const [k, v] of Object.entries(CLASSES[c].bonus)) stats[k as Stat] += v;
  return stats;
}
export const xpForLevel = (level: number) => 10000 * 2.5 ** (level - 1);
export const TALENTS: Record<MainClass | 'Universal', Record<string, string>> = {
  Warrior: { 'Iron Body': '+10% max HP', 'Unbreakable Posture': 'Posture breaks slower', Sunder: 'Cracks armour', 'Spear Wall': 'Stops charges' },
  Mage: { 'Silent Chant': 'No incantation', 'Mana Spring': 'Faster MP regen', 'Soul Sight': 'See hidden spirits', 'Octagram Student': 'Learn neighbouring elements' },
  Rogue: { 'Shadow Step': 'Longer dodge', 'Eagle Eye': 'Ranged accuracy', 'Dual Wield Prodigy': 'Off-hand damage', 'Binding Lash': 'Chance to root' },
  Universal: { 'Beast Tamer': 'Better taming', 'Keen Awareness': 'Spots ambushes', 'Silver Tongue': 'Better prices', 'Quick Study': 'Skills mature faster' },
};
