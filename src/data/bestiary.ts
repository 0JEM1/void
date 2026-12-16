import { ZONES } from './worldMap';
export const CATEGORIES = ['Humanoids', 'Beasts & Monsters', 'Undead & Spirits', 'Dragons & Draconic', 'Elementals', 'Constructs & Golems', 'Demons & Fiends', 'Celestials & Divine', 'Aberrations & Eldritch', 'Bosses & Elites'];
const DROPS = ['Iron Scrap', 'Beast Hide', 'Spirit Ash', 'Dragon Scale', 'Rune Fragment', 'Rune Fragment', 'Spirit Ash', 'Rune Fragment', 'Spirit Ash', 'Iron Scrap'];
export type Weakness = 'Fire' | 'Lightning' | 'Spirit' | 'Aura' | 'Parry';
export interface BestiaryEntry { id: string; name: string; category: string; zoneId: string; isBoss: boolean; hp: number; damage: number; weakness: Weakness; dropMaterial: string; lore: string }
// zone enemy|category|weakness|lore
const FOES = `Goblin|0|Fire|Ambushes travellers on the road.
Bandit|0|Aura|Preys on valley caravans.
Ruin Soldier|0|Lightning|Still guards a fallen gate.
Marsh Sorcerer|0|Parry|Studies among sunken halls.
Rot Hound|1|Fire|Hunts the scarlet wastes.
Golden Knight|0|Lightning|Heavy armour, rigid oaths.
Fire Monk|0|Parry|Tends a forbidden flame.
Storm Beastman|3|Parry|Rides the winds of a broken city.
Mudgulper|1|Fire|Lurks under marsh water.
Loyalist Raider|0|Aura|Raids lonely farms.
Poacher|0|Parry|Traps rare creatures.
Animated Armour|5|Lightning|A suit that never sleeps.
Cinderwyrm|4|Aura|A serpent born of embers.
Webstalker|1|Fire|A giant forest spider.
Cindervault Soldier|0|Parry|Defends the clan to the last.
Samurai|0|Parry|Patient and precise.
Estate Raider|0|Fire|Loots a burning memory.
Warrior Monk|0|Spirit|Seeks undying flesh.
Valley Gunner|0|Aura|Fires from the cliffs.
Drowned Villager|2|Spirit|Cannot leave the water.
Palace Noble|8|Aura|Drinks the years of others.
Wind Scout|0|Lightning|Watches from the treetops.
Wild Beast|1|Fire|Roams the savanna.
Flame Raider|6|Spirit|Burns what it cannot take.
Water Sprite|4|Lightning|A restless current.
Ruin Guardian|5|Lightning|Wakes when stones are moved.
Rock Golem|5|Aura|Slow, patient, very hard.
Tree Guardian|7|Fire|Sworn to the Everroot.
Bounty Hunter|9|Parry|Paid to find the Hunted.
Town Guard|9|Parry|Keeps the peace by force.`;
// name|zone|weakness|lore
const BOSS_ROWS = `Brannoch, the Gatewarden|limgrave|Parry|Bars the road to the castle.
Vaelor Starbreaker|caelid|Aura|A general lost to the rot.
Orsolon, the Hollow Blade|azula|Parry|Keeper of a sealed death.
The Gloamwood Wraith|forbidden|Spirit|A remnant in the dark wood.
Kaedric Cindervault|ashina|Lightning|Would pay any price for Cindervault.
Sevrin, the Ember Saint|fountain|Parry|The blade perfected.
Auren, the Rootbound King|arun|Fire|A false king in the great tree.
The Deepmother (Secret Boss)|sunken|Spirit|Something waiting below the valley.`;
export const BESTIARY: Record<string, BestiaryEntry> = {};
for (const row of FOES.split('\n')) {
  const [id, c, weakness, lore] = row.split('|');
  const zone = Object.values(ZONES).find((z) => z.enemy === id), tier = zone?.tier ?? 3;
  BESTIARY[id] = { id, name: id === 'Goblin' ? 'Forest Goblin' : id, category: CATEGORIES[+c], zoneId: zone?.id ?? '', isBoss: false,
    hp: 70 + tier * 20, damage: 13 + tier * 3, weakness: weakness as Weakness, dropMaterial: id === 'Goblin' ? 'Goblin Ear' : DROPS[+c], lore };
}
for (const row of BOSS_ROWS.split('\n')) {
  const [name, zoneId, weakness, lore] = row.split('|'), tier = ZONES[zoneId].tier;
  BESTIARY[name] = { id: name, name, category: CATEGORIES[9], zoneId, isBoss: true, hp: 400 + tier * 100, damage: 20 + tier * 3, weakness: weakness as Weakness, dropMaterial: 'Void Core', lore };
}
export const bossIn = (zoneId: string) => Object.values(BESTIARY).find((e) => e.isBoss && e.zoneId === zoneId);
export interface Recipe { name: string; forge: boolean; gold: number; needs: Record<string, number>; bonus?: ['health' | 'str', number] }
export const RECIPES: Recipe[] = [
  { name: 'Health Potion', forge: false, gold: 5, needs: { 'Goblin Ear': 2 } },
  { name: 'Mana Pill', forge: false, gold: 5, needs: { 'Rune Fragment': 1 } },
  { name: 'Qi Stone', forge: false, gold: 5, needs: { 'Iron Scrap': 2 } },
  { name: 'Drana Stabilizer', forge: false, gold: 30, needs: { 'Spirit Ash': 2, 'Rune Fragment': 1 } },
  { name: 'Dragonscale Aegis', forge: true, gold: 200, needs: { 'Dragon Scale': 2 }, bonus: ['health', 40] },
];
export const upgradeRecipe = (next: number): Recipe => ({ name: `Weapon +${next}`, forge: true, gold: 50 * next, needs: { 'Iron Scrap': 2 * next, ...(next >= 4 ? { 'Dragon Scale': 1 } : {}) } });

