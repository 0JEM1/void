import { CLASSES, FOUND, classBonus, computeStats, disciplineOf, hasAffinity, isBow, weaponPower, weaponStat, xpForLevel } from '../data/creationData';
import { CATALOG, HUBS } from '../data/quests';
import type { ActiveQuest, QuestDefinition } from '../types/game';
import { CONSUMABLES, COMPANIONS, FACTIONS, GUILDS, GUILD_QUESTS, QUEST_REP, RIVALS, SOLDIERS, UNDEAD, ZONE_FACTION, getRepTier } from '../data/factions';
import type { CompanionId, GuildId } from '../types/game';
import { BESTIARY, bossIn } from '../data/bestiary';
import { syncBonus, train, type Craft } from '../systems/masterySystem';
import type { LifeSkill, QuickSlotItem, Stat, Track, CoopHit, CoopPlayer } from '../types/game';
import { BIOMES, ZONES, respawnIn } from '../data/worldMap';
import type { SaveData } from '../types/game';
type Kind = 'goblin' | 'dummy' | 'npc' | 'chest' | 'fire' | 'exit' | 'dungeon' | 'board' | 'timber' | 'vein' | 'water' | 'herb' | 'loom' | 'bench' | 'anvil';
interface Thing { kind: Kind; x: number; y: number; hp: number; posture: number; stagger: number; wind: number; cd: number; to?: string; name?: string; boss?: string; max?: number }
const make = (kind: Kind, x: number, y: number): Thing => ({ kind, x, y, hp: kind === 'goblin' ? 70 : 60, posture: 0, stagger: 0, wind: 0, cd: 0 });
const SPOTS = [[152, 72], [72, 8], [8, 72], [72, 152], [152, 20], [8, 130]];
const COLORS: Record<Kind, string> = { goblin: '#6fa04a', dummy: '#b08850', npc: '#d9d2c3', chest: '#d9a441', fire: '#f06a2a', exit: '#7fe0ff', dungeon: '#3a1d52', board: '#8a6a3a', timber: '#5a8a3a', vein: '#8a8f9a', water: '#3a8ac0', herb: '#7ac07a', loom: '#c0a0d0', bench: '#a07040', anvil: '#555a66' };
const NODES: [Kind, number, number][] = [['timber', 30, 125], ['vein', 140, 100], ['water', 110, 140], ['herb', 45, 140], ['loom', 100, 110], ['bench', 60, 100], ['anvil', 100, 40]];

