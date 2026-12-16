import type { SaveData } from '../types/game';
export interface Zone { id: string; name: string; continent: string; tier: number; biome: string; enemy: string; exits: string[] }
export const BIOMES: Record<string, [string, string]> = {
  forest: ['#1f3a2c', '#244232'], gold: ['#6b5a22', '#756327'], rot: ['#5b2320', '#662a24'], snow: ['#8fa0ae', '#9aabb9'],
  lake: ['#1d4256', '#224a60'], stone: ['#45434f', '#4d4b58'], dark: ['#10201a', '#13251e'], ash: ['#3d3432', '#453b38'],
};
// id|name|tier|biome|enemy|links (each link written once)
const TABLE: Record<string, string> = {
'Tutorial': `forest_road|A Forest Road|0|forest|Goblin|lannegar`,
'Valenreach Heartland': `lannegar|Harrowmere Vale|1|forest|Bandit|limgrave
limgrave|Valenreach Harbor|2|forest|Ruin Soldier|liurnia,caelid,coast
liurnia|Mistveil Lakes|4|lake|Marsh Sorcerer|altus
caelid|Emberrot Barrens|7|rot|Rot Hound|
altus|Goldspire Plateau|6|gold|Golden Knight|giants
giants|Titanrest Summit|8|snow|Fire Monk|azula
azula|Stormwreck Citadel|9|stone|Storm Beastman|`,
'Elderwood Canopy': `coast|Tidecut Cavern (Port)|3|lake|Mudgulper|feldcroft,outskirts
feldcroft|Thornfield|4|forest|Loyalist Raider|shogwarts
shogwarts|Southmoor|2|forest|Poacher|castle
castle|Aurelith Keep|1|stone|Animated Armour|hogsmeade,forbidden
hogsmeade|Frostbrook Village|2|snow|Cinderwyrm|
forbidden|Gloamwood|8|dark|Webstalker|`,
'Cindervein Caldera': `outskirts|Kestrel Reach (Port)|3|ash|Cindervault Soldier|ashina,swilvane
ashina|Cindervault Castle|5|stone|Samurai|hirata,senpou,sunken
hirata|Smolder Estate|4|ash|Estate Raider|
senpou|Hollowbell Temple|6|stone|Warrior Monk|
sunken|Drownedvale|7|lake|Valley Gunner|mibu
mibu|Mirewick Village|7|dark|Drowned Villager|fountain
fountain|Sunwell Palace|9|gold|Palace Noble|`,
'Frostspire Crags': `swilvane|Windhaven (Port)|3|forest|Wind Scout|arun
freelia|Amberplain|3|gold|Wild Beast|
gattan|Cinderhold|5|rot|Flame Raider|
undine|Brineglass Shallows|4|lake|Water Sprite|
spriggan|Rootwoven Ruins|6|stone|Ruin Guardian|
gnome|Stoneroot Heights|5|snow|Rock Golem|
arun|The Everroot|9|gold|Tree Guardian|freelia,gattan,undine,spriggan,gnome`,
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