export const MOB_SKILL_POOLS: Record<string, string[]> = {
  goblin: ['Ambush Leap', 'Pocket Sand', 'Frenzy Flurry', 'Poison Shank', "Coward's Feint"],
  blade: ['Iaido Draw', 'Shield Bash', 'Sweeping Low', 'Pommel Counter', 'Lightning Blade'],
  beast: ['Pounce Bite', 'Howl Buff', 'Tail Whip', 'Bleed Lunge', 'Thrash'],
  caster: ['Fireball', 'Flame Pillar', 'Blink Step', 'Arcane Bolt', 'Flame Ward'],
  generic: ['Heavy Swing', 'Lunge', 'Sweep', 'Shove', 'Taunt'],
};
export type MobSkillType = 'strike' | 'leap' | 'multi' | 'aoe' | 'grab' | 'ranged' | 'buff' | 'feint' | 'blink';
/** aoe and grab are amber (dodge only). Everything else can be parried. */
export const MOB_SKILLS: Record<string, { type: MobSkillType; mult: number; wind: number }> = {};
`Ambush Leap|leap|1.2|1
Pocket Sand|aoe|0.5|0.7
Frenzy Flurry|multi|1.5|0.9
Poison Shank|strike|1|0.8
Coward's Feint|feint|1|1
Iaido Draw|strike|1.8|1.2
Shield Bash|strike|1.1|0.8
Sweeping Low|aoe|1.3|1.1
Pommel Counter|strike|1|0.6
Lightning Blade|multi|1.8|1
Pounce Bite|leap|1.4|1
Howl Buff|buff|1|1.2
Tail Whip|aoe|1|0.9
Bleed Lunge|strike|1.2|0.9
Thrash|multi|1.6|0.9
Fireball|ranged|1.4|1.2
Flame Pillar|aoe|1.8|1.4
Blink Step|blink|1|0.7
Arcane Bolt|ranged|1|0.8
Flame Ward|buff|1|1.2
Heavy Swing|strike|1.5|1.2
Lunge|leap|1.2|1
Sweep|aoe|1|1.1
Shove|grab|1|0.9
Taunt|feint|1|1`.split('\n').forEach((row) => { const [n, type, mult, wind] = row.split('|'); MOB_SKILLS[n] = { type: type as MobSkillType, mult: +mult, wind: +wind }; });
export function rollSkill(key: string) {
  const e = BESTIARY[key];
  const pool = /Goblin/.test(key) ? 'goblin' : e?.isBoss || /Knight|Samurai|Soldier|Hunter|Guard|Armour|Gunner|Bandit|Raider|Poacher|Monk$/.test(key) && !/Fire Monk|Flame/.test(key) ? 'blade'
    : e?.category === 'Beasts & Monsters' ? 'beast' : /Sorcerer|Fire Monk|Flame|Sprite|Noble|Wind Scout/.test(key) ? 'caster' : 'generic';
  const list = MOB_SKILL_POOLS[pool];
  return list[Math.floor(Math.random() * list.length)];
}
