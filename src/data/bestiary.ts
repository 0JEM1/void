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
Dugbog|1|Fire|Lurks under marsh water.
Loyalist Raider|0|Aura|Raids lonely farms.
Poacher|0|Parry|Traps rare creatures.
Animated Armour|5|Lightning|A suit that never sleeps.
Ashwinder|4|Aura|A serpent born of embers.
Acromantula|1|Fire|A giant forest spider.
Ashina Soldier|0|Parry|Defends the clan to the last.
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
Tree Guardian|7|Fire|Sworn to the World Tree.
Bounty Hunter|9|Parry|Paid to find the Hunted.
Town Guard|9|Parry|Keeps the peace by force.`;
// name|zone|weakness|lore
const BOSS_ROWS = `Margit, the Fell Omen|limgrave|Parry|Bars the road to the castle.
Starscourge Radahn|caelid|Aura|A general lost to the rot.
Maliketh, the Black Blade|azula|Parry|Keeper of a sealed death.
Lord Voldemort’s Shade|forbidden|Spirit|A remnant in the dark wood.
Genichiro Ashina|ashina|Lightning|Would pay any price for Ashina.
Isshin, the Sword Saint|fountain|Parry|The blade perfected.
Oberon, the Fairy King|arun|Fire|A false king in the great tree.
Undermother (Secret Boss)|sunken|Spirit|Something waiting below the valley.`;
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
export interface Recipe { name: string; forge: boolean; gold: number; needs: Record<string, number>; bonus?: ['health' | 'strength', number] }
export const RECIPES: Recipe[] = [
  { name: 'Health Potion', forge: false, gold: 5, needs: { 'Goblin Ear': 2 } },
  { name: 'Mana Pill', forge: false, gold: 5, needs: { 'Rune Fragment': 1 } },
  { name: 'Qi Stone', forge: false, gold: 5, needs: { 'Iron Scrap': 2 } },
  { name: 'Drana Stabilizer', forge: false, gold: 30, needs: { 'Spirit Ash': 2, 'Rune Fragment': 1 } },
  { name: 'Dragonscale Aegis', forge: true, gold: 200, needs: { 'Dragon Scale': 2 }, bonus: ['health', 40] },
  { name: 'Voidsteel Blade', forge: true, gold: 250, needs: { 'Void Core': 1, 'Iron Scrap': 5 }, bonus: ['strength', 6] },
];
export const upgradeRecipe = (next: number): Recipe => ({ name: `Weapon +${next}`, forge: true, gold: 50 * next, needs: { 'Iron Scrap': 2 * next, ...(next >= 4 ? { 'Dragon Scale': 1 } : {}) } });
