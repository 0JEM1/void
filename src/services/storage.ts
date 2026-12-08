import { SLOTS, type Profile, type ActiveSkill, type LiveState, type MainClass, type NewSave, type SaveData, type Settings, type SlotId } from '../types/game';
import { CLASSES, HIDDEN_POWER } from '../data/creationData';
import { CATALOG } from '../data/quests';
function read<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(`void:${key}`); return raw ? (JSON.parse(raw) as T) : fallback; }
  catch { return fallback; }
}
function write(key: string, value: unknown): boolean {
  try { localStorage.setItem(`void:${key}`, JSON.stringify(value)); return true; } catch { return false; }
}
export const getSettings = () => read<Settings>('settings', { levelMode: 'manual', combatLog: true, master: 80, music: 60, sfx: 70, muted: false, dpad: matchMedia('(pointer: coarse)').matches });
export const saveSettings = (s: Settings) => write('settings', s);
export const getProfile = () => read<Profile>('profile', { supporter: false, claimed: 0, displayName: '' });
export const saveProfile = (p: Profile) => write('profile', p);
const DEFAULTS = (): Omit<SaveData, 'name' | 'race' | 'level' | 'continent' | 'timestamp' | 'xpBoost' | keyof LiveState> => ({
  xp: 0, stats: { strength: 10, speed: 10, mind: 10, mana: 100, health: 100, aura: 50 }, dranaAffinity: null,
  elementalBranch: null, weapon: null, talents: [], flowingMana: 100, hardenedMana: 50, skillPoints: 0,
});
function live(s: NewSave): LiveState {
  const type = s.dranaAffinity ?? 'Physical Magic';
  const skill = (name: string, kind: ActiveSkill['kind'], sec: number, mpCost: number, auraCost: number): ActiveSkill =>
    ({ name, kind, cooldownMs: sec * 1000, remainingCooldownMs: 0, mpCost, auraCost, dranaType: type });
  const el = s.elementalBranch ?? 'Fire';
  const own = s.mainClass === 'Mage' ? [skill(`${el} Bolt`, 'hit', 3, 20, 0), skill('Mana Barrier', 'ward', 14, 25, 0)]
    : s.mainClass === 'Rogue' ? [skill('Shadow Strike', 'hit', 4, 0, 12), skill('Kinetic Burst', 'area', 9, 0, 20)]
    : [skill('Power Strike', 'hit', 4, 0, 12), skill('Fast Healing', 'heal', 12, 0, 20)];
  const done = s.tutorialGraduated ?? false, n = done ? 0 : Math.min(s.level, 5) - 1;
  return { mainClass: s.mainClass ?? 'Warrior', subClass: null, unlockedHiddenClasses: [], gold: 50, bestiary: {}, defeatedBosses: [], materials: {}, weaponUpgradeLevel: 0, reputation: {}, joinedGuild: null, activeCompanionId: null, companionState: null, activeQuests: done ? [] : [{ ...CATALOG.letter, progress: 0 }], completedQuests: done ? ['letter'] : [], failedQuests: [],
    townHallBoard: {}, tutorialBonusStats: { strength: n, speed: n, mind: n }, currentHp: s.stats.health, currentMp: s.stats.mana, currentAura: s.stats.aura, recoveryCharges: 3, maxRecoveryCharges: 3,
    quickSlots: [{ name: 'Health Potion', qty: 3 }, { name: 'Mana Pill', qty: 2 }, { name: 'Qi Stone', qty: 2 }, null, null],
    skillSlots: [...own, skill('Sweeping Arc', 'area', 6, 0, 15), null], inventory: [s.weapon ?? 'Longsword', `${type} primer`],
    position: { x: 40, y: 80 }, chestOpened: false,
    currentZoneId: 'forest_road', discoveredZones: ['forest_road'], tutorialGraduated: false, zoneTimers: {}, zoneState: {}, inGameMinutes: 0 };
}
/** Older saves are filled with safe defaults. */
export function getSave(id: SlotId): SaveData | null {
  const s = read<SaveData | null>(id, null);
  if (!s) return null;
  const base = { ...DEFAULTS(), ...s, race: 'Human' };
  base.mainClass ??= /Elemental|Spirit/.test(s.dranaAffinity ?? '') ? 'Mage' : CLASSES.Rogue.weapons.includes(s.weapon ?? '') ? 'Rogue' : 'Warrior';
  base.dranaAffinity = HIDDEN_POWER[base.subClass ?? ''] ?? CLASSES[base.mainClass].power;
  base.elementalBranch = base.mainClass === 'Mage' ? base.elementalBranch ?? 'Fire' : null;
  return { ...live(base), ...base };
}
export const writeSave = (id: SlotId, data: NewSave) => write(id, data);
export const deleteSave = (id: SlotId) => write(id, null);
export function createTestSave(id: SlotId) {
  const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  writeSave(id, { ...DEFAULTS(), name: pick(['Kael', 'Mira', 'Jin', 'Seren']), race: 'Human', mainClass: pick<MainClass>(['Warrior', 'Mage', 'Rogue']), weapon: pick(['Longsword', 'Wand', 'Dagger', 'Bow']),
    continent: 'The Shattered Lands', tutorialGraduated: true, currentZoneId: 'lannegar', discoveredZones: ['lannegar'], level: 1 + Math.floor(Math.random() * 50), timestamp: Date.now(), xpBoost: getProfile().supporter ? 10 : 0 });
}
export function claimSupporter() {
  const p = getProfile();
  if (p.supporter || p.claimed >= 100000) return;
  saveProfile({ ...p, supporter: true, claimed: p.claimed + 1 });
  for (const id of SLOTS) { const s = getSave(id); if (s) writeSave(id, { ...s, xpBoost: 10 }); }
}
