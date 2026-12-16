import type { GearSlot, Affinity, Element, MainClass, Primary, Stat, Stats } from '../types/game';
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
export const weaponPower = (w: string) => SHOP[w]?.[1] ?? (META[w] ? RANK_POWER[META[w].rank] : 1.8);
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

export const GEAR_SLOTS: GearSlot[] = ['head', 'neck', 'chest', 'left_wrist', 'right_wrist', 'left_middle_finger', 'left_ring_finger', 'right_middle_finger', 'right_ring_finger', 'belt', 'legs', 'feet'];
export const SLOT_NAME: Record<GearSlot, string> = { head: 'Headpiece', neck: 'Neck', chest: 'Chest', left_wrist: 'Left Wrist', right_wrist: 'Right Wrist', left_middle_finger: 'Left Middle Finger', left_ring_finger: 'Left Ring Finger', right_middle_finger: 'Right Middle Finger', right_ring_finger: 'Right Ring Finger', belt: 'Belt', legs: 'Leggings', feet: 'Footwear' };
type Kind = 'head' | 'neck' | 'chest' | 'wrist' | 'finger' | 'belt' | 'legs' | 'feet';
export const KIND_SLOTS: Record<Kind, GearSlot[]> = { head: ['head'], neck: ['neck'], chest: ['chest'], wrist: ['left_wrist', 'right_wrist'], finger: ['left_middle_finger', 'left_ring_finger', 'right_middle_finger', 'right_ring_finger'], belt: ['belt'], legs: ['legs'], feet: ['feet'] };
export interface GearDef { kind: Kind; bonus: Partial<Record<Primary, number>>; hp?: number; mp?: number; sta?: number }
const gd = (kind: Kind, bonus: GearDef['bonus'], extra: Partial<GearDef> = {}): GearDef => ({ kind, bonus, ...extra });
export const GEAR_DEFS: Record<string, GearDef> = {
  'Leather Hood': gd('head', { agi: 1, wis: 1 }), 'Iron Helm': gd('head', { con: 2 }, { hp: 10 }),
  'Bone Pendant': gd('neck', { wis: 1, lck: 1 }), 'Rune Amulet': gd('neck', { int: 2 }, { mp: 15 }),
  'Traveler Cloak': gd('chest', { agi: 1, con: 1 }), 'Guard Cloak': gd('chest', {}, { hp: 15 }), 'Relic Mail': gd('chest', { con: 2 }, { hp: 30 }), 'Dragonscale Aegis': gd('chest', { con: 3 }, { hp: 40 }),
  'Leather Bracer': gd('wrist', { agi: 1 }), 'Iron Bracer': gd('wrist', { str: 1, con: 1 }), 'Wooden Shield': gd('wrist', { con: 2 }),
  'Copper Ring': gd('finger', { lck: 1 }), 'Jade Band': gd('finger', { wis: 1, agi: 1 }), 'Signet Ring': gd('finger', { str: 1, int: 1 }),
  'Utility Belt': gd('belt', { con: 1 }, { sta: 10 }), 'Girdle of Might': gd('belt', { str: 2 }),
  'Scout Leggings': gd('legs', { agi: 2 }), 'Iron Greaves': gd('legs', { con: 2, str: 1 }),
  'Swift Boots': gd('feet', { agi: 2, lck: 1 }), 'Iron Sabatons': gd('feet', { con: 1, str: 1 }),
};
/** Also matches faction-prefixed names such as "Valenreach Crown Guard Cloak". */
export const gearDef = (name: string): GearDef | undefined => GEAR_DEFS[name] ?? GEAR_DEFS[Object.keys(GEAR_DEFS).find((k) => name.endsWith(k)) ?? ''];
export const gearLines = (d: GearDef) => [...PRIMARY.filter((k) => d.bonus[k]).map((k) => `+${d.bonus[k]} ${k.toUpperCase()}`), ...(d.hp ? [`+${d.hp} Max HP`] : []), ...(d.mp ? [`+${d.mp} Max MP`] : []), ...(d.sta ? [`+${d.sta} Max Stamina`] : [])];

