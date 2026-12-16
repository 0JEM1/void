import type { ActiveSkill, CompanionId, GuildId } from '../types/game';
export const FACTIONS: Record<string, string> = {
  varsilia: 'Valenreach Crown', ilmara: 'Goldspire Concord', mercia: 'Emberrot Marches', thuriam: 'Aurelith Conclave', ashina: 'Cindervault Clan', senpou: 'Hollowbell Order',
  sylph: 'Windhaven & Amberplain Alliance', salamander: 'Cinderhold Dominion',
  warriors: 'Warrior’s Guild', wizards: 'Wizard’s Guild', clerics: 'The Triad / Clerics', seventh_house: 'Veilhand House',
};
export const ZONE_FACTION: Record<string, string> = {};
Object.entries({
  varsilia: 'lannegar limgrave liurnia', ilmara: 'altus giants azula', mercia: 'caelid', thuriam: 'castle shogwarts hogsmeade forbidden feldcroft coast',
  ashina: 'ashina outskirts hirata sunken mibu fountain', senpou: 'senpou', sylph: 'swilvane freelia arun undine spriggan gnome', salamander: 'gattan',
}).forEach(([f, zones]) => zones.split(' ').forEach((z) => (ZONE_FACTION[z] = f)));
export const RIVALS: Record<string, string> = {};
[['varsilia', 'mercia'], ['ashina', 'senpou'], ['sylph', 'salamander'], ['warriors', 'wizards'], ['clerics', 'seventh_house']]
  .forEach(([a, b]) => { RIVALS[a] = b; RIVALS[b] = a; });
export function getRepTier(score: number) {
  if (score <= -50) return { name: 'Hunted', price: 1.3, effect: 'Guards attack, bounty hunters ambush, no contracts' };
  if (score <= -10) return { name: 'Unfriendly', price: 1.3, effect: 'Prices +30%, no contracts' };
  if (score < 25) return { name: 'Neutral', price: 1, effect: 'Standard prices' };
  if (score < 60) return { name: 'Friendly', price: 0.9, effect: '10% discount' };
  return { name: 'Honored', price: 0.75, effect: '25% discount, free inn, relic gear' };
}
type SkillRow = [string, ActiveSkill['kind'], number, number, number]; // name, kind, cooldown s, MP, aura
export const GUILDS: Record<GuildId, { perk: string; skills: SkillRow[] }> = {
  warriors: { perk: '+15% melee damage; melee builds posture', skills: [['Heavy Cleave', 'area', 7, 0, 18], ['Shield Bash', 'hit', 6, 0, 12]] },
  wizards: { perk: '+20% flowing mana and spell damage', skills: [['Arcane Nova', 'area', 9, 35, 0], ['Mana Shield', 'ward', 15, 25, 0]] },
  clerics: { perk: '+25% healing and undead/spirit damage', skills: [['Sacred Intervention', 'heal', 14, 30, 0]] },
  seventh_house: { perk: '+20% quest gold, stealth, 20% critical chance', skills: [['Shadow Ambush', 'hit', 7, 0, 15]] },
};
export const GUILD_QUESTS: Record<string, GuildId> = { book: 'wizards', outpost: 'warriors', smugglers: 'seventh_house' };
export const QUEST_REP = { Story: 15, Guild: 12, Companion: 10, Side: 10, 'Town Hall': 8 };
export const SOLDIERS: Record<string, string> = { 'Cindervault Soldier': 'ashina', Samurai: 'ashina', 'Warrior Monk': 'senpou', 'Golden Knight': 'ilmara', 'Flame Raider': 'salamander' };
export const UNDEAD = ['Drowned Villager', 'Water Sprite'];
export const COMPANIONS: Record<CompanionId, { name: string; role: string; zone: string; maxHp: number; weapon: string }> = {
  grissenda: { name: 'Marrowyn', role: 'Warrior: taunts, tanks, lowers damage you take', zone: 'limgrave', maxHp: 220, weapon: 'Sword and Shield' },
  hirge: { name: 'Thessaly', role: 'Cleric: heals below 45% HP, smites undead', zone: 'altus', maxHp: 130, weapon: 'Mace' },
  adaon: { name: 'Corvane', role: 'Rogue: fast, critical hits, disarms chests', zone: 'coast', maxHp: 110, weapon: 'Daggers' },
};
export const CONSUMABLES = { 'Health Potion': 20, 'Mana Pill': 20, 'Qi Stone': 25, 'Drana Stabilizer': 60, 'Spiced Fish': 15, 'Trail Ration': 12, 'Hearty Stew': 25 };
export const GEAR = [
  { name: 'Guard Cloak', price: 80, stat: 'health', bonus: 15, minRep: -100 },
  { name: 'Relic Blade', price: 300, stat: 'str', bonus: 4, minRep: 60 },
  { name: 'Relic Mail', price: 300, stat: 'health', bonus: 30, minRep: 60 },
] as const;
