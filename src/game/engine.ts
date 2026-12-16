import { A_DROPS, CLASSES, CRIT, FOUND, KIND_SLOTS, POSTURE, RELICS, SWING, artOf, gearDef, rankOf, classBonus, computeStats, disciplineOf, hasAffinity, isBow, weaponPower, weaponStat, xpForLevel } from '../data/creationData';
import { CATALOG, HUBS } from '../data/quests';
import type { ActiveQuest, QuestDefinition } from '../types/game';
import { CONSUMABLES, COMPANIONS, FACTIONS, GUILDS, GUILD_QUESTS, QUEST_REP, RIVALS, SOLDIERS, UNDEAD, ZONE_FACTION, getRepTier } from '../data/factions';
import type { CompanionId, GuildId } from '../types/game';
import { traitFx } from '../data/traits';
import { BESTIARY, MOB_SKILLS, bossIn, rollSkill } from '../data/bestiary';
import { syncBonus, train, type Craft } from '../systems/masterySystem';
import type { GearSlot, LifeSkill, QuickSlotItem, Stat, Track, CoopHit, CoopPlayer } from '../types/game';
import { WATER, cam, render } from './render';
import { BIOMES, ZONES, respawnIn } from '../data/worldMap';
import type { SaveData } from '../types/game';
type Kind = 'goblin' | 'dummy' | 'npc' | 'chest' | 'fire' | 'exit' | 'dungeon' | 'board' | 'timber' | 'vein' | 'water' | 'herb' | 'loom' | 'bench' | 'anvil';
export interface Thing { kind: Kind; x: number; y: number; hp: number; posture: number; stagger: number; wind: number; cd: number; to?: string; name?: string; boss?: string; max?: number; hurt?: number; rock?: number; regen?: number; windMax?: number; hot?: boolean; mobSkill?: string; skill?: string; next?: string; fake?: boolean; amber?: boolean; mult?: number; reach?: number; back?: number; haste?: number; sd?: number }
const make = (kind: Kind, x: number, y: number): Thing => ({ kind, x, y, hp: kind === 'goblin' ? 70 : 60, posture: 0, stagger: 0, wind: 0, cd: 0 });
const SPOTS = [[632, 320], [320, 8], [8, 200], [336, 632], [632, 80], [120, 8]];
const COLORS: Record<Kind, string> = { goblin: '#6fa04a', dummy: '#b08850', npc: '#d9d2c3', chest: '#d9a441', fire: '#f06a2a', exit: '#7fe0ff', dungeon: '#3a1d52', board: '#8a6a3a', timber: '#5a8a3a', vein: '#8a8f9a', water: '#3a8ac0', herb: '#7ac07a', loom: '#c0a0d0', bench: '#a07040', anvil: '#555a66' };
const NODES: [Kind, number, number][] = [['timber', 120, 100], ['vein', 570, 510], ['water', 176, 600], ['herb', 280, 140], ['loom', 360, 450], ['bench', 260, 460], ['anvil', 160, 470]];

