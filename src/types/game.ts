export interface Settings { levelMode: 'manual' | 'automatic'; combatLog: boolean; master: number; music: number; sfx: number; muted: boolean; dpad: boolean }
export type Stat = 'str' | 'agi' | 'int' | 'mana' | 'health' | 'aura' | 'con' | 'wis' | 'lck';
export interface Track { level: number; xp: number }
export type Primary = 'str' | 'agi' | 'con' | 'int' | 'wis' | 'lck';
export type LifeSkill = 'Cook' | 'Woodcutter' | 'Angler' | 'Tailor' | 'Miner' | 'Alchemist' | 'Carpenter' | 'Blacksmith';
export type SubClassId = 'Paladin' | 'Barbarian' | 'Monk' | 'Cleric' | 'Druid' | 'Enchanter' | 'Necromancer' | 'Sorcerer' | 'Bard' | 'Archer' | 'Assassin' | 'Ranger' | HiddenClass;
export type Stats = Record<Stat, number>;
export type Affinity = 'Martial Vigor & Kinetic Force' | 'Arcane & Elemental Resonance' | 'Shadow Step & Lethal Precision' | 'Ballistic Qi / Ignition Mana' | 'Dual Flowing + Hardened Mana Resonance';
export type MainClass = 'Warrior' | 'Mage' | 'Rogue';
export type HiddenClass = 'Gunslinger' | 'Spellsword';
export type Element = 'Fire' | 'Metal' | 'Rock' | 'Wood' | 'Water' | 'Ice' | 'Wind' | 'Lightning';
export interface QuickSlotItem { name: 'Health Potion' | 'Mana Pill' | 'Qi Stone' | 'Drana Stabilizer' | 'Spiced Fish' | 'Trail Ration' | 'Hearty Stew'; qty: number }
export interface ActiveSkill { name: string; kind: 'hit' | 'area' | 'heal' | 'ward'; cooldownMs: number; remainingCooldownMs: number; mpCost: number; auraCost: number; dranaType: Affinity }
export type QuestCategory = 'Story' | 'Companion' | 'Guild' | 'Side' | 'Town Hall';
export interface QuestDefinition {
  id: string; title: string; category: QuestCategory; giverZoneId: string; targetZoneId: string;
  objectiveType: 'kill' | 'interact' | 'reach_zone' | 'collect'; targetName: string; requiredCount: number;
  xpReward: number; goldReward: number; unlocksZoneId?: string; summary: string; requires?: string; thenReachZoneId?: string;
}
export interface TownHallContract extends QuestDefinition { expiresAtInGameMinutes: number }
export type ActiveQuest = QuestDefinition & { progress: number; expiresAtInGameMinutes?: number };
export type GuildId = 'warriors' | 'wizards' | 'clerics' | 'seventh_house';
export type CompanionId = 'grissenda' | 'hirge' | 'adaon';
export type GearSlot = 'head' | 'neck' | 'chest' | 'left_wrist' | 'right_wrist' | 'left_middle_finger' | 'left_ring_finger' | 'right_middle_finger' | 'right_ring_finger' | 'belt' | 'legs' | 'feet';
export interface LiveState {
  soulbound: string[]; worldRelicClaims: Record<string, number>;
  equippedGear: Partial<Record<GearSlot, string>>; gearPools: { health: number; mana: number; aura: number };
  weaponUpgrades: Record<string, number>;
  unlockedAura: 'none' | 'basic' | 'proper';
  bonusStats: Record<Primary, number>; lifeSkills: Record<LifeSkill, Track>;
  mainClass: MainClass; subClass: SubClassId | null; weaponMastery: Record<string, Track>; skillMastery: Record<string, Track>; unlockedHiddenClasses: HiddenClass[];
  bestiary: Record<string, { kills: number; discovered: boolean }>; defeatedBosses: string[];
  materials: Record<string, number>; weaponUpgradeLevel: number;
  reputation: Record<string, number>; joinedGuild: GuildId | null; activeCompanionId: CompanionId | null;
  companionState: { hp: number; maxHp: number; level: number; weapon: string } | null;
  gold: number; activeQuests: ActiveQuest[]; completedQuests: string[]; failedQuests: string[];
  townHallBoard: Record<string, TownHallContract[]>; tutorialBonusStats: { str: number; agi: number; int: number };
  currentHp: number; currentMp: number; currentAura: number; recoveryCharges: number; maxRecoveryCharges: number;
  quickSlots: (QuickSlotItem | null)[]; skillSlots: (ActiveSkill | null)[]; inventory: string[];
  position: { x: number; y: number }; chestOpened: boolean;
  currentZoneId: string; discoveredZones: string[]; tutorialGraduated: boolean; zoneTimers: Record<string, number>;
  zoneState: Record<string, { dead: number[]; chest: boolean }>; inGameMinutes: number;
}
export type NewSave = Omit<SaveData, keyof LiveState> & Partial<LiveState>;
export interface SaveData extends LiveState {
  name: string; race: string; level: number; continent: string; timestamp: number;
  xp: number; stats: Stats; dranaAffinity: Affinity | null; elementalBranch: Element | null;
  weapon: string | null; talents: string[]; flowingMana: number; hardenedMana: number; skillPoints: number;
}
export const SLOTS = ['slot1', 'slot2', 'slot3', 'quick'] as const;
export type SlotId = (typeof SLOTS)[number];
export interface Profile { displayName: string }
export interface PlayerState { race: string; level: number; weapon: string; zoneId: string; x: number; y: number; hp: number; maxHp: number; air: boolean; attacking: boolean }
export interface CoopPlayer extends PlayerState { id: string; name: string }
export interface Room { code: string; hostId: string; launched: boolean; players: CoopPlayer[] }
export interface CoopHit { zoneId: string; foe: string; hp: number; damage: number; posture: number; stagger: number; by?: string; lvl?: number }
