import type { SaveData } from '../types/game';
export interface Zone { id: string; name: string; continent: string; tier: number; biome: string; enemy: string; exits: string[] }
export const BIOMES: Record<string, [string, string]> = {
  forest: ['#1f3a2c', '#244232'], gold: ['#6b5a22', '#756327'], rot: ['#5b2320', '#662a24'], snow: ['#8fa0ae', '#9aabb9'],
  lake: ['#1d4256', '#224a60'], stone: ['#45434f', '#4d4b58'], dark: ['#10201a', '#13251e'], ash: ['#3d3432', '#453b38'],
};
// id|name|tier|biome|enemy|links (each link written once)
const TABLE: Record<string, string> = {
'Tutorial': `forest_road|A Forest Road|0|forest|Goblin|lannegar`,
'The Shattered Lands': `lannegar|Lannegar Valley|1|forest|Bandit|limgrave
limgrave|Limgrave (Docks, Gatefront)|2|forest|Ruin Soldier|liurnia,caelid,coast
liurnia|Liurnia of the Lakes|4|lake|Marsh Sorcerer|altus
caelid|Caelid|7|rot|Rot Hound|
altus|Altus Plateau|6|gold|Golden Knight|giants
giants|Mountaintops of the Giants|8|snow|Fire Monk|azula
azula|Crumbling Farum Azula|9|stone|Storm Beastman|`,
'The Arcane Highlands': `coast|Coastal Cavern (Port)|3|lake|Dugbog|feldcroft,outskirts
feldcroft|Feldcroft Region|4|forest|Loyalist Raider|shogwarts
shogwarts|South Hogwarts Region|2|forest|Poacher|castle
castle|Hogwarts Grounds & Castle|1|stone|Animated Armour|hogsmeade,forbidden
hogsmeade|Hogsmeade Valley|2|snow|Ashwinder|
forbidden|Forbidden Forest|8|dark|Acromantula|`,
'Ashina & The Sacred Peaks': `outskirts|Ashina Outskirts (Port)|3|ash|Ashina Soldier|ashina,swilvane
ashina|Ashina Castle|5|stone|Samurai|hirata,senpou,sunken
hirata|Hirata Estate|4|ash|Estate Raider|
senpou|Senpou Temple, Mt. Kongo|6|stone|Warrior Monk|
sunken|Sunken Valley|7|lake|Valley Gunner|mibu
mibu|Mibu Village|7|dark|Drowned Villager|fountain
fountain|Fountainhead Palace|9|gold|Palace Noble|`,
'Alfheim & The World Tree': `swilvane|Swilvane (Sylph Port)|3|forest|Wind Scout|arun
freelia|Freelia (Cait Sith)|3|gold|Wild Beast|
gattan|Gattan (Salamander)|5|rot|Flame Raider|
undine|Undine Territory|4|lake|Water Sprite|
spriggan|Spriggan Ancient Ruins|6|stone|Ruin Guardian|
gnome|Gnome & Leprechaun Highlands|5|snow|Rock Golem|
arun|The World Tree (Arun)|9|gold|Tree Guardian|freelia,gattan,undine,spriggan,gnome`,
};
export const ZONES: Record<string, Zone> = {};
const links: [string, string][] = [];
for (const [continent, rows] of Object.entries(TABLE)) for (const row of rows.split('\n')) {
  const [id, name, tier, biome, enemy, to] = row.split('|');
  ZONES[id] = { id, name, continent, tier: +tier, biome, enemy, exits: [] };
  to.split(',').filter(Boolean).forEach((t) => links.push([id, t]));
}
links.forEach(([a, b]) => { ZONES[a].exits.push(b); ZONES[b].exits.push(a); });
export const CONTINENTS = Object.keys(TABLE);
export const PORTS = ['limgrave', 'coast', 'outskirts', 'swilvane'];
export const RESPAWN_MS = 540_000;
/** -1 = no timer running, 0 = due. */
export const respawnIn = (s: SaveData, id: string) => (id in s.zoneTimers ? Math.max(0, RESPAWN_MS - (Date.now() - s.zoneTimers[id])) : -1);
