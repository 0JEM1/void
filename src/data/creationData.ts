import type { Affinity, Element, Movement, Race, RaceCategory, Stats } from '../types/game';
// Name|STR SPD MIND MP HP AURA (last three x10)|traits   (* = locked)
const TABLE: Record<RaceCategory, string> = {
'Humanoid': `Human|0 0 0 0 0 0|+10% all stat growth, +1 starting skill point
Dwarf|2 -1 0 0 2 1|Master forging, earth affinity, +40% poison/toxin resistance
Elf|-1 1 2 3 -1 0|Exceptional flowing mana regen, bow precision
Dark Elf|0 2 1 2 -1 0|Shadow magic, +30% stealth and poison resistance
Beastmen|1 2 -1 -2 1 0|Enhanced senses, claw/fang unarmed bonus, +15% speed
Lizardmen|1 -1 0 -1 3 1|+20% physical defence, swamp survival, HP regen
Oni|4 0 -1 -2 2 2|Rage strength, horn channelling, fear aura
Dragonoid|3 0 0 0 2 2|+25% elemental resistance, berserk strength
Centaur|2 4 -1 -2 2 0|+35% overland speed and stamina, charge multiplier
Merfolk|-1 0 2 3 0 0|Breathes water, water magic boost, sonar
Goblin|-2 3 0 -1 -2 0|Ambush criticals, trap detection, swarm agility
Orc|4 -1 -2 -3 3 1|Brute strength, +25% stamina regen, toughness
Minotaur|6 -1 -2 -4 4 1|Unmatched raw strength, labyrinth instinct
Insectoid|1 2 -1 -1 1 1|Exoskeleton, venom strike, short aerial dash
Kitsune|-2 1 3 4 -2 0|Foxfire illusion and lightning, shapeshift disguise
Tengu|0 2 1 0 -1 1|Wind mastery, swordsmanship bonus, burst flight`,
'Undead & Spirit': `Vampire|2 2 1 1 0 0|Blood drain, night vision
Dhampir|1 2 0 0 0 0|Blood sense, vampire agility, no sunlight penalty
Spectre|-3 1 3 5 -3 -1|Intangibility phase
Wraith|-1 1 3 3 -2 0|Soul drain, phases thin barriers, curse affinity
Skeleton|1 0 0 -1 0 1|Immune to bleed, poison, organ criticals; fear aura
Lich|-3 -1 5 10 -2 -1|Necromancy, huge flowing mana, phylactery anchor
Ghoul|2 1 -2 -3 3 0|Rapid regeneration, predator instincts, limb manifestation
Shinigami|1 1 2 2 -1 1|Soul reaping, spirit blade resonance, death magic
Zombie|2 -3 -3 -4 6 0|Undying tenacity, pain immunity, infection strike`,
'Mythical & Supernatural': `Angel|0 1 2 4 0 0|Divine light magic, healing boost
Fallen Angel|1 1 2 3 -1 0|Dark light magic, despair manipulation
Demon|3 0 1 2 0 1|Chaos and dark energy, fire resistance, fear aura
Dryad|-1 -1 2 3 1 0|Nature control, fast HP/MP regen in forests
Fairy|-4 4 2 3 -3 -1|Tiny frame, high evasion, illusion, nature whispers
Dragon|3 0 1 2 3 2|Elemental breath, high magic resistance
Giant / Titan|7 -3 -2 -4 8 1|Massive HP and strength, shockwave cleave
Yokai / Ayakashi|-1 1 3 3 -1 0|Spirit haunting, elemental trickery, illusion
*Celestial|0 0 0 0 0 0|Rare: cosmic and time awareness
*God / Deity|0 0 0 0 0 0|Rare: domain control`,
'Artificial': `Homunculus|0 0 1 1 1 0|Alchemical regeneration, talent adaptability
Android / Cyborg|2 0 1 -4 3 1|Targeting HUD, durable, EMP vulnerability
Construct / Golem|3 -3 0 -3 5 2|Near-immune to mind control and poison, heavy plating
Doll / Puppet|-1 1 2 3 0 0|Magic synchronisation, core resilience, mimicry`,
'Other / Isekai': `Slime (Humanoid)|-1 0 0 1 3 0|Skill absorption and mimicry, shock absorption
*Monster / Demon Lord|0 0 0 0 0 0|Evolution: monster command, aura pressure
Narehate|0 0 0 0 0 0|Abyssal mutation: random +8 to one stat, -4 to another (pools x10)`,
};
const fly = (note: string): Movement => ({ type: 'flight', note });
const MOVES: Record<string, Movement> = {
  Vampire: { type: 'hover', doubleJump: true, seconds: 10, note: 'Double jump: 10s hover, no fall damage, ignores ground and earth attacks' },
  Spectre: { type: 'flight', doubleJump: true, seconds: 300, mpDrainPerSec: 10, cooldownSeconds: 900, note: 'Double jump: 5 min free flight, then 10 MP/s while airborne; 15 min cooldown' },
  Angel: fly('Winged flight'), 'Fallen Angel': fly('Winged flight'), Fairy: fly('Flight'), Dragon: fly('Flight'),
  Tengu: fly('Short-burst flight'), Insectoid: { type: 'ground', note: 'Short aerial dash' },
};
export const CATEGORIES = Object.keys(TABLE) as RaceCategory[];
export const RACES: Race[] = CATEGORIES.flatMap((category) => TABLE[category].split('\n').map((line) => {
  const [raw, mods, passive] = line.split('|');
  const name = raw.replace('*', '');
  return { name, category, passive, locked: raw !== name, mods: mods.split(' ').map(Number), movement: MOVES[name] ?? { type: 'ground', note: 'On foot' } };
}));
export const AFFINITIES: Record<Affinity, string> = {
  'Physical Magic': 'Immunity, then Enhancement, Fast Healing, Shapeshift. +2 STR, +20 aura.',
  'Elemental Magic': 'One branch of the Elemental Octagram. +30 MP.',
  'Spirit Magic': 'Spirit physiology, illusions, mind invasion, cursing, life/death force. +3 Mind, +10 MP.',
};
export const ELEMENTS: Element[] = ['Fire', 'Metal', 'Rock', 'Wood', 'Water', 'Ice', 'Wind', 'Lightning'];
export const WEAPONS: Record<string, string[]> = {
  'Swords': ['Longsword', 'Katana', 'Twin Swords', 'Sword of Qi'], 'Spears & Polearms': ['Spear', 'Halberd'], 'Daggers': ['Dagger'],
  'Axes': ['Battle Axe'], 'Maces & Hammers': ['Mace', 'War Hammer'], 'Staffs': ['Quarterstaff'], 'Whips': ['Whip'],
  'Claws & Gauntlets': ['Claws', 'Gauntlets'], 'Bows & Crossbows': ['Bow', 'Crossbow'], 'Throwing Weapons': ['Throwing Knives'],
  'Magic Staves/Wands': ['Magic Staff', 'Wand'], 'Shields': ['Shield'],
};
export const isBow = (weapon: string) => WEAPONS['Bows & Crossbows'].includes(weapon);
export function computeStats(race: Race, affinity: Affinity, mutation: [number, number]): Stats {
  const v = [10, 10, 10, 100, 100, 50].map((base, i) => {
    const scale = i < 3 ? 1 : 10;
    const m = race.name === 'Narehate' ? (i === mutation[0] ? 8 : i === mutation[1] ? -4 : 0) : race.mods[i];
    return base + m * scale;
  });
  if (affinity === 'Physical Magic') { v[0] += 2; v[5] += 20; }
  if (affinity === 'Elemental Magic') v[3] += 30;
  if (affinity === 'Spirit Magic') { v[2] += 3; v[3] += 10; }
  const [strength, speed, mind, mana, health, aura] = v;
  return { strength, speed, mind, mana, health, aura };
}
export const xpForLevel = (level: number) => 10000 * 2.5 ** (level - 1);