export class Game {
  foes: Thing[] = [];
  props: Thing[] = [];
  askGraduate: () => void = () => {};
  openQuests: (source: 'board' | 'npc') => void = () => {};
  openStation: (skill: LifeSkill) => void = () => {};
  openMini: (kind: 'fishing' | 'mining' | 'cooking' | 'forge', node?: Thing) => void = () => {};
  reward(skill: LifeSkill, items: Record<string, number>, xp: number) {
    for (const [m, n] of Object.entries(items)) { this.s.materials[m] = (this.s.materials[m] ?? 0) + n; this.log(`Gathered ${m}${n > 1 ? ` x${n}` : ''}`); }
    this.practise(this.s.lifeSkills, skill, xp);
  }
  equipGear(name: string, slot: GearSlot) {
    const s = this.s, d = gearDef(name);
    if (!d || !KIND_SLOTS[d.kind].includes(slot)) return;
    const owned = s.inventory.filter((n) => n === name).length;
    const used = Object.values(s.equippedGear).filter((n) => n === name).length - (s.equippedGear[slot] === name ? 1 : 0);
    if (owned <= used) return this.log(`You need a second ${name} for that slot`);
    s.equippedGear[slot] = name; syncBonus(s); this.log(`Equipped ${name}`);
  }
  unequipGear(slot: GearSlot) { delete this.s.equippedGear[slot]; syncBonus(this.s); }
  private workAt = 0;
  private addMaterial(m: string) { this.s.materials[m] = (this.s.materials[m] ?? 0) + 1; this.log(`Gathered ${m}`); }
  gather(skill: LifeSkill, item: string) {
    if (performance.now() < this.workAt) return;
    this.workAt = performance.now() + 1000;
    this.addMaterial(item);
    if (item === 'Wild Herbs' && Math.random() < 0.5) this.addMaterial('Flax Cloth');
    this.practise(this.s.lifeSkills, skill, 10);
  }
  craft(skill: LifeSkill, r: Craft) {
    const s = this.s;
    if (Object.entries(r.needs).some(([m, n]) => (s.materials[m] ?? 0) < n)) return;
    if (r.name === 'Reinforce +1') {
      const w = s.weapon, up = w ? s.weaponUpgrades[w] ?? 0 : 0;
      if (!w || up >= 5) return this.log(w ? `${w} is already at +5` : 'Equip a weapon to reinforce it');
      s.weaponUpgrades[w] = up + 1;
      this.log(`Reinforced ${w} to +${up + 1}`);
    } else if (r.name in CONSUMABLES) {
      const name = r.name as QuickSlotItem['name'], q = s.quickSlots;
      let i = q.findIndex((x) => x?.name === name);
      if (i < 0) i = q.findIndex((x) => !x || !x.qty);
      if (i < 0) return this.log('No free quick slot');
      q[i] = { name, qty: (q[i]?.name === name ? q[i]!.qty : 0) + 1 };
    } else if (s.inventory.includes(r.name) && !['wrist', 'finger'].includes(gearDef(r.name)?.kind ?? '')) return this.log('You already own that');
    else s.inventory.push(r.name);
    for (const [m, n] of Object.entries(r.needs)) s.materials[m] -= n;
    this.log(`Made ${r.name}`);
    this.practise(s.lifeSkills, skill, 10);
    syncBonus(s);
  }
  equip(w: string | null) { this.s.weapon = w; this.log(w ? `Equipped ${w}` : 'Fighting unarmed'); }
  private findWeapon() {
    const w = FOUND[Math.floor(Math.random() * FOUND.length)];
    if (this.s.inventory.includes(w)) return;
    this.s.inventory.push(w); this.log(`Found weapon: ${w}`);
  }
  pal = { x: 0, y: 0, cd: 0, healCd: 0 };
  private ward = 0;
  private stable = 0;
  peers: CoopPlayer[] = [];
  buildings: { x: number; y: number; w: number; d: number; roof: string }[] = [];
  auraActive = 0; auraCd = 0;
  solid(x: number, y: number) { return this.buildings.some((b) => Math.abs(x - b.x) < b.w / 2 + 3 && Math.abs(y - b.y) < b.d / 2 + 3); }
  private refreshAura() {
    const s = this.s, best = Math.max(0, ...['Swordsmanship', 'Heavy Arms', 'Polearms', 'Daggers', 'Archery', 'Unarmed'].map((d) => s.weaponMastery[d]?.level ?? 0));
    const next = best >= 75 ? 'proper' : best >= 50 ? 'basic' : 'none';
    if (next !== 'none' && next !== s.unlockedAura) this.log(`${next === 'basic' ? 'Basic' : 'Proper'} Aura unlocked`);
    s.unlockedAura = next;
  }
  /** V: manifest the physical-weapon Aura. */
  manifestAura() {
    const s = this.s;
    if (s.unlockedAura === 'none') return this.log('Aura locked: reach level 50 in a physical weapon discipline');
    if (this.auraActive > 0) return;
    if (this.auraCd > 0) return this.log('Aura is recovering');
    this.auraActive = s.unlockedAura === 'basic' ? 20 : s.stats.int * s.stats.con * (0.25 * s.stats.lck);
    this.log(`${s.unlockedAura === 'basic' ? 'Basic' : 'Proper'} Aura manifested for ${Math.round(this.auraActive)}s`);
  }
  onHit: (h: CoopHit) => void = () => {};
  /** Apply a teammate's hit. Health only ever moves down, so late joiners catch up. */
  remoteHit(h: CoopHit) {
    if (h.zoneId !== this.s.currentZoneId) return;
    const find = () => this.foes.find((t, i) => (t.boss ?? (t.name ? '' : String(i))) === h.foe);
    let f = find();
    if (!f && bossIn(h.zoneId)?.id === h.foe) { this.spawnBoss(); f = find(); }
    if (!f || f.hp <= 0 || f.kind !== 'goblin') return;
    f.posture = Math.max(f.posture, h.posture); f.stagger = Math.max(f.stagger, h.stagger);
    this.hit(f, Math.max(h.damage, f.hp - h.hp), true, h.by ?? 'Teammate', h.lvl ?? 1);
  }
  private foeId(t: Thing) { return t.boss ?? t.name ?? this.zone.enemy; }
  private record(t: Thing) { return (this.s.bestiary[this.foeId(t)] ??= { kills: 0, discovered: true }); }
  private spawnBoss() {
    const e = bossIn(this.zone.id);
    if (!e || this.s.defeatedBosses.includes(e.id) || this.foes.some((f) => f.boss)) return false;
    const boss = { ...make('goblin', 480, 300), name: e.name, boss: e.id, hp: e.hp, max: e.hp };
    this.foes.push(boss); this.record(boss); this.foes[this.foes.length - 1].mobSkill = rollSkill(e.id);
    this.log(`${e.name} appears!`);
    return true;
  }
  private loot(t: Thing) {
    const s = this.s, add = (m: string) => { s.materials[m] = (s.materials[m] ?? 0) + 1; this.log(`Found ${m}`); };
    this.record(t).kills++;
    if (t.boss || Math.random() < 0.08) this.findWeapon();
    if (t.boss || t.name) this.relicRoll(t.boss ? 1 : 0.5);
    if (t.boss) {
      this.bossFight = null; s.defeatedBosses.push(t.boss); s.gold += 100 * this.zone.tier;
      add('Void Core'); add('Dragon Scale');
      this.log(`Great enemy felled: +${100 * this.zone.tier} gold`);
    } else if (Math.random() < 0.6 + s.stats.lck * 0.01) add(BESTIARY[this.foeId(t)].dropMaterial);
  }
  private weak(t: Thing, spell: boolean) {
    if (t.kind !== 'goblin') return false;
    const w = BESTIARY[this.foeId(t)]?.weakness, s = this.s;
    if (w === 'Parry') return t.stagger > 0;
    if (w === 'Aura') return !spell && this.auraActive > 0;
    if (w === 'Spirit') return s.joinedGuild === 'clerics' || (spell && s.mainClass === 'Mage');
    return spell && s.elementalBranch === w;
  }
  rep() { return this.s.reputation[ZONE_FACTION[this.s.currentZoneId]] ?? 0; }
  private shift(f: string | undefined, delta: number) {
    if (!f) return;
    const add = (id: string, d: number) => {
      this.s.reputation[id] = Math.max(-100, Math.min(100, (this.s.reputation[id] ?? 0) + d));
      this.log(`${FACTIONS[id]} reputation ${d > 0 ? '+' : ''}${d}`);
    };
    add(f, delta);
    if (delta > 0 && RIVALS[f]) add(RIVALS[f], -5);
  }
  joinGuild(id: GuildId) {
    const s = this.s;
    if (s.joinedGuild) return;
    s.joinedGuild = id;
    const order = [...new Set([...[0, 1, 2, 3].filter((i) => !s.skillSlots[i]), 3, 2, 1])];
    GUILDS[id].skills.forEach(([name, kind, sec, mpCost, auraCost], n) => {
      s.skillSlots[order[n]] = { name, kind, cooldownMs: sec * 1000, remainingCooldownMs: 0, mpCost, auraCost, dranaType: s.dranaAffinity ?? 'Martial Vigor & Kinetic Force' };
    });
    this.shift(id, 25);
  }
  recruit(id: CompanionId | null) {
    const s = this.s, c = id ? COMPANIONS[id] : null;
    s.activeCompanionId = id;
    s.companionState = c ? { hp: c.maxHp, maxHp: c.maxHp, level: s.level, weapon: c.weapon } : null;
    this.pal.x = s.position.x - 8; this.pal.y = s.position.y;
    this.log(c ? `${c.name} joins you` : 'Companion dismissed');
  }
  private healing() { return (this.s.joinedGuild === 'clerics' ? 1.25 : 1) * (1 + (this.s.stats.wis - 10) * 0.02); }
  private perk(dmg: number, spell: boolean, t: Thing) {
    if (this.weak(t, spell)) dmg *= 1.35;
    const g = this.s.joinedGuild;
    if ((g === 'warriors' && !spell) || (g === 'seventh_house' && Math.random() < 0.2)) return dmg * (g === 'warriors' ? 1.15 : 1.5);
    if ((g === 'wizards' && spell) || (g === 'clerics' && UNDEAD.includes(this.zone.enemy))) return dmg * (g === 'wizards' ? 1.2 : 1.25);
    return dmg;
  }
  private struck(f: Thing, cut = 0) {
    this.combatT = 5;
    const s = this.s, c = s.companionState, tank = s.activeCompanionId === 'grissenda';
    if (Math.random() < (s.stats.agi * 0.4 + s.stats.lck * 0.2) / 100) return this.log('You slip aside');
    let dmg = 11 + this.zone.tier * 3 + (f.name ? 6 : 0);
    if (f.boss) dmg = BESTIARY[f.boss].damage * (f.hp < f.max! / 2 ? 1.3 : 1);
    if (this.ward > 0) dmg /= 2;
    dmg *= (1 - cut) * (f.mult ?? 1);
    if (c && c.hp > 0) {
      if (tank) dmg -= 3;
      if (Math.random() < (tank ? 0.6 : 0.2)) { c.hp = Math.max(0, c.hp - dmg); return this.log('Your companion takes the hit'); }
    }
    s.currentHp -= dmg;
    this.log(`${f.name ?? this.zone.enemy} hits you`);
  }
  private companion(dt: number) {
    const s = this.s, c = s.companionState, id = s.activeCompanionId, pal = this.pal, p = s.position;
    pal.cd -= dt; pal.healCd -= dt;
    if (!c || !id || c.hp <= 0) return;
    c.level = s.level;
    if (Math.hypot(p.x - pal.x, p.y - pal.y) > 60) { pal.x = p.x - 8; pal.y = p.y; }
    const foe = this.near(this.foes.filter((f) => f.kind === 'goblin'), 40);
    const goal = foe ?? p, d = Math.hypot(goal.x - pal.x, goal.y - pal.y);
    if (d > 12) {
      const step = (id === 'adaon' ? 60 : 42) * dt;
      const nx = pal.x + ((goal.x - pal.x) / d) * step, ny = pal.y + ((goal.y - pal.y) / d) * step; if (!this.solid(nx, pal.y)) pal.x = nx; if (!this.solid(pal.x, ny)) pal.y = ny;
    } else if (foe && pal.cd <= 0) {
      pal.cd = id === 'adaon' ? 0.8 : 1.2;
      const bonus = (id === 'adaon' && Math.random() < 0.35) || (id === 'hirge' && UNDEAD.includes(this.zone.enemy));
      this.hit(foe, (6 + s.level * 2) * (bonus ? 2 : 1));
    }
    if (id === 'hirge' && s.currentHp < s.stats.health * 0.45 && pal.healCd <= 0) {
      pal.healCd = 8; s.currentHp = Math.min(s.stats.health, s.currentHp + 30 * this.healing());
      this.log('Thessaly heals you');
    }
  }
  input = { x: 0, y: 0, attack: false, sprint: false };
  dashCd = 0; guardAt = -99; clock = 0; combatT = 0; slashT = 0; slashMax = 0.32; z = 0; vz = 0;
  sprinting = false; runAtkT = 0;
  bossFight: { f: Thing; dmg: Record<string, number>; lvl: Record<string, number>; last: number; base: number } | null = null; slideT = 0; vaultT = 0; plunging = false; slashStep = 0; lastSwing = -9; pending: (() => void) | null = null; manualDraw = false; sheathed = false; critCd = 0; artCd = 0;
  rings: { x: number; y: number; r: number; col: string; at: number }[] = []; dashAt = 0; fx: { x: number; y: number; text: string; at: number }[] = []; private stealth = 0;
  private atk = 0; parryT = 0; private parryCd = 0; dodgeT = 0; face = { x: 1, y: 0 };
  constructor(public s: SaveData, public autoLevel: boolean, private log: (m: string) => void) { this.loadZone(s.currentZoneId); this.refreshAura(); }
  get zone() { return ZONES[this.s.currentZoneId] ?? ZONES.forest_road; }
  private get state() { return (this.s.zoneState[this.s.currentZoneId] ??= { dead: [], chest: false }); }
  loadZone(id: string) {
    const s = this.s, z = ZONES[id] ?? ZONES.forest_road;
    s.currentZoneId = z.id; s.continent = z.continent; this.bossFight = null;
    this.buildings = HUBS.includes(z.id) ? [{ x: 90, y: 230, w: 48, d: 36, roof: '#8a3b32' }, { x: 300, y: 230, w: 48, d: 36, roof: '#3f5c8a' }, { x: 70, y: 490, w: 48, d: 36, roof: '#6b5a2e' }, { x: 350, y: 360, w: 48, d: 36, roof: '#8a3b32' }] : [];
    if (!s.discoveredZones.includes(z.id)) s.discoveredZones.push(z.id);
    this.progress('reach_zone');
    if (respawnIn(s, z.id) === 0) {
      delete s.zoneState[z.id]; delete s.zoneTimers[z.id];
      this.log(`12 in-game hours have passed — enemies in ${z.name} have respawned.`);
    }
    this.foes = [make('goblin', 480, 160), make('goblin', 530, 470), make('goblin', 500, 390), ...(['forest_road', 'lannegar', 'limgrave', 'ashina'].includes(z.id) ? [make('dummy', 160, 380)] : [])];
    if (z.tier && this.rep() <= -50) {
      this.foes.push(...['Bounty Hunter', ...(HUBS.includes(z.id) ? ['Town Guard'] : [])].map((name, i) => ({ ...make('goblin', 400 + i * 40, 260), name, hp: 150 })));
    }
    this.foes.forEach((f, i) => { if (f.kind === 'goblin') f.hp += z.tier * 20; f.max = f.hp; if (f.kind !== 'dummy' && this.state.dead.includes(i)) f.hp = 0; });
    this.foes.forEach((f) => { if (f.kind === 'goblin') { this.record(f); f.mobSkill = rollSkill(f.name ?? z.enemy); } });
    if (z.id !== 'sunken') this.spawnBoss(); // the Undermother waits behind the dungeon entrance
    this.props = [...NODES.filter(([k]) => ['loom', 'bench', 'anvil'].includes(k) ? HUBS.includes(z.id) : k !== 'water' || WATER.includes(z.id)).map(([k, x, y]) => ({ ...make(k, x, y), rock: 100 })), ...(HUBS.includes(z.id) ? [make('board', 220, 260)] : []), make('npc', 80, 270), make('chest', 540, 80), make('fire', 130, 320), ...(z.tier >= 7 ? [make('dungeon', 260, 60)] : []),
      ...z.exits.map((to, i) => ({ ...make('exit', SPOTS[i][0], SPOTS[i][1]), to }))];
  }
  travel(to: string) {
    const s = this.s, p = s.position, from = s.currentZoneId;
    if (from === 'forest_road' && !s.tutorialGraduated) {
      p.x += (320 - p.x) * 0.1; p.y += (320 - p.y) * 0.1;
      if (s.level < 3) return this.log('You must reach at least Level 3 before leaving A Forest Road.');
      return this.askGraduate();
    }
    const lock = Object.values(CATALOG).find((q) => q.unlocksZoneId === to && !s.completedQuests.includes(q.id));
    if (lock && !s.discoveredZones.includes(to)) {
      p.x += (320 - p.x) * 0.1; p.y += (320 - p.y) * 0.1;
      return this.log(`Sealed. Complete "${lock.title}" first.`);
    }
    if (this.state.dead.length || this.state.chest) s.zoneTimers[from] ??= Date.now();
    this.loadZone(to);
    const gate = this.props.find((t) => t.to === from) ?? { x: 100, y: 320 };
    p.x = gate.x + (320 - gate.x) * 0.12; p.y = gate.y + (320 - gate.y) * 0.12;
    this.log(`Entered ${this.zone.name}`);
  }
  graduate(skill: number) {
    const s = this.s, earned = 3 * (Math.min(s.level, 5) - 1);
    s.stats = computeStats(s.mainClass);
    s.bonusStats = classBonus(s.mainClass);
    s.skillPoints = 7 + Math.round(earned * 0.25);
    syncBonus(s);
    s.level = 1; s.xp = 0; s.skillSlots = [s.skillSlots[skill], null, null, null]; s.tutorialGraduated = true;
    this.restore();
    this.log('Tutorial graduated');
  }
  private dist(t: Thing) { return Math.hypot(t.x - this.s.position.x, t.y - this.s.position.y); }
  private near(list: Thing[], range: number) { return list.filter((t) => t.hp > 0 && this.dist(t) <= range).sort((a, b) => this.dist(a) - this.dist(b))[0]; }
  private hit(t: Thing, dmg: number, remote = false, by = 'You', lvl = this.s.level) {
    if (t.kind === 'dummy') return this.pop(t, Math.round(dmg));
    const dealt = Math.round(!remote && t.stagger > 0 ? dmg * 2 : dmg);
    if (t.boss && t.hp > t.max! / 2 && t.hp - dealt <= t.max! / 2) this.log(`${t.name} enters phase two!`);
    if (t.boss) this.fight(t, by, lvl, Math.min(dealt, t.hp));
    t.hp -= dealt;
    this.pop(t, dealt);
    if (!remote && t.kind === 'goblin' && (!t.name || t.boss)) this.onHit({ zoneId: this.s.currentZoneId, foe: t.boss ?? String(this.foes.indexOf(t)), hp: t.hp, damage: dealt, posture: t.posture, stagger: t.stagger });
    if (t.hp > 0) return;
    const xp = Math.round((t.kind === 'goblin' ? (t.boss ? 10000 * this.zone.tier : 2500 * (1 + this.zone.tier / 2)) : 500));
    this.s.xp += xp;
    this.log(`Defeated ${t.kind === 'goblin' ? t.name ?? this.zone.enemy : 'dummy'}: +${xp} XP`);
    if (t.kind === 'goblin') this.loot(t);
    if (!t.boss) this.state.dead.push(this.foes.indexOf(t));
    if (t.kind === 'goblin' && !t.name) {
      this.progress('kill', this.zone.enemy);
      if (SOLDIERS[this.zone.enemy]) this.shift(SOLDIERS[this.zone.enemy], -10);
    }
    if (this.foes.every((f) => f.hp <= 0)) this.s.zoneTimers[this.s.currentZoneId] = Date.now();
    if (this.autoLevel) this.levelUp();
  }
  private progress(type: QuestDefinition['objectiveType'], name?: string) {
    for (const q of this.s.activeQuests) {
      if (q.objectiveType !== type || q.targetZoneId !== this.s.currentZoneId || q.progress >= q.requiredCount || (type === 'kill' && q.targetName !== name)) continue;
      q.progress++;
      this.log(`Quest Updated: ${q.title} (${q.progress}/${q.requiredCount})`);
    }
  }
  ready(q: ActiveQuest) { return q.progress >= q.requiredCount && (!q.thenReachZoneId || this.s.discoveredZones.includes(q.thenReachZoneId)); }
  accept(q: QuestDefinition) {
    this.s.activeQuests.push({ ...q, progress: 0 });
    this.log(`Quest accepted: ${q.title}`);
    this.progress('reach_zone');
  }
  turnIn(id: string) {
    const s = this.s, q = s.activeQuests.find((a) => a.id === id);
    if (!q || !this.ready(q)) return;
    const xp = Math.round(q.xpReward);
    s.activeQuests = s.activeQuests.filter((a) => a !== q);
    s.completedQuests.push(q.id); s.xp += xp;
    const gold = Math.round(q.goldReward * (s.joinedGuild === 'seventh_house' ? 1.2 : 1));
    s.gold += gold;
    this.shift(GUILD_QUESTS[q.id] ?? ZONE_FACTION[q.giverZoneId], QUEST_REP[q.category]);
    this.log(`Quest complete: ${q.title}, +${xp} XP, +${gold} gold`);
    if (this.autoLevel) this.levelUp();
  }
  private practise(book: Record<string, Track>, key: string, xp: number) {
    const level = train(book, key, xp);
    if (level) { this.log(`${key} mastery ${level}`); syncBonus(this.s); this.refreshAura(); }
  }
  spend(k: Stat) {
    const s = this.s;
    if (s.skillPoints < 1) return;
    s.skillPoints--; s.stats[k]++;
    if (k === 'con') { s.stats.health += 8; s.stats.aura += 4; }
    if (k === 'int') s.stats.mana += 6;
  }
  private pop(t: Thing, amount: number) {
    t.hurt = performance.now();
    this.fx.push({ x: t.x, y: t.y, text: String(amount), at: t.hurt });
  }
  levelUp() {
    const s = this.s;
    while (s.xp >= xpForLevel(s.level) && (s.tutorialGraduated || s.level < 5)) {
      s.xp -= xpForLevel(s.level); s.level++; s.skillPoints += 3;
      s.stats.health += 10; s.stats.mana += 10; s.stats.aura += 5;
      this.log(`Level ${s.level} reached`);
    }
  }
  parry() { if (this.parryCd <= 0) { this.parryT = 0.25; this.parryCd = 0.45; this.guardAt = this.clock; this.combatT = 5; } }
  get weaponDrawn() { return this.manualDraw || (this.combatT > 0 && !this.sheathed); }
  get inCombat() { return this.combatT > 0; }
  toggleWeapon() {
    if (this.weaponDrawn) { this.manualDraw = false; this.sheathed = true; this.log('Weapon sheathed'); }
    else { this.manualDraw = true; this.sheathed = false; this.log('Weapon drawn'); }
  }
  jump() {
    if (this.slideT > 0) { this.vz = 75; this.vaultT = 0.6; this.slideT = 0; return; } // slide-jump cancel
    if (this.z <= 0) this.vz = 58;
  }
  /** Right-click early in a swing cancels it. */
  feint() {
    if (this.slashT <= this.slashMax * 0.65) return;
    this.pending = null; this.slashT = 0; this.atk = 0.15; this.log('Feint!');
    this.ring(this.s.position.x, this.s.position.y, 10, '#9ca3af');
  }
  ring(x: number, y: number, r: number, col: string) { this.rings.push({ x, y, r, col, at: performance.now() }); }
  private baseDmg(w: string) {
    const s = this.s, d = disciplineOf(w), lvl = (s.weaponMastery[d]?.level ?? 0) + (s.skillMastery['Basic Strike']?.level ?? 0);
    return (w ? s.stats[weaponStat(w)] * weaponPower(w) * (1 + 0.15 * (s.weaponUpgrades[w] ?? 0)) : s.stats.str + s.stats.agi * 0.5) * (1 + 0.02 * lvl) * (hasAffinity(s.mainClass, w) ? 1.25 : 1) * traitFx(s.stats).damage;
  }
  private strike(f: Thing, mult: number, posture = 0, stagger = 0) {
    f.posture += posture;
    if (stagger) f.stagger = Math.max(f.stagger, stagger);
    if (f.posture >= (f.boss ? 200 : 100)) { f.posture = 0; f.stagger = 2.5; }
    const w = this.s.weapon ?? '';
    this.hit(f, this.perk(this.baseDmg(w) * mult, disciplineOf(w) === 'Spellcraft', f));
  }
  /** Boss fights track each attacker's damage. Scaled HP = base + attackers x (sum of their levels) / divisor (25 for sub-bosses, 10 for continent bosses). */
  private fight(t: Thing, by: string, lvl: number, amount: number) {
    let b = this.bossFight;
    if (!b || b.f !== t) b = this.bossFight = { f: t, dmg: {}, lvl: {}, last: this.clock, base: BESTIARY[t.boss!]?.hp ?? t.max ?? t.hp };
    b.dmg[by] = (b.dmg[by] ?? 0) + amount; b.lvl[by] = lvl; b.last = this.clock;
    const names = Object.keys(b.lvl), sum = names.reduce((n, k) => n + b.lvl[k], 0);
    const max = b.base + (names.length * sum) / (['azula', 'forbidden', 'fountain', 'arun'].includes(this.zone.id) ? 10 : 25);
    if (t.max !== max) { t.hp += max - (t.max ?? max); t.max = max; }
  }
  private resetBoss() {
    const b = this.bossFight;
    this.bossFight = null;
    if (!b || b.f.hp <= 0) return;
    b.f.max = b.base; b.f.hp = b.base; b.f.posture = 0; b.f.stagger = 0;
    this.log(`${b.f.name} recovers to full health`);
  }
  private foesNear(r: number) { return this.foes.filter((f) => f.hp > 0 && this.dist(f) < r); }
  private slam() {
    this.plunging = false; this.slashT = 0;
    const p = this.s.position;
    this.ring(p.x, p.y, 22, '#fbbf24');
    this.foesNear(22).forEach((f) => this.strike(f, 1.5, 35));
    this.log('Plunge slam!');
  }
  /** R: the weapon's own critical attack. */
  crit() {
    const s = this.s, p = s.position, w = s.weapon ?? '', d = disciplineOf(w), mp = d === 'Spellcraft';
    if (this.critCd > 0) return;
    if ((mp ? s.currentMp : s.currentAura) < 12) return this.log('Not enough power for a critical attack');
    if (mp) s.currentMp -= 12; else s.currentAura -= 12;
    this.critCd = 5; this.combatT = 5; this.manualDraw = false; this.sheathed = false; this.slashT = this.slashMax = 0.32; this.slashStep = 2;
    const one = this.near(this.foes, d === 'Archery' || mp ? 60 : 24), name = CRIT[d];
    if (name === 'Pommel Bash' && one) this.strike(one, 2, 100, 1.5); // guard break
    else if (name === 'Whirlwind Cleave') this.foesNear(28).forEach((f) => this.strike(f, 1.5, 40));
    else if (name === 'Impaling Lunge') {
      const nx = Math.max(4, Math.min(636, p.x + this.face.x * 20)), ny = Math.max(4, Math.min(636, p.y + this.face.y * 20));
      if (!this.solid(nx, ny)) { p.x = nx; p.y = ny; }
      const f = this.near(this.foes, 30);
      if (f) this.strike(f, 2.2, 30);
    } else if (name === 'Backstab Blink' && one) {
      const dx = one.x - p.x, dy = one.y - p.y, l = Math.hypot(dx, dy) || 1, nx = one.x + (dx / l) * 8, ny = one.y + (dy / l) * 8;
      if (!this.solid(nx, ny)) { p.x = nx; p.y = ny; }
      this.strike(one, 2.5, 20);
    } else if (name === 'Volley Shot') this.foesNear(60).sort((a, b) => this.dist(a) - this.dist(b)).slice(0, 3).forEach((f) => this.strike(f, 1.2));
    else if (name === 'Arcane Nova') this.foesNear(36).forEach((f) => this.strike(f, 1.8, 30));
    else if (name === 'Uppercut Palm' && one) this.strike(one, 2, 60, 2);
    this.ring(p.x, p.y, name === 'Whirlwind Cleave' ? 28 : name === 'Arcane Nova' ? 36 : 18, '#fff2b0');
    this.log(name);
  }
  /** Y: the signature Weapon Art of an A, S or SS weapon. */
  art() {
    const s = this.s, w = s.weapon ?? '', a = artOf(w), p = s.position, mp = disciplineOf(w) === 'Spellcraft';
    if (!a) return this.log(w ? 'This weapon has no Weapon Art' : 'Equip a weapon first');
    if (this.artCd > 0) return;
    if ((mp ? s.currentMp : s.currentAura) < 20) return this.log('Not enough power for the Weapon Art');
    if (mp) s.currentMp -= 20; else s.currentAura -= 20;
    this.artCd = 12; this.combatT = 5; this.manualDraw = false; this.sheathed = false; this.slashT = this.slashMax = 0.32; this.slashStep = 2;
    const [name, kind, mult] = a;
    const hit = kind === 'area' ? this.foesNear(40) : this.foesNear(48).filter((f) => (f.x - p.x) * this.face.x + (f.y - p.y) * this.face.y > 0);
    hit.forEach((f) => this.strike(f, mult, 40));
    this.ring(p.x, p.y, kind === 'area' ? 40 : 30, '#ff8a3a');
    this.log(`${name}!`);
  }
  private relicRoll(scale: number) {
    const s = this.s;
    for (const [w, chance] of RELICS) {
      if (s.inventory.includes(w) || (rankOf(w) === 'SS' && (s.worldRelicClaims[w] ?? 0) >= 10)) continue;
      if (Math.random() < chance * scale) { s.inventory.push(w); s.soulbound.push(w); s.worldRelicClaims[w] = (s.worldRelicClaims[w] ?? 0) + 1; this.log(`Soulbound relic found: ${w}!`); }
    }
    if (scale >= 1 && Math.random() < 0.2) {
      const w = A_DROPS[Math.floor(Math.random() * A_DROPS.length)];
      if (!s.inventory.includes(w)) { s.inventory.push(w); this.log(`Found weapon: ${w}`); }
    }
  }
  private range(f: Thing) {
    f.next ??= Math.random() < 0.6 ? f.mobSkill : '';
    const sk = f.next ? MOB_SKILLS[f.next] : undefined;
    return sk ? ({ leap: 36, ranged: 44, aoe: 26, blink: 40, buff: 60, grab: 20 } as Record<string, number>)[sk.type] ?? 16 : f.boss ? 20 : 14;
  }
  private windup(f: Thing) {
    const sk = f.next ? MOB_SKILLS[f.next] : undefined, base = f.boss ? (f.hp < f.max! / 2 ? 0.8 : 1.2) : 0.9;
    f.skill = f.next || undefined; f.next = undefined;
    f.fake = sk?.type === 'feint' || (!sk && Math.random() < 0.12);
    f.amber = sk?.type === 'aoe' || sk?.type === 'grab'; // amber: dodge only
    f.mult = sk?.mult ?? 1; f.reach = sk?.type === 'ranged' ? 48 : undefined;
    f.windMax = f.wind = base * (sk?.wind ?? 1); f.hot = true;
  }
  private steer(f: Thing, d: number, dt: number, dir = 1) {
    const p = this.s.position, sp = (f.haste ?? 0) > 0 ? 34 : 22;
    let dx = ((p.x - f.x) / d) * dir, dy = ((p.y - f.y) / d) * dir;
    if (dir > 0 && d < 36 && d > 18 && !f.boss) { // circle the player
      if (Math.random() < dt * 0.4) f.sd = -(f.sd ?? 1);
      const sd = f.sd ?? 1;
      [dx, dy] = [dx * 0.4 - dy * sd, dy * 0.4 + dx * sd];
    }
    const nx = f.x + dx * sp * dt, ny = f.y + dy * sp * dt;
    if (!this.solid(nx, f.y)) f.x = nx;
    if (!this.solid(f.x, ny)) f.y = ny;
  }
  private enemyStr(f: Thing) { const t = this.zone.tier; return f.boss || f.name ? 25 + t * 25 : 10 + t * 12; }
  dodge() {
    const s = this.s;
    if (this.dodgeT > 0 || this.slideT > 0 || s.currentAura < 8) return;
    if (this.sprinting && this.z <= 0) { s.currentAura -= 6; this.slideT = 0.5; this.dodgeT = 0.25; this.log('Slide!'); return; }
    s.currentAura -= 8 * Math.max(0.5, 1 - 0.04 * (s.skillMastery['Evasive Step']?.level ?? 0));
    this.dodgeT = 0.32; this.log('Phantom Step');
  }
  /** F: each class's movement art. */
  dashArt() {
    const s = this.s, p = s.position, cls = s.mainClass, pool = cls === 'Mage' ? 'currentMp' : 'currentAura';
    if (this.dashCd > 0) return;
    if (s[pool] < 15) return this.log(`Not enough power for ${CLASSES[cls].dash}`);
    s[pool] -= 15; this.dashCd = 6; this.dashAt = performance.now();
    const step = cls === 'Mage' ? 40 : 28, clamp = (v: number) => Math.max(4, Math.min(636, v));
    const nx = clamp(p.x + this.face.x * step), ny = clamp(p.y + this.face.y * step);
    if (!this.solid(nx, ny)) { p.x = nx; p.y = ny; }
    this.log(CLASSES[cls].dash);
    if (cls === 'Rogue') this.stealth = 1.5;
    if (cls !== 'Warrior') return;
    this.foes.filter((f) => f.hp > 0 && this.dist(f) < 24).forEach((f) => {
      if ((f.posture += 40) >= (f.boss ? 200 : 100)) { f.posture = 0; f.stagger = 2.5; }
      this.hit(f, this.perk(s.stats.str * 1.5, false, f));
    });
  }
  skill(i: number) {
    const k = this.s.skillSlots[i], s = this.s;
    if (!k || k.remainingCooldownMs > 0) return;
    if (s.currentMp < k.mpCost || s.currentAura < k.auraCost) return this.log(`Not enough power for ${k.name}`);
    const targets = k.kind === 'area' ? this.foes.filter((f) => f.hp > 0 && this.dist(f) < 35) : [this.near(this.foes, 70)].filter(Boolean);
    if (k.kind !== 'heal' && k.kind !== 'ward' && !targets.length) return this.log('No target in range');
    s.currentMp -= k.mpCost; s.currentAura -= k.auraCost; k.remainingCooldownMs = k.cooldownMs;
    this.practise(s.skillMastery, k.name, 10); this.combatT = 5;
    this.log(`Used ${k.name}`);
    if (k.kind === 'ward') this.ward = 6;
    else if (k.kind === 'heal') s.currentHp = Math.min(s.stats.health, s.currentHp + 35 * this.healing());
    else targets.forEach((t) => { if (k.name === 'Shield Bash') t.stagger = 2; this.hit(t, this.perk((k.mpCost ? s.stats.int : s.stats[s.mainClass === 'Rogue' ? 'agi' : 'str']) * 2 * (1 + 0.04 * (s.skillMastery[k.name]?.level ?? 0)), k.mpCost > 0, t)); });
  }
  useItem(i: number) {
    const q = this.s.quickSlots[i], s = this.s;
    if (!q || q.qty < 1) return;
    q.qty--;
    if (q.name === 'Health Potion') s.currentHp = Math.min(s.stats.health, s.currentHp + 50);
    if (q.name === 'Mana Pill') s.currentMp = Math.min(s.stats.mana, s.currentMp + 50);
    if (q.name === 'Qi Stone') s.currentAura = Math.min(s.stats.aura, s.currentAura + 30);
    if (q.name === 'Hearty Stew') { s.currentHp = Math.min(s.stats.health, s.currentHp + 60); s.currentAura = Math.min(s.stats.aura, s.currentAura + 20); }
    if (q.name === 'Spiced Fish') { s.currentHp = Math.min(s.stats.health, s.currentHp + 40); s.currentMp = Math.min(s.stats.mana, s.currentMp + 10); }
    if (q.name === 'Trail Ration') { s.currentHp = Math.min(s.stats.health, s.currentHp + 15); s.currentAura = Math.min(s.stats.aura, s.currentAura + 30); }
    if (q.name === 'Drana Stabilizer') { s.currentMp = Math.min(s.stats.mana, s.currentMp + 30); s.currentAura = Math.min(s.stats.aura, s.currentAura + 30); }
    this.log(`Used ${q.name}`);
  }
  recover() {
    const s = this.s;
    if (this.near(this.foes.filter((f) => f.kind === 'goblin'), 54.9)) return this.log('Cannot recover while enemies are nearby!');
    if (!s.recoveryCharges || s.currentHp >= s.stats.health) return;
    s.recoveryCharges--; s.currentHp = Math.min(s.stats.health, s.currentHp + s.stats.health * 0.4 * this.healing());
    this.log('Recovery used');
  }
  context() { const t = this.near(this.props, 20); return t ? ({ npc: 'Talk', chest: 'Open', fire: 'Rest', exit: 'Travel', dungeon: 'Inspect', board: 'Town Hall', timber: 'Chop', vein: 'Mine', water: 'Fish', herb: 'Herbs', loom: 'Weave', bench: 'Carpentry', anvil: 'Forge' } as Record<string, string>)[t.kind] : ''; }
  private restore() { const s = this.s; s.currentHp = s.stats.health; s.currentMp = s.stats.mana; s.currentAura = s.stats.aura; s.recoveryCharges = s.maxRecoveryCharges; if (s.companionState) s.companionState.hp = s.companionState.maxHp; }
  interact() {
    const t = this.context();
    if (t === 'Talk') this.log('Traveller: Parry just before a goblin strikes. Rest at the fire to recover.');
    if (t === 'Talk' || t === 'Open') this.progress('interact');
    if (t === 'Open') this.progress('collect');
    if (t === 'Talk' || t === 'Town Hall') this.openQuests(t === 'Talk' ? 'npc' : 'board');
    if (t === 'Chop') this.gather('Woodcutter', 'Timber');
    if (t === 'Mine') this.openMini('mining', this.near(this.props, 20));
    if (t === 'Fish') this.openMini('fishing');
    if (t === 'Forge') this.openMini('forge');
    const station = ({ Herbs: 'Alchemist', Weave: 'Tailor', Carpentry: 'Carpenter' } as Record<string, LifeSkill>)[t];
    if (station) this.openStation(station);
    if (t === 'Rest' && (this.s.materials['Fresh Fish'] || this.s.materials['Wild Herbs'])) this.openMini('cooking');
    if (t === 'Travel') this.travel(this.near(this.props, 20).to!);
    if (t === 'Inspect') { if (this.zone.id !== 'sunken' || !this.spawnBoss()) this.log('A secret dungeon entrance. It is sealed for now.'); }
    if (t === 'Rest') {
      const fee = HUBS.includes(this.zone.id) && this.rep() < 60 ? Math.round(10 * getRepTier(this.rep()).price) : 0;
      if (this.s.gold < fee) return this.log(`The inn costs ${fee} gold`);
      this.s.gold -= fee;
      this.restore();
      if (!this.zone.tier) { delete this.s.zoneState.forest_road; delete this.s.zoneTimers.forest_road; this.loadZone('forest_road'); }
      this.log('Rested. Charges restored.');
    }
    if (t === 'Open') {
      if (this.state.chest) return this.log('The chest is empty');
      this.state.chest = true;
      if (Math.random() < 0.5) this.findWeapon();
      if (this.zone.tier >= 4 && this.s.activeCompanionId !== 'adaon') { this.s.currentHp -= 15; this.log('The chest was trapped!'); }
      this.s.quickSlots.forEach((q) => { if (q) q.qty++; });
      this.log('Chest: +1 of each consumable');
    }
  }
  update(dt: number) {
    const s = this.s, p = s.position;
    this.atk -= dt; this.stable -= dt; this.ward -= dt; this.companion(dt); this.parryT -= dt; this.parryCd -= dt; this.dodgeT -= dt; this.dashCd -= dt; this.clock += dt;
    const fx = traitFx(s.stats);
    if (this.bossFight && this.clock - this.bossFight.last >= 30) this.resetBoss(); // nobody hit it for 30 seconds
    this.combatT = Math.max(0, this.combatT - dt); this.slashT = Math.max(0, this.slashT - dt);
    this.slideT = Math.max(0, this.slideT - dt); this.vaultT = Math.max(0, this.vaultT - dt); this.critCd = Math.max(0, this.critCd - dt); this.runAtkT = Math.max(0, this.runAtkT - dt); this.artCd = Math.max(0, this.artCd - dt);
    if (this.pending && this.slashT <= this.slashMax * 0.5) { const run = this.pending; this.pending = null; run(); }
    if (this.z > 0 || this.vz > 0) { this.z += this.vz * dt; this.vz -= 155 * dt; if (this.z <= 0) { this.z = 0; this.vz = 0; if (this.plunging) this.slam(); } }
    if (this.auraActive > 0) { this.auraActive -= dt; if (this.auraActive <= 0) { this.auraCd = 60; this.log('Your aura fades'); } } else this.auraCd -= dt; this.stealth -= dt;
    s.skillSlots.forEach((k) => { if (k) k.remainingCooldownMs = Math.max(0, k.remainingCooldownMs - dt * 1000); });
    // screen direction to isometric world: up = northwest
    let x = -this.input.x * cam.fz - this.input.y * cam.fx, y = this.input.x * cam.fx - this.input.y * cam.fz; // relative to the camera
    const len = Math.hypot(x, y);
    // shift lock: face where the camera looks and strafe along the input; otherwise turn toward the input
    if (cam.shiftLock) this.face = { x: cam.fx, y: cam.fz };
    else if (len) this.face = { x: x / len, y: y / len };
    const dir = cam.shiftLock ? { x: len ? x / len : cam.fx, y: len ? y / len : cam.fz } : this.face;
    const base = (30 + s.stats.agi * 1.5) * fx.speed;
    this.sprinting = this.input.sprint && len > 0 && s.currentAura > 2 && this.z <= 0 && this.slideT <= 0;
    if (this.sprinting) s.currentAura = Math.max(0, s.currentAura - 8 * dt);
    const agi = this.slideT > 0 ? base * 1.85 : this.dodgeT > 0 ? 140 : this.runAtkT > 0 ? base * 1.75 : len || this.vaultT > 0 ? base * (this.sprinting ? 1.45 : 1) * (this.vaultT > 0 ? 1.4 : 1) : 0;
    const prevX = p.x, prevY = p.y;
    const nx = Math.max(4, Math.min(636, p.x + dir.x * agi * dt)), ny = Math.max(4, Math.min(636, p.y + dir.y * agi * dt));
    if (!this.solid(nx, p.y)) p.x = nx;
    if (!this.solid(p.x, ny)) p.y = ny;
    // water blocks movement except along the two piers
    if (WATER.includes(s.currentZoneId) && p.y > 544 && !((p.x >= 160 && p.x <= 192) || (p.x >= 320 && p.x <= 352))) {
      if (prevY > 544) p.x = prevX; else p.y = prevY;
    }
    s.inGameMinutes += (dt * 4) / 3;
    s.activeQuests = s.activeQuests.filter((q) => {
      if (!q.expiresAtInGameMinutes || q.expiresAtInGameMinutes > s.inGameMinutes) return true;
      s.failedQuests.push(q.id); this.log(`Contract failed: ${q.title}`);
      return false;
    });
    if (respawnIn(s, s.currentZoneId) === 0) this.loadZone(s.currentZoneId);
    const gate = this.props.find((t) => t.to && this.dist(t) < 7);
    if (gate) return this.travel(gate.to!);
    if (p.x > 384 && p.x < 400 && p.y > 96 && p.y < 112) s.currentHp -= 6 * dt; // thorn patch
    if (!this.sprinting) s.currentAura = Math.min(s.stats.aura, s.currentAura + (2 + s.stats.con * 0.1) * fx.staRegen * dt); // no regeneration while sprinting
    s.currentMp = Math.min(s.stats.mana, s.currentMp + (1 + s.stats.int * 0.1) * fx.mpRegen * dt);
    if (this.input.attack && this.z > 2 && !this.plunging) { // aerial plunge
      this.plunging = true; this.vz = -130; this.combatT = 5; this.slashT = this.slashMax; this.manualDraw = false; this.sheathed = false;
    }
    if (this.input.attack && this.atk <= 0 && !this.plunging) {
      const w = s.weapon ?? '', spell = /Wand|Magic Staff/.test(w), d = disciplineOf(w);
      const t = this.near(this.foes, spell || isBow(w) ? 60 : this.sprinting ? 25 : 18);
      this.manualDraw = false; this.sheathed = false;
      this.slashStep = this.clock - this.lastSwing < 1.2 ? (this.slashStep + 1) % 3 : 0; this.lastSwing = this.clock;
      if (this.sprinting) this.runAtkT = 0.28; // running lunge
      this.atk = Math.max(0.3, 0.55 - (s.stats.agi - 10) * 0.008) * (SWING[d] ?? 1);
      this.slashT = this.slashMax = 0.32; this.combatT = 5; // swings happen in open air too
      if (t) {
        const level = s.weaponMastery[d]?.level ?? 0, strike = s.skillMastery['Basic Strike']?.level ?? 0, step = this.slashStep;
        let dmg = this.baseDmg(w) * (step === 2 ? 1.5 : step === 1 ? 1.1 : 1) * (this.sprinting ? 1.2 : 1);
        if (Math.random() < (s.stats.lck * 0.5 + level + strike + (isBow(w) ? 10 : 0)) / 100 + fx.crit) dmg *= 1.5;
        if (this.auraActive > 0) dmg += s.stats.int * 0.75 + s.stats.wis * 0.75;
        const gain = t.kind === 'dummy' ? 2 : t.boss ? 14 : 8;
        const posture = (POSTURE[d] ?? 8) * (step === 2 ? 2 : 1) + (s.joinedGuild === 'warriors' && !spell ? 15 : 0);
        this.pending = () => { // lands mid-swing, so a feint can cancel it
          if (t.hp <= 0) return;
          this.practise(s.weaponMastery, d, gain); this.practise(s.skillMastery, 'Basic Strike', gain);
          t.posture += posture;
          if (t.posture >= (t.boss ? 200 : 100)) { t.posture = 0; t.stagger = 2.5; }
          this.hit(t, this.perk(dmg, spell, t));
        };
      }
    }
    for (const f of this.foes) {
      if (f.kind !== 'goblin' || f.hp <= 0) continue;
      f.cd -= dt; if ((f.haste ?? 0) > 0) f.haste = (f.haste ?? 0) - dt;
      if (f.stagger > 0) { f.stagger -= dt; f.wind = 0; f.hot = false; continue; }
      const d = this.dist(f);
      if (d < 55) this.combatT = 5;
      if (f.hot) {
        f.wind -= dt;
        if (f.wind > -0.05 * f.windMax!) continue;
        f.hot = false; f.wind = 0;
        f.cd = 1 + Math.random() * 0.8; f.back = 0.8; // step back after swinging
        const sk = f.skill ? MOB_SKILLS[f.skill] : undefined, amber = f.amber, fake = f.fake;
        f.amber = false; f.fake = false; f.skill = undefined;
        if (fake) { f.cd = 0.5; f.back = 0; continue; } // feint: no attack comes
        if (sk?.type === 'buff') { f.haste = 4; this.log(`${f.name ?? this.zone.enemy} is empowered`); continue; }
        if (sk?.type === 'blink') { f.x = p.x + 14; f.y = p.y; f.cd = 0.3; f.back = 0; continue; }
        if (sk?.type === 'leap' && this.dist(f) > 18) { const k = Math.min(1, (this.dist(f) - 14) / this.dist(f)); f.x += (p.x - f.x) * k; f.y += (p.y - f.y) * k; }
        if (amber) { // amber telegraph: cannot be parried, only dodged or jumped
          if (this.dist(f) > (sk?.type === 'grab' ? 18 : 30) || this.dodgeT > 0 || this.stealth > 0 || this.z > 6) { this.practise(s.skillMastery, 'Evasive Step', 10); this.log('Evaded'); }
          else this.struck(f);
          continue;
        }
        if (this.dist(f) > (f.reach ?? (f.boss ? 24 : 18)) || this.dodgeT > 0 || this.stealth > 0) { this.practise(s.skillMastery, 'Evasive Step', 10); this.log('Evaded'); }
        else {
          const prog = (this.guardAt - (this.clock - 1.05 * f.windMax!)) / f.windMax!;
          const gap = Math.max(0, this.enemyStr(f) - s.stats.str), pressed = prog >= 0 && prog <= 1.05;
          if (pressed && prog >= 0.78) {
            const neg = gap === 0 ? 1 : Math.max(0.25, 1 - 0.001 * gap), lvl = s.skillMastery['Parry & Deflect']?.level ?? 0;
            f.posture += 50 * (1 + 0.04 * lvl); this.practise(s.skillMastery, 'Parry & Deflect', 12);
            this.log(`Parried ${Math.round(neg * 100)}% of damage!`);
            if (f.posture >= (f.boss ? 200 : 100)) { f.posture = 0; f.stagger = 2.5; this.log('Enemy staggered'); }
            if (neg < 1) this.struck(f, neg);
          } else if (pressed && s.currentAura >= 8) {
            const cut = Math.max(0.15, 0.75 - 0.001 * gap);
            s.currentAura -= 8; this.log(`Guarded! Reduced ${Math.round(cut * 100)}% damage`); this.struck(f, cut);
          } else this.struck(f);
        }
      } else if (f.cd <= 0 && d < this.range(f)) { this.windup(f); }
      else if ((f.back ?? 0) > 0) { f.back = (f.back ?? 0) - dt; this.steer(f, d, dt, -1); }
      else if (d < (f.boss ? 45 : f.name ? 200 : s.joinedGuild === 'seventh_house' ? 40 : 55) && d >= 12) { this.steer(f, d, dt); }
    }
    if (s.currentHp <= 0) { this.restore(); p.x = 100; p.y = 320; this.foes.forEach((e) => { if (e.boss && e.hp > 0) { e.hp = e.max!; e.posture = 0; } }); this.log('You fell and woke by the campfire'); }
  }
  draw(g: CanvasRenderingContext2D, w: number, h: number) { render(this, g, w, h); }
}