export class Game {
  foes: Thing[] = [];
  props: Thing[] = [];
  askGraduate: () => void = () => {};
  openQuests: (source: 'board' | 'npc') => void = () => {};
  openStation: (skill: LifeSkill) => void = () => {};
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
      if (!s.weapon || s.weaponUpgradeLevel >= 5) return this.log('Nothing to reinforce');
      s.weaponUpgradeLevel++;
    } else if (r.name in CONSUMABLES) {
      const name = r.name as QuickSlotItem['name'], q = s.quickSlots;
      let i = q.findIndex((x) => x?.name === name);
      if (i < 0) i = q.findIndex((x) => !x || !x.qty);
      if (i < 0) return this.log('No free quick slot');
      q[i] = { name, qty: (q[i]?.name === name ? q[i]!.qty : 0) + 1 };
    } else if (s.inventory.includes(r.name)) return this.log('You already own that');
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
  onHit: (h: CoopHit) => void = () => {};
  /** Apply a teammate's hit. Health only ever moves down, so late joiners catch up. */
  remoteHit(h: CoopHit) {
    if (h.zoneId !== this.s.currentZoneId) return;
    const find = () => this.foes.find((t, i) => (t.boss ?? (t.name ? '' : String(i))) === h.foe);
    let f = find();
    if (!f && bossIn(h.zoneId)?.id === h.foe) { this.spawnBoss(); f = find(); }
    if (!f || f.hp <= 0 || f.kind !== 'goblin') return;
    f.posture = Math.max(f.posture, h.posture); f.stagger = Math.max(f.stagger, h.stagger);
    this.hit(f, Math.max(h.damage, f.hp - h.hp), true);
  }
  private foeId(t: Thing) { return t.boss ?? t.name ?? this.zone.enemy; }
  private record(t: Thing) { return (this.s.bestiary[this.foeId(t)] ??= { kills: 0, discovered: true }); }
  private spawnBoss() {
    const e = bossIn(this.zone.id);
    if (!e || this.s.defeatedBosses.includes(e.id) || this.foes.some((f) => f.boss)) return false;
    const boss = { ...make('goblin', 78, 72), name: e.name, boss: e.id, hp: e.hp, max: e.hp };
    this.foes.push(boss); this.record(boss);
    this.log(`${e.name} appears!`);
    return true;
  }
  private loot(t: Thing) {
    const s = this.s, add = (m: string) => { s.materials[m] = (s.materials[m] ?? 0) + 1; this.log(`Found ${m}`); };
    this.record(t).kills++;
    if (t.boss || Math.random() < 0.08) this.findWeapon();
    if (t.boss) {
      s.defeatedBosses.push(t.boss); s.gold += 100 * this.zone.tier;
      add('Void Core'); add('Dragon Scale');
      this.log(`Great enemy felled: +${100 * this.zone.tier} gold`);
    } else if (Math.random() < 0.6 + s.stats.lck * 0.01) add(BESTIARY[this.foeId(t)].dropMaterial);
  }
  private weak(t: Thing, spell: boolean) {
    if (t.kind !== 'goblin') return false;
    const w = BESTIARY[this.foeId(t)]?.weakness, s = this.s;
    if (w === 'Parry') return t.stagger > 0;
    if (w === 'Aura') return !spell && s.currentAura > 0;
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
  private struck(f: Thing) {
    const s = this.s, c = s.companionState, tank = s.activeCompanionId === 'grissenda';
    if (Math.random() < (s.stats.agi * 0.4 + s.stats.lck * 0.2) / 100) return this.log('You slip aside');
    let dmg = 11 + this.zone.tier * 3 + (f.name ? 6 : 0);
    if (f.boss) dmg = BESTIARY[f.boss].damage * (f.hp < f.max! / 2 ? 1.3 : 1);
    if (this.ward > 0) dmg /= 2;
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
      pal.x += ((goal.x - pal.x) / d) * step; pal.y += ((goal.y - pal.y) / d) * step;
    } else if (foe && pal.cd <= 0) {
      pal.cd = id === 'adaon' ? 0.8 : 1.2;
      const bonus = (id === 'adaon' && Math.random() < 0.35) || (id === 'hirge' && UNDEAD.includes(this.zone.enemy));
      this.hit(foe, (6 + s.level * 2) * (bonus ? 2 : 1));
    }
    if (id === 'hirge' && s.currentHp < s.stats.health * 0.45 && pal.healCd <= 0) {
      pal.healCd = 8; s.currentHp = Math.min(s.stats.health, s.currentHp + 30 * this.healing());
      this.log('Hirge heals you');
    }
  }
  input = { x: 0, y: 0, attack: false };
  dashCd = 0; private stealth = 0;
  private atk = 0; private parryT = 0; private parryCd = 0; private dodgeT = 0; private face = { x: 1, y: 0 };
  constructor(public s: SaveData, public autoLevel: boolean, private log: (m: string) => void) { this.loadZone(s.currentZoneId); }
  get zone() { return ZONES[this.s.currentZoneId] ?? ZONES.forest_road; }
  private get state() { return (this.s.zoneState[this.s.currentZoneId] ??= { dead: [], chest: false }); }
  loadZone(id: string) {
    const s = this.s, z = ZONES[id] ?? ZONES.forest_road;
    s.currentZoneId = z.id; s.continent = z.continent;
    if (!s.discoveredZones.includes(z.id)) s.discoveredZones.push(z.id);
    this.progress('reach_zone');
    if (respawnIn(s, z.id) === 0) {
      delete s.zoneState[z.id]; delete s.zoneTimers[z.id];
      this.log(`12 in-game hours have passed — enemies in ${z.name} have respawned.`);
    }
    this.foes = [make('goblin', 120, 50), make('goblin', 130, 120), make('goblin', 60, 125), ...(['forest_road', 'lannegar', 'limgrave', 'ashina'].includes(z.id) ? [make('dummy', 70, 40)] : [])];
    if (z.tier && this.rep() <= -50) {
      this.foes.push(...['Bounty Hunter', ...(HUBS.includes(z.id) ? ['Town Guard'] : [])].map((name, i) => ({ ...make('goblin', 95 + i * 15, 80), name, hp: 150 })));
    }
    this.foes.forEach((f, i) => { if (f.kind === 'goblin') f.hp += z.tier * 20; if (f.kind !== 'dummy' && this.state.dead.includes(i)) f.hp = 0; });
    this.foes.forEach((f) => { if (f.kind === 'goblin') this.record(f); });
    if (z.id !== 'sunken') this.spawnBoss(); // the Undermother waits behind the dungeon entrance
    this.props = [...NODES.filter(([k]) => !['loom', 'bench', 'anvil'].includes(k) || HUBS.includes(z.id) || z.id === 'forest_road').map(([k, x, y]) => make(k, x, y)), ...(HUBS.includes(z.id) ? [make('board', 55, 30)] : []), make('npc', 40, 55), make('chest', 110, 20), make('fire', 25, 95), ...(z.tier >= 7 ? [make('dungeon', 20, 20)] : []),
      ...z.exits.map((to, i) => ({ ...make('exit', SPOTS[i][0], SPOTS[i][1]), to }))];
  }
  travel(to: string) {
    const s = this.s, p = s.position, from = s.currentZoneId;
    if (from === 'forest_road' && !s.tutorialGraduated) {
      p.x += (80 - p.x) * 0.15; p.y += (80 - p.y) * 0.15;
      if (s.level < 3) return this.log('You must reach at least Level 3 before leaving A Forest Road.');
      return this.askGraduate();
    }
    const lock = Object.values(CATALOG).find((q) => q.unlocksZoneId === to && !s.completedQuests.includes(q.id));
    if (lock && !s.discoveredZones.includes(to)) {
      p.x += (80 - p.x) * 0.15; p.y += (80 - p.y) * 0.15;
      return this.log(`Sealed. Complete "${lock.title}" first.`);
    }
    if (this.state.dead.length || this.state.chest) s.zoneTimers[from] ??= Date.now();
    this.loadZone(to);
    const gate = this.props.find((t) => t.to === from) ?? { x: 30, y: 95 };
    p.x = gate.x + (80 - gate.x) * 0.25; p.y = gate.y + (80 - gate.y) * 0.25;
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
  private hit(t: Thing, dmg: number, remote = false) {
    if (t.kind === 'dummy') return;
    const dealt = Math.round(!remote && t.stagger > 0 ? dmg * 2 : dmg);
    if (t.boss && t.hp > t.max! / 2 && t.hp - dealt <= t.max! / 2) this.log(`${t.name} enters phase two!`);
    t.hp -= dealt;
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
    if (level) { this.log(`${key} mastery ${level}`); syncBonus(this.s); }
  }
  spend(k: Stat) {
    const s = this.s;
    if (s.skillPoints < 1) return;
    s.skillPoints--; s.stats[k]++;
    if (k === 'con') { s.stats.health += 8; s.stats.aura += 4; }
    if (k === 'int') s.stats.mana += 6;
  }
  levelUp() {
    const s = this.s;
    while (s.xp >= xpForLevel(s.level) && (s.tutorialGraduated || s.level < 5)) {
      s.xp -= xpForLevel(s.level); s.level++; s.skillPoints += 3;
      s.stats.health += 10; s.stats.mana += 10; s.stats.aura += 5;
      this.log(`Level ${s.level} reached`);
    }
  }
  parry() { if (this.parryCd <= 0) { this.parryT = 0.25; this.parryCd = 0.6; } }
  dodge() {
    if (this.dodgeT > 0 || this.s.currentAura < 8) return;
    this.s.currentAura -= 8 * Math.max(0.5, 1 - 0.04 * (this.s.skillMastery['Evasive Step']?.level ?? 0)); this.dodgeT = 0.3;
  }
  /** F: each class's movement art. */
  dashArt() {
    const s = this.s, p = s.position, cls = s.mainClass, pool = cls === 'Mage' ? 'currentMp' : 'currentAura';
    if (this.dashCd > 0) return;
    if (s[pool] < 15) return this.log(`Not enough power for ${CLASSES[cls].dash}`);
    s[pool] -= 15; this.dashCd = 6;
    const step = cls === 'Mage' ? 40 : 28, clamp = (v: number) => Math.max(4, Math.min(156, v));
    p.x = clamp(p.x + this.face.x * step); p.y = clamp(p.y + this.face.y * step);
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
    this.practise(s.skillMastery, k.name, 10);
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
    if (t === 'Mine') this.gather('Miner', 'Iron Ore');
    if (t === 'Fish') this.gather('Angler', 'Fresh Fish');
    const station = ({ Herbs: 'Alchemist', Weave: 'Tailor', Carpentry: 'Carpenter', Forge: 'Blacksmith' } as Record<string, LifeSkill>)[t];
    if (station) this.openStation(station);
    if (t === 'Rest' && (this.s.materials['Fresh Fish'] || this.s.materials['Wild Herbs'])) this.openStation('Cook');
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
    this.atk -= dt; this.stable -= dt; this.ward -= dt; this.companion(dt); this.parryT -= dt; this.parryCd -= dt; this.dodgeT -= dt; this.dashCd -= dt; this.stealth -= dt;
    s.skillSlots.forEach((k) => { if (k) k.remainingCooldownMs = Math.max(0, k.remainingCooldownMs - dt * 1000); });
    // screen direction to isometric world: up = northwest
    let x = this.input.y + this.input.x / 2, y = this.input.y - this.input.x / 2;
    const len = Math.hypot(x, y);
    if (len) this.face = { x: x / len, y: y / len };
    const agi = this.dodgeT > 0 ? 140 : len ? 30 + s.stats.agi * 1.5 : 0;
    p.x = Math.max(4, Math.min(156, p.x + this.face.x * agi * dt));
    p.y = Math.max(4, Math.min(156, p.y + this.face.y * agi * dt));
    s.inGameMinutes += (dt * 4) / 3;
    s.activeQuests = s.activeQuests.filter((q) => {
      if (!q.expiresAtInGameMinutes || q.expiresAtInGameMinutes > s.inGameMinutes) return true;
      s.failedQuests.push(q.id); this.log(`Contract failed: ${q.title}`);
      return false;
    });
    if (respawnIn(s, s.currentZoneId) === 0) this.loadZone(s.currentZoneId);
    const gate = this.props.find((t) => t.to && this.dist(t) < 7);
    if (gate) return this.travel(gate.to!);
    if (p.x > 80 && p.x < 100 && p.y > 80 && p.y < 100) s.currentHp -= 6 * dt; // thorn patch
    s.currentAura = Math.min(s.stats.aura, s.currentAura + (2 + s.stats.con * 0.1) * dt);
    s.currentMp = Math.min(s.stats.mana, s.currentMp + (1 + s.stats.int * 0.1) * dt);
    if (this.input.attack && this.atk <= 0) {
      const w = s.weapon ?? '', spell = /Wand|Magic Staff/.test(w);
      const t = this.near(this.foes, spell || isBow(w) ? 60 : 18);
      if (t) {
        this.atk = Math.max(0.3, 0.55 - (s.stats.agi - 10) * 0.008);
        const d = disciplineOf(w), level = s.weaponMastery[d]?.level ?? 0, strike = s.skillMastery['Basic Strike']?.level ?? 0;
        let dmg = (w ? s.stats[weaponStat(w)] * weaponPower(w) * (1 + 0.15 * s.weaponUpgradeLevel) : s.stats.str + s.stats.agi * 0.5) * (1 + 0.04 * (level + strike)) * (hasAffinity(s.mainClass, w) ? 1.25 : 1);
        if (Math.random() < (s.stats.lck * 0.5 + level + strike + (isBow(w) ? 10 : 0)) / 100) dmg *= 1.5;
        const gain = t.kind === 'dummy' ? 4 : 8;
        this.practise(s.weaponMastery, d, gain);
        this.practise(s.skillMastery, 'Basic Strike', gain);
        if (s.joinedGuild === 'warriors' && !spell) t.posture += 15;
        if (t.posture >= (t.boss ? 200 : 100)) { t.posture = 0; t.stagger = 2.5; }
        this.hit(t, this.perk(dmg, spell, t));
      }
    }
    for (const f of this.foes) {
      if (f.kind !== 'goblin' || f.hp <= 0) continue;
      f.cd -= dt;
      if (f.stagger > 0) { f.stagger -= dt; f.wind = 0; continue; }
      const d = this.dist(f);
      if (f.wind > 0) {
        f.wind -= dt;
        if (f.wind > 0) continue;
        f.cd = 1.2;
        if (d > (f.boss ? 24 : 18) || this.dodgeT > 0 || this.stealth > 0) { this.practise(s.skillMastery, 'Evasive Step', 10); this.log('Evaded'); }
        else if (this.parryT > 0) {
          f.posture += 50 * (1 + 0.04 * (s.skillMastery['Parry & Deflect']?.level ?? 0)); this.practise(s.skillMastery, 'Parry & Deflect', 12); this.log('Deflected!');
          if (f.posture >= (f.boss ? 200 : 100)) { f.posture = 0; f.stagger = 2.5; this.log('Enemy staggered'); }
        } else { this.struck(f); }
      } else if (d < (f.boss ? 20 : 14) && f.cd <= 0) f.wind = f.boss ? (f.hp < f.max! / 2 ? 0.6 : 1) : 0.7;
      else if (d < (f.boss ? 45 : f.name ? 200 : s.joinedGuild === 'seventh_house' ? 45 : 60) && d >= 12) { f.x += ((p.x - f.x) / d) * 22 * dt; f.y += ((p.y - f.y) / d) * 22 * dt; }
    }
    if (s.currentHp <= 0) { this.restore(); p.x = 30; p.y = 95; this.foes.forEach((e) => { if (e.boss && e.hp > 0) { e.hp = e.max!; e.posture = 0; } }); this.log('You fell and woke by the campfire'); }
  }
  draw(g: CanvasRenderingContext2D, w: number, h: number) {
    const p = this.s.position;
    const iso = (x: number, y: number) => [Math.round(w / 2 + x - y - (p.x - p.y)), Math.round(h / 2 + (x + y - p.x - p.y) / 2)] as const;
    g.fillStyle = '#0d0b1a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
      g.fillStyle = j === 4 ? '#5a4630' : i === 5 && j === 5 ? '#5b2a3a' : BIOMES[this.zone.biome][(i + j) % 2];
      g.beginPath();
      [[0, 0], [16, 0], [16, 16], [0, 16]].forEach(([a, b]) => g.lineTo(...iso(i * 16 + a, j * 16 + b)));
      g.fill();
    }
    const box = (x: number, y: number, bw: number, bh: number, c: string) => { g.fillStyle = c; g.fillRect(x - bw / 2, y - bh, bw, bh); };
    if (this.s.companionState?.hp) { const [cx, cy] = iso(this.pal.x, this.pal.y); box(cx, cy, 7, 12, '#e0a0c0'); }
    const me = { x: p.x, y: p.y, kind: null };
    for (const t of [...this.props, ...this.foes.filter((f) => f.hp > 0), me].sort((a, b) => a.x + a.y - b.x - b.y)) {
      const [x, y] = iso(t.x, t.y);
      if (!('hp' in t)) {
        const lift = 0;
        box(x, y, 8, 2, '#05040a');
        box(x, y - lift, 7, 9, this.dodgeT > 0 ? '#ddd6c855' : CLASSES[this.s.mainClass].color);
        box(x, y - lift - 9, 6, 5, '#e4c4a8');
        if (this.parryT > 0) box(x + 7, y - lift, 2, 14, '#fff3b0');
        continue;
      }
      box(x, y, 8, t.kind === 'fire' || t.kind === 'chest' ? 6 : 11, t.wind > 0 ? '#ff4040' : t.stagger > 0 ? '#fff3b0' : t.name ? '#c03060' : COLORS[t.kind]);
      if (t.boss) {
        box(x, y, 14, 22, t.wind > 0 ? '#ff4040' : t.stagger > 0 ? '#fff3b0' : '#8a1f3a'); box(x, y - 22, 8, 4, '#e8c547');
        box(x, y - 29, (30 * t.hp) / t.max!, 3, '#d04848'); box(x, y - 27, (30 * t.posture) / 200, 2, '#e8c547');
        g.fillStyle = '#e8c547'; g.font = '6px monospace'; g.fillText(t.name!, x - 30, y - 34);
      } else if (t.kind === 'goblin' || t.kind === 'dummy') box(x, y - 13, t.hp / 7, 2, '#d04848');
      if (t.to) { g.fillStyle = '#fff'; g.font = '6px monospace'; g.fillText(ZONES[t.to].name, x - 20, y - 14); }
      if (NODES.some(([k]) => k === t.kind)) { g.fillStyle = '#cde'; g.font = '6px monospace'; g.fillText(t.kind, x - 9, y - 9); }
    }
    for (const o of this.peers) {
      const [x, ground] = iso(o.x, o.y), y = ground - (o.air ? 10 : 0), hue = [...o.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 360;
      box(x, ground, 8, 2, '#05040a');
      box(x, y + 2, 12, 18, '#4fc3c955');
      box(x, y, 7, 9, `hsl(${hue} 70% 65%)`); box(x, y - 9, 6, 5, '#e4c4a8');
      if (o.attacking) box(x + 8, y - 2, 6, 2, '#fff3b0');
      box(x, y - 16, Math.max(0, (20 * o.hp) / (o.maxHp || 1)), 2, '#5fd068');
      g.fillStyle = '#fff'; g.font = '6px monospace'; g.fillText(`${o.name} Lv${o.level} ${o.race}`, x - 18, y - 20);
    }
  }
}