export interface Build { race: Race; affinity: Affinity; weapon: string; stats: Stats }
export interface Talent { name: string; needs: string; effect: string; ok: (b: Build) => boolean }
const t = (name: string, effect: string, needs = 'None', ok: Talent['ok'] = () => true): Talent => ({ name, effect, needs, ok });
const wields = (...w: string[]) => (b: Build) => w.includes(b.weapon);
export const TALENTS: Talent[] = [
  t('Iron Body', '+10% max HP', 'STR 12 or Physical Magic', (b) => b.stats.strength >= 12 || b.affinity === 'Physical Magic'),
  t('Drana Overdrive', 'In Drana State: +40% damage at double strain'),
  t('Eagle Eye', '+15% ranged accuracy', 'Bow or Mind 12', (b) => isBow(b.weapon) || b.stats.mind >= 12),
  t('Qi Conductor', '+15% aura coating', 'Sword of Qi or staff', wields('Sword of Qi', 'Quarterstaff', 'Magic Staff')),
  t('Shadow Step', 'Longer dodge', 'Speed 12, Dark Elf or Vampire', (b) => b.stats.speed >= 12 || ['Dark Elf', 'Vampire'].includes(b.race.name)),
  t('Alchemical Blood', 'Potions +25%', 'Artificial or Mind 12', (b) => b.race.category === 'Artificial' || b.stats.mind >= 12),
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
  t('Octagram Student', 'Learn neighbouring elements sooner', 'Elemental Magic', (b) => b.affinity === 'Elemental Magic'),
  t('Soul Sight', 'See hidden spirits', 'Spirit Magic', (b) => b.affinity === 'Spirit Magic'),
  t('Fast Recovery', '+20% HP regen', 'Physical Magic or HP 130', (b) => b.affinity === 'Physical Magic' || b.stats.health >= 130),
  t('Spear Wall', 'Stops charges', 'Spear or Halberd', wields('Spear', 'Halberd')),
  t('Sunder', 'Cracks armour', 'Axe, mace or hammer', wields('Battle Axe', 'Mace', 'War Hammer')),
  t('Binding Lash', 'Chance to root', 'Whip', wields('Whip')),
];