// ---- weapon ranks, stances, crits and weapon arts
export type Rank = 'F' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS';
export type Stance = 'duelist' | 'heavy_shoulder' | 'spear_guard' | 'reverse_grip' | 'archer_draw' | 'arcane_float' | 'martial_boxer';
export const RANK_POWER: Record<Rank, number> = { F: 1.4, D: 1.6, C: 2.1, B: 2.8, A: 3.6, S: 4.6, SS: 6.2 };
const LEGACY_RANK: Record<string, Rank> = { 'Rusty Longsword': 'F', Quarterstaff: 'F', 'Hunting Dagger': 'D', Shortbow: 'D', 'Apprentice Wand': 'D', 'Iron Longsword': 'C', 'Iron Dagger': 'C', 'Iron Battle Axe': 'C' };
export const META: Record<string, { rank: Rank; art?: [string, string, number] }> = {};
export const RELICS: [string, number][] = []; // [weapon, drop chance] for rare boss and elite drops
export const A_DROPS = ['Whispering Kris', 'Astral Conduit', 'Stormstring Longbow'];
const DISC_CLASS: Record<string, MainClass> = { Swordsmanship: 'Warrior', 'Heavy Arms': 'Warrior', Polearms: 'Warrior', Daggers: 'Rogue', Archery: 'Rogue', Unarmed: 'Rogue', Spellcraft: 'Mage' };
// name|rank|discipline|stat|art (Name:kind:multiplier)
(`Pike Spear|C|Polearms|str|
Oak Recurve Bow|C|Archery|agi|
Steel Claymore|B|Swordsmanship|str|
Twin Fang Stilettos|B|Daggers|agi|
Halberd of the Watch|B|Polearms|str|
Runed Aether Staff|B|Spellcraft|int|
Composite Warbow|B|Archery|agi|
Shattered Oathblade|A|Swordsmanship|str|Judgment Cut:line:3
Crimson Nodachi|A|Swordsmanship|agi|Crimson Arc:area:2.6
Dragonbone Maul|A|Heavy Arms|str|Meteor Cleave:area:3
Tempest Glaive|A|Polearms|str|Dragon Piercer:line:3.4
Whispering Kris|A|Daggers|agi|Shadow Flurry:line:2.8
Astral Conduit|A|Spellcraft|int|Star Fall:area:3
Stormstring Longbow|A|Archery|agi|Thunder Volley:line:3.2
Voidsteel Blade|S|Swordsmanship|str|Void Rift:area:4
Ashen Executioner|S|Heavy Arms|str|Executioner's Drop:line:4.2
Seraphic Spear|S|Polearms|str|Solar Flare:area:3.8
Nightveil Twinblades|S|Daggers|agi|Night Dance:area:3.6
Eclipse Grimoire|S|Spellcraft|int|Eclipse:area:4.4
First Flame Greatsword|SS|Heavy Arms|str|First Flame:area:5.5
Soulrender Katana|SS|Swordsmanship|agi|Soul Render:line:5.5
Aegis of the Unbroken|SS|Unarmed|str|Unbroken Wall:area:5`).split('\n').forEach((row) => {
  const [name, rank, disc, stat, art] = row.split('|');
  WEAPONS[name] = [stat as WStat, disc, DISC_CLASS[disc]];
  CLASSES[DISC_CLASS[disc]].weapons.push(name);
  const [an, kind, mult] = art ? art.split(':') : [];
  META[name] = { rank: rank as Rank, art: art ? [an, kind, +mult] : undefined };
  if (rank === 'S') RELICS.push([name, 0.02]);
  if (rank === 'SS') RELICS.push([name, 0.005]);
});
export const rankOf = (w: string): Rank => META[w]?.rank ?? LEGACY_RANK[w] ?? 'C';
export const artOf = (w: string) => META[w]?.art;
export const STANCE: Record<string, Stance> = { Swordsmanship: 'duelist', 'Heavy Arms': 'heavy_shoulder', Polearms: 'spear_guard', Daggers: 'reverse_grip', Archery: 'archer_draw', Spellcraft: 'arcane_float', Unarmed: 'martial_boxer' };
export const CRIT: Record<string, string> = { Swordsmanship: 'Pommel Bash', 'Heavy Arms': 'Whirlwind Cleave', Polearms: 'Impaling Lunge', Daggers: 'Backstab Blink', Archery: 'Volley Shot', Spellcraft: 'Arcane Nova', Unarmed: 'Uppercut Palm' };
export const SWING: Record<string, number> = { Daggers: 0.8, Swordsmanship: 1, Archery: 1.15, Spellcraft: 1.1, Polearms: 1.05, 'Heavy Arms': 1.4, Unarmed: 0.75 };
export const POSTURE: Record<string, number> = { 'Heavy Arms': 18, Polearms: 12, Swordsmanship: 10, Unarmed: 8, Daggers: 6, Spellcraft: 6, Archery: 5 };
