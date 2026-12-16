import { SLOTS, type Profile, type ActiveSkill, type LiveState, type LifeSkill, type MainClass, type NewSave, type Track, type SaveData, type Settings, type SlotId } from '../types/game';
import { RENAMES } from '../data/world';
import { CLASSES, HIDDEN_POWER, classBonus, computeStats } from '../data/creationData';
import { CATALOG } from '../data/quests';
import { LIFE_SKILLS, syncBonus } from '../systems/masterySystem';
function read<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(`void:${key}`); return raw ? (JSON.parse(raw) as T) : fallback; }
  catch { return fallback; }
}
function write(key: string, value: unknown): boolean {
  try { localStorage.setItem(`void:${key}`, JSON.stringify(value)); return true; } catch { return false; }
}
export const getSettings = () => read<Settings>('settings', { levelMode: 'manual', combatLog: true, master: 80, music: 60, sfx: 70, muted: false, dpad: matchMedia('(pointer: coarse)').matches });
export const saveSettings = (s: Settings) => write('settings', s);
export const getProfile = () => read<Profile>('profile', { displayName: '' });
export const saveProfile = (p: Profile) => write('profile', p);
const DEFAULTS = (): Omit<SaveData, 'name' | 'race' | 'level' | 'continent' | 'timestamp' | keyof LiveState> => ({
  xp: 0, stats: { str: 10, agi: 10, int: 10, con: 10, wis: 10, lck: 10, mana: 100, health: 100, aura: 50 }, dranaAffinity: null,
  elementalBranch: null, weapon: null, talents: [], flowingMana: 100, hardenedMana: 50, skillPoints: 0,
});
function live(s: NewSave): LiveState {
  const type = s.dranaAffinity ?? 'Martial Vigor & Kinetic Force';
  const skill = (name: string, kind: ActiveSkill['kind'], sec: number, mpCost: number, auraCost: number): ActiveSkill =>
    ({ name, kind, cooldownMs: sec * 1000, remainingCooldownMs: 0, mpCost, auraCost, dranaType: type });
  const el = s.elementalBranch ?? 'Fire';
  const own = s.mainClass === 'Mage' ? [skill(`${el} Bolt`, 'hit', 3, 20, 0), skill('Mana Barrier', 'ward', 14, 25, 0)]
    : s.mainClass === 'Rogue' ? [skill('Shadow Strike', 'hit', 4, 0, 12), skill('Kinetic Burst', 'area', 9, 0, 20)]
    : [skill('Power Strike', 'hit', 4, 0, 12), skill('Fast Healing', 'heal', 12, 0, 20)];
  const done = s.tutorialGraduated ?? false, n = done ? 0 : Math.min(s.level, 5) - 1;
  return { soulbound: [], worldRelicClaims: {}, equippedGear: {}, gearPools: { health: 0, mana: 0, aura: 0 }, weaponUpgrades: {}, unlockedAura: 'none', bonusStats: classBonus(s.mainClass ?? 'Warrior'), lifeSkills: Object.fromEntries(LIFE_SKILLS.map((k) => [k, { level: 0, xp: 0 }])) as Record<LifeSkill, Track>, weaponMastery: {}, skillMastery: {}, mainClass: s.mainClass ?? 'Warrior', subClass: null, unlockedHiddenClasses: [], gold: 50, bestiary: {}, defeatedBosses: [], materials: {}, weaponUpgradeLevel: 0, reputation: {}, joinedGuild: null, activeCompanionId: null, companionState: null, activeQuests: done ? [] : [{ ...CATALOG.letter, progress: 0 }], completedQuests: done ? ['letter'] : [], failedQuests: [],
    townHallBoard: {}, tutorialBonusStats: { str: n, agi: n, int: n }, currentHp: s.stats.health, currentMp: s.stats.mana, currentAura: s.stats.aura, recoveryCharges: 3, maxRecoveryCharges: 3,
    quickSlots: [{ name: 'Health Potion', qty: 3 }, { name: 'Mana Pill', qty: 2 }, { name: 'Qi Stone', qty: 2 }, null, null],
    skillSlots: [...own, skill('Sweeping Arc', 'area', 6, 0, 15), null], inventory: s.weapon ? [s.weapon] : [],
    position: { x: 100, y: 320 }, chestOpened: false,
    currentZoneId: 'forest_road', discoveredZones: ['forest_road'], tutorialGraduated: false, zoneTimers: {}, zoneState: {}, inGameMinutes: 0 };
}
/** Older saves are filled with safe defaults. */
export function getSave(id: SlotId): SaveData | null {
  const s = read<SaveData | null>(id, null);
  if (!s) return null;
  const first = !('equippedGear' in s); // saves from before the equipment system
  const base = { ...DEFAULTS(), ...s, race: 'Human' };
  base.mainClass ??= /Elemental|Spirit/.test(s.dranaAffinity ?? '') ? 'Mage' : CLASSES.Rogue.weapons.includes(s.weapon ?? '') ? 'Rogue' : 'Warrior';
  const o = base.stats as unknown as Record<string, number>;
  base.stats = { ...computeStats(base.mainClass), ...o, str: o.str ?? o['strength'] ?? 10, agi: o.agi ?? o['speed'] ?? 10, int: o.int ?? o['mind'] ?? 10 };
  const renamed: Record<string, string> = { Bow: 'Longbow', Wand: 'Arcane Wand', Quarterstaff: 'Wooden Staff' };
  base.weapon = renamed[base.weapon ?? ''] ?? base.weapon;
  base.dranaAffinity = HIDDEN_POWER[base.subClass ?? ''] ?? CLASSES[base.mainClass].power;
  base.elementalBranch = base.mainClass === 'Mage' ? base.elementalBranch ?? 'Fire' : null;
  const full = { ...live(base), ...base };
  if (first) for (const [k, v] of [['Guard Cloak', 15], ['Relic Mail', 30], ['Dragonscale Aegis', 40]] as const) for (const n of full.inventory) if (n.endsWith(k)) full.stats.health -= v; // bought gear used to add stats directly
  if (full.weapon && !full.inventory.includes(full.weapon)) full.inventory.push(full.weapon);
  if (full.weaponUpgradeLevel > 0 && full.weapon) { full.weaponUpgrades[full.weapon] ??= full.weaponUpgradeLevel; full.weaponUpgradeLevel = 0; }
  const ren = (k: string) => RENAMES[k] ?? k; // earlier boss and enemy names
  full.defeatedBosses = full.defeatedBosses.map(ren);
  full.bestiary = Object.fromEntries(Object.entries(full.bestiary).map(([k, v]) => [ren(k), v]));
  full.activeQuests.forEach((q) => { q.targetName = ren(q.targetName); });
  syncBonus(full);
  return full;
}
export const writeSave = (id: SlotId, data: NewSave) => write(id, data);
export const deleteSave = (id: SlotId) => write(id, null);
export function createTestSave(id: SlotId) {
  const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  writeSave(id, { ...DEFAULTS(), name: pick(['Kael', 'Mira', 'Jin', 'Seren']), race: 'Human', mainClass: pick<MainClass>(['Warrior', 'Mage', 'Rogue']), weapon: pick(['Longsword', 'Arcane Wand', 'Dagger', 'Longbow']),
    continent: 'Valenreach Heartland', tutorialGraduated: true, currentZoneId: 'lannegar', discoveredZones: ['lannegar'], level: 1 + Math.floor(Math.random() * 50), timestamp: Date.now() });
}
