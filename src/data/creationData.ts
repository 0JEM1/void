import type { Affinity, Element, MainClass, Primary, Stat, Stats } from '../types/game';
type WStat = 'str' | 'agi' | 'int' | 'wis';
const WEAPONS: Record<string, [WStat, string, MainClass]> = {
  Longsword: ['str', 'Swordsmanship', 'Warrior'], Katana: ['agi', 'Swordsmanship', 'Warrior'], 'Twin Swords': ['agi', 'Swordsmanship', 'Warrior'],
  'Battle Axe': ['str', 'Heavy Arms', 'Warrior'], 'War Hammer': ['str', 'Heavy Arms', 'Warrior'], Spear: ['str', 'Polearms', 'Warrior'],
  'Magic Staff': ['int', 'Spellcraft', 'Mage'], 'Arcane Wand': ['int', 'Spellcraft', 'Mage'], 'Wooden Staff': ['wis', 'Polearms', 'Mage'], 'Sword of Qi': ['int', 'Swordsmanship', 'Mage'],
  Dagger: ['agi', 'Daggers', 'Rogue'], Claws: ['agi', 'Unarmed', 'Rogue'], Longbow: ['agi', 'Archery', 'Rogue'], Crossbow: ['agi', 'Archery', 'Rogue'],
};
const owned = (c: MainClass) => Object.keys(WEAPONS).filter((w) => WEAPONS[w][2] === c);
interface ClassDef { color: string; bonus: Partial<Stats>; power: Affinity; manifest: string; dash: string; subclasses: string[]; weapons: string[]; icon: string }
export const CLASSES: Record<MainClass, ClassDef> = {
  Warrior: { color: '#4a72e0', bonus: { str: 2, con: 2 }, power: 'Martial Vigor & Kinetic Force', dash: 'Warrior’s Charge',
    manifest: 'Physical impact, posture break and heavy gear.', subclasses: ['Paladin', 'Barbarian', 'Monk', 'Cleric'], weapons: owned('Warrior'),
    icon: '<path d="M4 20L19 5V3h2v3L6 21M5 15l4 4M20 20L6 6M3 8q0-5 6-5v4L6 9z"/>' },
  Mage: { color: '#a070e0', bonus: { int: 2, wis: 2 }, power: 'Arcane & Elemental Resonance', dash: 'Mage’s Blink',
    manifest: 'Spell damage, elemental effects and spirit wards.', subclasses: ['Druid', 'Enchanter', 'Necromancer', 'Sorcerer', 'Bard'], weapons: owned('Mage'),
    icon: '<path d="M2 20h15M4 20l6-16 5 16M16 13l5-8M20 2v4M18 4h4"/>' },
  Rogue: { color: '#34b89a', bonus: { agi: 2, lck: 2 }, power: 'Shadow Step & Lethal Precision', dash: 'Rogue’s Shadow Step',
    manifest: 'Evasion, critical weak-point strikes and loot luck.', subclasses: ['Archer', 'Assassin', 'Ranger'], weapons: owned('Rogue'), // TBD: further Rogue subclass
    icon: '<path d="M12 2C6 5 7 11 8 13h8c1-2 2-8-4-11zM10 9h1m2 0h1M4 14l7 7m9-7l-7 7M4 20l4-3m12 3l-4-3"/>' },
};
export const HIDDEN_POWER: Record<string, Affinity> = { Gunslinger: 'Ballistic Qi / Ignition Mana', Spellsword: 'Dual Flowing + Hardened Mana Resonance' };
export const ELEMENTS: Element[] = ['Fire', 'Metal', 'Rock', 'Wood', 'Water', 'Ice', 'Wind', 'Lightning'];
export const PRIMARY: Primary[] = ['str', 'agi', 'con', 'int', 'wis', 'lck'];
/** Found, bought and forged variants: [base weapon, power, price]. */
export const SHOP: Record<string, [string, number, number]> = {
  'Rusty Longsword': ['Longsword', 1.6, 40], 'Hunting Dagger': ['Dagger', 1.6, 40], Shortbow: ['Longbow', 1.6, 45], 'Apprentice Wand': ['Arcane Wand', 1.6, 50],
  Quarterstaff: ['Wooden Staff', 1.6, 35], 'Iron Battle Axe': ['Battle Axe', 2.1, 160], 'Iron Longsword': ['Longsword', 2.1, 140], 'Iron Dagger': ['Dagger', 2.1, 130],
};
export const FOUND = Object.keys(SHOP).slice(0, 6);
const base = (w: string | null) => SHOP[w ?? '']?.[0] ?? w ?? '';
export const isWeapon = (w: string) => base(w) in WEAPONS;
export const weaponPower = (w: string) => SHOP[w]?.[1] ?? 1.8;
export const weaponStat = (w: string | null): WStat => WEAPONS[base(w)]?.[0] ?? 'str';
export const disciplineOf = (w: string) => (w ? WEAPONS[base(w)]?.[1] ?? 'Heavy Arms' : 'Unarmed');
export const isBow = (w: string) => disciplineOf(w) === 'Archery';
export const hasAffinity = (c: MainClass, w: string | null) => CLASSES[c].weapons.includes(base(w));
export const affinityBadge = (c: MainClass, w: string | null) => (!w ? 'Unarmed (STR + half AGI)' : hasAffinity(c, w) ? 'Class Affinity Match (+25% Mastery)' : 'Off-Affinity Weapon (100% Stat Scaling)');
export const classBonus = (c: MainClass): Record<Primary, number> => ({ str: 0, agi: 0, con: 0, int: 0, wis: 0, lck: 0, ...CLASSES[c].bonus });
export const classTitle = (s: { level: number; mainClass: MainClass; subClass: string | null }) => `Level ${s.level} Human [${s.subClass ?? s.mainClass}]`;
export const statLine = (x: Stats) => `${PRIMARY.map((k) => `${k.toUpperCase()} ${x[k]}`).join(', ')}. HP ${x.health}, MP ${x.mana}, Stamina ${x.aura}`;
export function computeStats(c: MainClass): Stats {
  const stats: Stats = { str: 10, agi: 10, con: 10, int: 10, wis: 10, lck: 10, mana: 100, health: 100, aura: 50 };
  for (const [k, v] of Object.entries(CLASSES[c].bonus)) stats[k as Stat] += v;
  return stats;
}
export const STAT_TIP: Record<Primary, string> = {
  str: 'Physical damage for STR weapons. Unarmed uses STR + 0.5 AGI.',
  agi: 'Move speed, attack speed, dodge chance. Scales daggers, bows and claws.',
  con: 'Max HP (+8 each) and Stamina (+4 each). Proper Aura lasts INT x CON x (0.25 x LCK) seconds.',
  int: 'Scales magic weapons, Max MP (+6 each), MP regen. Aura damage adds 0.75 x INT.',
  wis: 'Healing power and staff scaling. Aura damage adds 0.75 x WIS.',
  lck: 'Critical chance, dodge chance, rare drops. Proper Aura lasts INT x CON x (0.25 x LCK) seconds.',
};
export const xpForLevel = (level: number) => 10000 * 2.5 ** (level - 1);
export const TALENTS: Record<MainClass | 'Universal', Record<string, string>> = {
  Warrior: { 'Iron Body': '+10% max HP', 'Unbreakable Posture': 'Posture breaks slower', Sunder: 'Cracks armour', 'Spear Wall': 'Stops charges' },
  Mage: { 'Silent Chant': 'No incantation', 'Mana Spring': 'Faster MP regen', 'Soul Sight': 'See hidden spirits', 'Octagram Student': 'Learn neighbouring elements' },
  Rogue: { 'Shadow Step': 'Longer dodge', 'Eagle Eye': 'Ranged accuracy', 'Dual Wield Prodigy': 'Off-hand damage', 'Binding Lash': 'Chance to root' },
  Universal: { 'Beast Tamer': 'Better taming', 'Keen Awareness': 'Spots ambushes', 'Silver Tongue': 'Better prices', 'Quick Study': 'Skills mature faster' },
};
