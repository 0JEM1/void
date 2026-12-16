import { CLASSES, GEAR_SLOTS, KIND_SLOTS, PRIMARY, SLOT_NAME, STAT_TIP, classBonus, classTitle, disciplineOf, gearDef, gearLines, hasAffinity, isWeapon, weaponPower, CRIT, POSTURE, STANCE, SWING, artOf, rankOf, weaponStat, xpForLevel } from '../data/creationData';
import { Game } from '../game/engine';
import { getSave, getSettings, writeSave } from '../services/storage';
import type { GearSlot, Primary, SlotId, Stat, Track } from '../types/game';
import { cooking, fishing, forge, mining } from './minigames';
import { CRAFTS, DISCIPLINES, LIFE_SKILLS, TECHNIQUES, masteryNeed } from '../systems/masterySystem';
import { $, click, esc, modal } from './dom';
import { sheet } from './load';
import { net, toState } from '../services/network';
import { openWorldMap } from './worldMapModal';
import { openQuests } from './questModal';
import { activeTraits, traitNote } from '../data/traits';
import { cam, drawMinimap, toggleShiftLock } from '../game/render';
import { openFactions } from './factionModal';
import { openBestiary } from './bestiaryModal';
import { COMPANIONS } from '../data/factions';

const LINK: Record<string, string> = {
  Cook: 'WIS', Woodcutter: 'STR', Angler: 'LCK', Tailor: 'AGI', Miner: 'CON', Alchemist: 'INT', Carpenter: 'STR', Blacksmith: 'STR',
  Swordsmanship: 'STR', 'Heavy Arms': 'STR', Polearms: 'STR', Daggers: 'AGI', Archery: 'AGI', Unarmed: 'AGI', Spellcraft: 'INT', 'Parry & Deflect': 'CON', 'Evasive Step': 'AGI',
};
const GEAR_TIPS: [string, string][] = [['Relic Blade', '+4 STR while owned'], ['Voidsteel Blade', '+6 STR while owned']];
const SHORT: Record<string, string> = { left_wrist: 'L Wrist', right_wrist: 'R Wrist', left_middle_finger: 'L Mid', left_ring_finger: 'L Ring', right_middle_finger: 'R Mid', right_ring_finger: 'R Ring' };
const POS: Record<GearSlot, [number, number]> = { head: [115, 0], neck: [115, 48], chest: [115, 96], belt: [115, 152], legs: [115, 204], feet: [115, 262], left_wrist: [20, 110], left_middle_finger: [10, 170], left_ring_finger: [10, 222], right_wrist: [210, 110], right_middle_finger: [220, 170], right_ring_finger: [220, 222] };
const ITEM_TIPS: Record<string, string> = {
  'Health Potion': 'Restores 50 HP', 'Mana Pill': 'Restores 50 MP', 'Qi Stone': 'Restores 30 Stamina', 'Drana Stabilizer': 'Restores 30 MP and 30 Stamina',
  'Spiced Fish': 'Restores 40 HP and 10 MP', 'Hearty Stew': 'Restores 60 HP and 20 Stamina', 'River Trout': 'Rare catch', 'Golden Carp': 'Rare catch', 'Trail Ration': 'Restores 15 HP and 30 Stamina',
  Timber: 'Woodcutter. Used by Carpenter, Blacksmith and Tailor', 'Iron Ore': 'Miner. Used by Blacksmith', 'Fresh Fish': 'Angler. Cooked at a campfire', 'Wild Herbs': 'Herb stations. Used by Alchemist and Cook',
  'Flax Cloth': 'Sometimes found with herbs. Used by Tailor', 'Goblin Ear': 'Monster drop. Brews a Health Potion', 'Iron Scrap': 'Monster drop. Makes Qi Stones and weapon upgrades',
  'Beast Hide': 'Monster drop', 'Spirit Ash': 'Monster drop. Used for Drana Stabilizers', 'Rune Fragment': 'Monster drop. Brews Mana Pills', 'Dragon Scale': 'Dragon and boss drop. Forges the Dragonscale Aegis', 'Void Core': 'Boss drop. Forges the Voidsteel Blade',
};
function dmgOf(g: Game, w: string) {
  const s = g.s, upg = s.weaponUpgrades[w] ?? 0, d = disciplineOf(w), match = !!w && hasAffinity(s.mainClass, w);
  const lvl = (s.weaponMastery[d]?.level ?? 0) + (s.skillMastery['Basic Strike']?.level ?? 0);
  return (w ? s.stats[weaponStat(w)] * weaponPower(w) * (1 + 0.15 * upg) : s.stats.str + s.stats.agi * 0.5) * (1 + 0.02 * lvl) * (match ? 1.25 : 1);
}
function weaponTip(g: Game, w: string) {
  const s = g.s, upg = s.weaponUpgrades[w] ?? 0, d = disciplineOf(w), stat = weaponStat(w), match = !!w && hasAffinity(s.mainClass, w);
  const lvl = (s.weaponMastery[d]?.level ?? 0) + (s.skillMastery['Basic Strike']?.level ?? 0);
  const base = dmgOf(g, w), cur = dmgOf(g, s.weapon ?? ''), aura = s.stats.int * 0.75 + s.stats.wis * 0.75, ranged = d === 'Archery' || /Wand|Magic Staff/.test(w);
  const swing = Math.max(0.3, 0.55 - (s.stats.agi - 10) * 0.008) * (SWING[d] ?? 1), art = w ? artOf(w) : undefined, rank = w ? rankOf(w) : '', bound = s.soulbound.includes(w);
  const lines = [w ? `${w} +${upg}` : 'Unarmed', w ? `Rank ${rank}${bound ? '  SOULBOUND' : ''}` : 'Unranked', `Stance: ${STANCE[d].replace('_', ' ')}. Discipline: ${d}`,
    `Damage per hit: ${base.toFixed(1)}${g.auraActive > 0 ? ` + ${aura.toFixed(1)} Aura = ${(base + aura).toFixed(1)}` : ` (${(base + aura).toFixed(1)} with Aura)`}`,
    `Swing ${swing.toFixed(2)}s. Posture break ${POSTURE[d] ?? 8} per hit, double on the third strike`,
    w ? `Scales with ${stat.toUpperCase()} x${weaponPower(w)}, upgrade +${upg} (+${upg * 15}% damage)` : 'Unarmed: scales with STR + 0.5x AGI',
    `Critical (R): ${CRIT[d]}`, art ? `Weapon Art (Y): ${art[0]}, x${art[2]} ${art[1]}` : '',
    bound ? 'Soulbound: cannot be traded or sold' : '', rank === 'SS' ? `World-limited: ${s.worldRelicClaims[w] ?? 0}/10 claimed` : '',
    `Mastery level ${lvl}: +${lvl * 2}% damage`, w ? (match ? 'Class Affinity: +25% damage' : 'Off-affinity: 100% stat scaling') : '',
    ranged ? (d === 'Archery' ? 'Ranged. +10% critical chance' : 'Ranged spell attack') : 'Melee'].filter(Boolean);
  if (w !== (s.weapon ?? '')) lines.push('', 'Comparison vs. Equipped', `Replacing: ${s.weapon ?? 'Empty (Unarmed)'}`, `Damage: ${cur.toFixed(1)} -> ${base.toFixed(1)} (${base >= cur ? '+' : ''}${(base - cur).toFixed(1)})`);
  return lines.join('\n');
}
function gearTip(g: Game, name: string, slot?: GearSlot) {
  const s = g.s, d = gearDef(name)!, target = slot ?? KIND_SLOTS[d.kind][0], curName = s.equippedGear[target], old = curName ? gearDef(curName) : undefined;
  const lines = [name, `Gear: ${SLOT_NAME[target]}`, gearLines(d).join(', ') || 'No bonuses'];
  if (slot && curName === name) return lines.join('\n');
  const delta: string[] = [];
  for (const k of PRIMARY) { const n = (d.bonus[k] ?? 0) - (old?.bonus[k] ?? 0); if (n) delta.push(`${k.toUpperCase()} ${n > 0 ? '+' : ''}${n}`); }
  for (const [k, label] of [['hp', 'Max HP'], ['mp', 'Max MP'], ['sta', 'Max Stamina']] as const) { const n = (d[k] ?? 0) - (old?.[k] ?? 0); if (n) delta.push(`${label} ${n > 0 ? '+' : ''}${n}`); }
  return [...lines, '', 'Comparison vs. Equipped', `Replacing: ${curName ?? 'Empty'}`, delta.join(', ') || 'No change'].join('\n');
}
function tipFor(g: Game, name: string, slot?: GearSlot) {
  if (!name || isWeapon(name)) return weaponTip(g, name);
  if (gearDef(name)) return gearTip(g, name, slot);
  const legacy = GEAR_TIPS.find(([k]) => name.endsWith(k));
  if (legacy) return `${name}\nGear\n${legacy[1]}`;
  return `${name}\n${ITEM_TIPS[name] ?? 'Item'}`;
}
function statTip(g: Game, k: Primary) {
  const x = g.s.stats, bonus = g.s.bonusStats[k], cls = classBonus(g.s.mainClass)[k];
  const aura = x.int * 0.75 + x.wis * 0.75, proper = x.int * x.con * (0.25 * x.lck);
  const more: Record<Primary, string> = {
    str: `Unarmed damage ${(x.str + x.agi * 0.5).toFixed(1)}`,
    agi: `Move speed ${(30 + x.agi * 1.5).toFixed(0)}/s. Attack every ${Math.max(0.3, 0.55 - (x.agi - 10) * 0.008).toFixed(2)}s. Dodge ${(x.agi * 0.4 + x.lck * 0.2).toFixed(1)}%`,
    con: `Stamina regen ${(2 + x.con * 0.1).toFixed(1)}/s. Proper Aura lasts ${proper.toFixed(0)}s (INT x CON x 0.25 x LCK)`,
    int: `MP regen ${(1 + x.int * 0.1).toFixed(1)}/s. Aura bonus damage ${aura.toFixed(1)} (INT x 0.75 + WIS x 0.75). Proper Aura lasts ${proper.toFixed(0)}s`,
    wis: `Healing power +${(x.wis - 10) * 2}%. Aura bonus damage ${aura.toFixed(1)} (INT x 0.75 + WIS x 0.75)`,
    lck: `Critical chance ${(x.lck * 0.5).toFixed(1)}%, rare drops +${x.lck}%, dodge. Proper Aura lasts ${proper.toFixed(0)}s`,
  };
  return [`${k.toUpperCase()}: ${x[k]}`, `Base ${x[k] - bonus} + Bonus ${bonus} (class ${cls}, mastery and gear ${bonus - cls}) = ${x[k]}`, STAT_TIP[k], more[k]].join('\n');
}
let tip: HTMLElement | undefined;
function installTip() {
  if (tip) return;
  const el = (tip = document.createElement('div'));
  el.id = 'void-tip'; el.className = 'pointer-events-none fixed z-50'; el.hidden = true;
  let cur: HTMLElement | null = null;
  const hide = () => { cur = null; el.hidden = true; };
  const move = (e: PointerEvent) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-tip]');
    if (!t?.dataset.tip) return hide();
    if (t !== cur || el.hidden) {
      cur = t;
      const [title, ...rest] = t.dataset.tip.split('\n');
      el.innerHTML = `<b>${esc(title)}</b>${rest.map((l) => `<div>${esc(l)}</div>`).join('')}`;
      (document.querySelector('dialog[open]') ?? document.body).append(el); // a modal sits above everything else
      el.hidden = false;
    }
    el.style.left = `${Math.max(4, Math.min(e.clientX + 14, innerWidth - el.offsetWidth - 8))}px`;
    el.style.top = `${Math.max(4, Math.min(e.clientY + 14, innerHeight - el.offsetHeight - 8))}px`;
  };
  document.addEventListener('pointerover', move);
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerdown', move);
}

export function startGame(app: HTMLElement, slot: SlotId, exit: () => void, coop = false) {
  const save = getSave(slot);
  if (!save) return exit();
  const settings = getSettings();
  installTip();
  const btn = (id: string, label = '') => `<button class="btn" id="${id}">${label}</button>`;
  const dirs = [[-1, -1, 'W'], [0, -1, 'NW'], [1, -1, 'N'], [-1, 0, 'SW'], [0, 0, ''], [1, 0, 'NE'], [-1, 1, 'S'], [0, 1, 'SE'], [1, 1, 'E']];
  document.body.classList.add('game');
  app.innerHTML = `<div class="hud top-2 left-2 w-52 text-left">
    <button class="btn w-full text-left" id="portrait"><span id="who"></span>${['hp', 'mp', 'aura', 'xp'].map((b) => `<span class="bar"><i id="${b}"></i></span>`).join('')}<small id="nums"></small></button>
    <div class="panel text-sm" id="pal">No Permanent Companion</div></div>
  <div class="hud top-2 right-2 w-48 text-right"><canvas id="minimap" width="148" height="148" aria-label="Minimap"></canvas><div id="clock"></div><div id="dmg" class="panel text-sm" hidden></div>${coop && net.room ? btn('room', `Room ${esc(net.room.code)} (copy)`) : ''}</div>
  <div class="hud boss" id="boss" hidden><div id="bossname"></div><div class="bossbar"><i id="bossfill"></i></div><small id="bossnums"></small></div>
  <div class="hud center"><div id="log" class="log" ${settings.combatLog ? '' : 'hidden'}></div><input id="chat" maxlength="120" placeholder="Press Enter to chat"></div>
  <div class="hud bottom-2 inset-x-2 flex flex-wrap items-end justify-between gap-2">
    <div class="grid grid-cols-3 gap-1">${btn('inventory', 'Inventory (I)')} ${btn('bestiary', 'Bestiary (B)')} ${btn('factions', 'Factions (G)')} ${btn('journal', 'Journal (L)')} ${btn('map', 'Map (M)')} ${btn('quick', 'Quicksave')} ${btn('leave', 'Menu')}</div>
    <div class="grid grid-cols-3 gap-1" ${settings.dpad ? '' : 'hidden'}>${dirs.map(([x, y, l]) => (l ? `<button class="btn hold" data-dir="${x},${y}">${l}</button>` : '<span></span>')).join('')}</div>
    <div class="mx-auto space-y-1"><div class="flex gap-1">${[0, 1, 2, 3].map((i) => btn(`s${i}`)).join('')}</div><div class="flex gap-1">${[0, 1, 2, 3, 4].map((i) => btn(`q${i}`)).join('')}</div></div>
    <div class="grid grid-cols-2 gap-1">${btn('use')}${btn('heal')}${btn('fly')}${btn('parry', 'Parry (F)')}${btn('dodge', 'Dodge (Alt)')}${btn('draw', 'Draw / Sheathe (Q)')}${btn('slock', 'Shift Lock (Ctrl)')}${btn('crit')}${btn('art')}${btn('jump', 'Jump (Space)')}<button class="btn col-span-2" id="manifest"></button><button class="btn hold col-span-2" id="attack">Hold to attack (J)</button></div></div>`;
  const log = (m: string, always = false) => {
    if (!always && !settings.combatLog) return;
    const box = $('#log', app), line = document.createElement('div');
    box.hidden = false;
    line.textContent = m; box.append(line);
    while (box.children.length > 100) box.firstChild!.remove();
    box.scrollTop = box.scrollHeight;
  };
  for (const k in save.zoneTimers) save.zoneTimers[k] += Date.now() - save.timestamp; // only active play counts
  const game = new Game(save, settings.levelMode === 'automatic', log);
  const keys = new Set<string>(), pad = new Map<string, number[]>();
  let attackKey = false;
  const stop = new AbortController(), { signal } = stop;
  const chat = $<HTMLInputElement>('#chat', app);
  if (coop) {
    game.onHit = (hit) => net.send({ type: 'hit', hit });
    const off = net.on((e) => {
      if (e.type === 'chat') log(`${e.name}: ${e.text}`, true);
      if (e.type === 'hit') game.remoteHit(e.hit);
      if (e.type === 'error') log(e.message, true);
    });
    signal.addEventListener('abort', () => { off(); net.leave(); });
  }
  click(app, '#minimap', () => act.m());
  click(app, '#room', () => { navigator.clipboard?.writeText(net.room?.code ?? '').then(() => log('Room code copied', true), () => log('Could not copy', true)); });
  const persist = (id: SlotId) => writeSave(id, { ...game.s, timestamp: Date.now() });
  const act: Record<string, () => void> = {
    ' ': () => game.jump(), alt: () => game.dodge(), control: () => toggleShiftLock(), q: () => game.toggleWeapon(), y: () => game.art(), k: () => game.dashArt(), f: () => game.parry(), e: () => game.interact(), r: () => game.crit(), h: () => game.recover(), m: () => { release(); openWorldMap(game); }, l: () => { release(); openQuests(game); }, g: () => { release(); openFactions(game); }, v: () => game.manifestAura(), p: () => openSheet(), i: () => openInventory(), b: () => { release(); openBestiary(game); },
  };
  ['z', 'x', 'c', 't'].forEach((k, i) => (act[k] = () => game.skill(i)));
  [0, 1, 2, 3, 4].forEach((i) => (act[String(i + 1)] = () => game.useItem(i)));
  addEventListener('keydown', (e) => {
    const open = document.querySelector<HTMLDialogElement>('dialog[open]'), key = e.key.toLowerCase();
    if (open && ((open.dataset.panel === 'sheet' && key === 'p') || (open.dataset.panel === 'inv' && key === 'i'))) { e.preventDefault(); open.close(); }
    if (document.querySelector('dialog')) return;
    if (e.target === chat) {
      const text = chat.value.trim();
      if (e.key === 'Enter' && text) {
        if (coop) net.send({ type: 'chat', text });
        log(`You: ${text}`, true); chat.value = '';
      }
      if (e.key === 'Enter' || e.key === 'Escape') chat.blur();
      return;
    }
    if (e.key === 'Enter') { e.preventDefault(); release(); chat.focus(); return; }
    const k = e.key.toLowerCase();
    if (k === ' ' || k.startsWith('arrow') || k === 'alt') e.preventDefault();
    keys.add(k);
    if (k === 'j') attackKey = true;
    if (!e.repeat) act[k]?.();
  }, { signal });
  addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); if (e.key.toLowerCase() === 'j') attackKey = false; }, { signal });
  const release = () => { keys.clear(); pad.clear(); attackKey = false; if (document.pointerLockElement) document.exitPointerLock(); cam.shiftLock = false; };
  addEventListener('blur', release, { signal });
  addEventListener('pagehide', () => persist(slot), { signal });
  const hold = (el: HTMLElement, down: () => void, up: () => void) => {
    el.addEventListener('pointerdown', (e) => { if (e.button === 0) down(); }, { signal });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((n) => el.addEventListener(n, up, { signal }));
  };
  const canvas = $<HTMLCanvasElement>('#bg'), g = canvas.getContext('2d')!;
  hold(canvas, () => (attackKey = true), () => (attackKey = false));
  let rdown: { x: number; y: number } | null = null; // a right-click without dragging is a feint
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 2) rdown = { x: e.clientX, y: e.clientY }; }, { signal });
  canvas.addEventListener('pointerup', (e) => { if (e.button === 2 && rdown && Math.hypot(e.clientX - rdown.x, e.clientY - rdown.y) < 5) game.feint(); rdown = null; }, { signal });
  hold($('#attack', app), () => (attackKey = true), () => (attackKey = false));
  app.querySelectorAll<HTMLElement>('[data-dir]').forEach((el) => hold(el, () => pad.set(el.dataset.dir!, el.dataset.dir!.split(',').map(Number)), () => pad.delete(el.dataset.dir!)));
  addEventListener('contextmenu', (e) => { e.preventDefault(); }, { signal });
  game.askGraduate = () => {
    release();
    const { dialog, body } = modal('Leave the tutorial?');
    body.innerHTML = `<p>You restart at level 1 with stats reset: 7 points plus 25% of your tutorial points to assign again, and one skill. Choose the skill, or close to stay.</p>${game.s.skillSlots.map((k, i) => (k ? `<button class="btn w-full" data-skill="${i}">${esc(k.name)}</button>` : '')).join('')}`;
    click(body, '[data-skill]', (el) => { dialog.close(); game.graduate(+el.dataset.skill!); game.travel('lannegar'); });
  };
  game.openQuests = (source) => { release(); openQuests(game, source); };
  game.openMini = (kind, node) => {
    release();
    if (kind === 'fishing') fishing(game); else if (kind === 'cooking') cooking(game); else if (kind === 'forge') forge(game); else if (node) mining(game, node);
  };
  game.openStation = (skill) => {
    release();
    const { body } = modal(skill);
    const draw = () => {
      const have = game.s.materials, recipes = CRAFTS[skill] ?? [];
      body.innerHTML = `<p class="text-sm">${Object.entries(have).filter(([, n]) => n > 0).map(([m, n]) => `${m} x${n}`).join(', ') || 'No materials yet.'}</p>${skill === 'Alchemist' ? '<button class="btn w-full" data-gather>Gather herbs</button>' : ''}${recipes.map((r, i) => `<button class="btn w-full" data-make="${i}" data-tip="${esc(tipFor(game, r.name))}" ${Object.entries(r.needs).every(([m, n]) => (have[m] ?? 0) >= n) ? '' : 'disabled'}>${r.name}<br><small>${Object.entries(r.needs).map(([m, n]) => `${n} ${m}`).join(', ')}</small></button>`).join('')}`;
      click(body, '[data-gather]', () => { game.gather(skill, 'Wild Herbs'); draw(); });
      click(body, '[data-make]', (el) => { game.craft(skill, recipes[+el.dataset.make!]); draw(); });
    };
    draw();
  };
  const ids: Record<string, string> = { manifest: 'v', inventory: 'i', bestiary: 'b', factions: 'g', journal: 'l', map: 'm', use: 'e', heal: 'h', crit: 'r', art: 'y', draw: 'q', fly: 'k', parry: 'f', dodge: 'alt', slock: 'control', jump: ' ' };
  Object.entries(ids).forEach(([id, k]) => click(app, `#${id}`, act[k]));
  [0, 1, 2, 3].forEach((i) => click(app, `#s${i}`, () => game.skill(i)));
  [0, 1, 2, 3, 4].forEach((i) => click(app, `#q${i}`, () => game.useItem(i)));
  click(app, '#quick', () => log(persist('quick') ? 'Quicksaved' : 'Could not save'));
  click(app, '#leave', () => { release(); persist(slot); stop.abort(); document.body.classList.remove('game'); dispatchEvent(new Event('resize')); exit(); });
  const chip = (name: string, label = name) => `<span class="chip" data-tip="${esc(tipFor(game, name))}">${esc(label)}</span>`;
  const row = (book: Record<string, Track>, k: string) => {
    const t = book[k] ?? { level: 0, xp: 0 }, link = LINK[k], need = masteryNeed(t.level);
    return `<div class="text-sm" data-tip="${esc(`${k}\nLevel ${t.level}, XP ${t.xp}/${need}\n${link ? `Every 2 levels: +1 bonus ${link}` : (k === 'Basic Strike' ? 'Each level: +2% damage' : 'Each level: +4% efficiency')}`)}">${esc(k)}${link ? ` (${link})` : ''}: Lv ${t.level}<progress class="w-full" max="${need}" value="${t.xp}"></progress></div>`;
  };
  const grid = 'grid grid-cols-2 sm:grid-cols-4 gap-2';
  const sheetHtml = () => {
    const s = game.s, c = CLASSES[s.mainClass], x = s.stats;
    const ready = s.xp >= xpForLevel(s.level) && (s.tutorialGraduated || s.level < 5);
    return `<section class="sheet-card text-center space-y-1">
      <h3 class="text-xl">${esc(s.name)}</h3><p>${esc(classTitle(s))}</p>
      <p><b>${esc(s.dranaAffinity ?? c.power)}</b>: ${esc(c.manifest)}</p>
      <p>Aura: ${{ none: 'None (unlocks at weapon mastery 50)', basic: 'Basic Aura', proper: 'Proper Aura' }[s.unlockedAura]}</p>
      <p>Talents: ${esc(s.talents.join(', ') || 'None')}</p>
      <p>Gold ${s.gold}, HP ${Math.ceil(s.currentHp)}/${x.health}, MP ${Math.floor(s.currentMp)}/${x.mana}, Stamina ${Math.floor(s.currentAura)}/${x.aura}</p>
      <div class="flex gap-2 justify-center flex-wrap">${ready ? '<button class="btn" id="up">Level up</button>' : ''}<button class="btn" id="log-open">Quest Journal (L)</button><button class="btn" id="to-inv">Inventory (I)</button></div></section>
    <section class="sheet-card space-y-1"><h3>Attributes</h3><p class="chip">Unspent stat points: ${s.skillPoints}</p>
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">${PRIMARY.map((k) => `<div class="flex items-center gap-2" data-tip="${esc(statTip(game, k))}"><b class="w-12">${k.toUpperCase()}</b><span class="flex-1">${x[k] - s.bonusStats[k]} + ${s.bonusStats[k]} = <b>${x[k]}</b></span><button class="btn" data-stat="${k}" aria-label="Add ${k}" ${s.skillPoints ? '' : 'disabled'}>+</button></div>`).join('')}</div></section>
    <section class="sheet-card space-y-1"><h3>Traits and titles</h3><div class="flex flex-wrap gap-1">${activeTraits(x).map((tr) => `<span class="chip" data-tip="${esc(`${tr.name}\nTier ${tr.tier}\n${traitNote(tr)}`)}">${esc(tr.name)}</span>`).join('') || 'Raise your stats to unlock traits.'}</div></section>
    <section class="sheet-card space-y-2"><h3>Life skills</h3><div class="${grid}">${LIFE_SKILLS.map((k) => row(s.lifeSkills, k)).join('')}</div>
      <h3>Weapon disciplines</h3><div class="${grid}">${DISCIPLINES.map((k) => row(s.weaponMastery, k)).join('')}</div>
      <h3>Combat techniques</h3><div class="${grid}">${[...TECHNIQUES, ...s.skillSlots.flatMap((k) => (k ? [k.name] : []))].map((k) => row(s.skillMastery, k)).join('')}</div></section>`;
  };
  const invHtml = () => {
    const s = game.s, eq = s.weapon, upg = (w: string) => s.weaponUpgrades[w] ?? 0, worn = s.equippedGear;
    const counts: Record<string, number> = {};
    s.inventory.forEach((n) => { if (gearDef(n)) counts[n] = (counts[n] ?? 0) + 1; });
    const doll = `<div class="doll"><svg viewBox="0 0 300 310" shape-rendering="crispEdges" aria-hidden="true"><g fill="#2a2347" stroke="#6b5a8e" stroke-width="2"><rect x="128" y="6" width="44" height="40"/><rect x="118" y="96" width="64" height="100"/><rect x="92" y="100" width="26" height="100"/><rect x="182" y="100" width="26" height="100"/><rect x="124" y="196" width="24" height="110"/><rect x="152" y="196" width="24" height="110"/></g></svg>${GEAR_SLOTS.map((k) => `<button class="slot${worn[k] ? ' filled' : ''}" style="left:${POS[k][0]}px;top:${POS[k][1]}px" data-unequip="${worn[k] ? k : ''}" data-tip="${esc(worn[k] ? tipFor(game, worn[k]!, k) : `${SLOT_NAME[k]}\nEmpty slot`)}"><small>${SLOT_NAME[k]}</small>${worn[k] ? esc(worn[k]!) : ''}</button>`).join('')}</div>`;
    const owned = Object.entries(counts).map(([n, c]) => {
      const slots = KIND_SLOTS[gearDef(n)!.kind];
      return `<div class="flex flex-wrap items-center gap-1" data-tip="${esc(tipFor(game, n))}"><span class="flex-1">${esc(n)}${c > 1 ? ` x${c}` : ''}</span>${slots.map((k) => `<button class="btn" data-gear="${esc(n)}" data-slot="${k}" ${worn[k] === n ? 'disabled' : ''}>${slots.length === 1 ? 'Equip' : SHORT[k]}</button>`).join('')}</div>`;
    }).join('') || 'No gear yet';
    return `<section class="sheet-card flex flex-wrap items-center justify-between gap-2"><span>Gold ${s.gold}</span>
      <span data-tip="${esc(tipFor(game, eq ?? ''))}">Equipped: <b>${esc(eq ?? 'Unarmed')}</b> <span class="chip">${eq ? `+${upg(eq)}` : 'Unarmed'}</span></span><button class="btn" id="to-sheet">Character Sheet (P)</button></section>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <section class="sheet-card space-y-2"><h3>Active loadout and weapons</h3>
        <button class="btn" data-equip="" ${eq ? '' : 'disabled'}>Unequip (Unarmed)</button>
        <div class="grid gap-1">${s.inventory.filter(isWeapon).map((w) => `<div class="flex items-center gap-2" data-tip="${esc(tipFor(game, w))}"><span class="flex-1">${esc(w)} <span class="chip">+${upg(w)}</span></span><button class="btn" data-equip="${esc(w)}" ${w === eq ? 'disabled' : ''}>${w === eq ? 'Equipped' : 'Equip'}</button></div>`).join('') || 'No weapons yet'}</div></section>
      <section class="sheet-card space-y-2"><h3>Consumables</h3><div class="grid gap-1">${s.quickSlots.map((q, i) => (q && q.qty ? `<div class="flex items-center gap-2" data-tip="${esc(tipFor(game, q.name))}"><span class="flex-1">${esc(q.name)} x${q.qty}</span><button class="btn" data-use="${i}">Use</button></div>` : '')).join('') || 'None'}</div></section>
      <section class="sheet-card md:col-span-2 space-y-2"><h3>Equipment</h3><div class="flex flex-wrap gap-4 justify-center">${doll}
        <div class="flex-1 min-w-[14rem] space-y-1"><h3>Owned gear</h3>${owned}<div class="flex flex-wrap gap-1">${s.inventory.filter((i) => !isWeapon(i) && !gearDef(i)).map((i) => chip(i)).join('')}</div></div></div></section>
      <section class="sheet-card md:col-span-2 space-y-2"><h3>Materials</h3><div class="flex flex-wrap gap-1">${Object.entries(s.materials).filter(([, n]) => n > 0).map(([m, n]) => chip(m, `${m} x${n}`)).join('') || 'None'}</div></section></div>`;
  };
  const openPanel = (id: string, title: string, html: () => string, wire: (body: HTMLElement, dialog: HTMLDialogElement, render: () => void) => void) => {
    release();
    const { dialog, body } = modal(title);
    dialog.classList.add('max-w-4xl', 'wide'); dialog.dataset.panel = id;
    const render = () => { body.innerHTML = html(); wire(body, dialog, render); };
    render();
  };
  const openSheet = () => openPanel('sheet', 'Character Sheet (P)', sheetHtml, (body, dialog, render) => {
    click(body, '#up', () => { game.levelUp(); render(); });
    click(body, '#log-open', () => { dialog.close(); openQuests(game); });
    click(body, '#to-inv', () => { dialog.close(); openInventory(); });
    click(body, '[data-stat]', (el) => { game.spend(el.dataset.stat as Stat); render(); });
  });
  const openInventory = () => openPanel('inv', 'Inventory and Equipment (I)', invHtml, (body, dialog, render) => {
    click(body, '#to-sheet', () => { dialog.close(); openSheet(); });
    click(body, '[data-equip]', (el) => { game.equip(el.dataset.equip || null); render(); });
    click(body, '[data-gear]', (el) => { game.equipGear(el.dataset.gear!, el.dataset.slot as GearSlot); render(); });
    click(body, '[data-unequip]', (el) => { if (el.dataset.unequip) { game.unequipGear(el.dataset.unequip as GearSlot); render(); } });
    click(body, '[data-use]', (el) => { game.useItem(+el.dataset.use!); render(); });
  });
  click(app, '#portrait', openSheet);
  const set = (id: string, text: string) => { const el = $(`#${id}`, app); if (el.textContent !== text) el.textContent = text; };
  let sent = 0;
  let last = performance.now();
  const frame = (now: number) => {
    if (signal.aborted) return;
    const gap = now - last;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    const on = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
    const touch = [...pad.values()];
    game.input.x = Math.sign(on('d', 'arrowright') - on('a', 'arrowleft') + touch.reduce((n, v) => n + v[0], 0));
    game.input.y = Math.sign(on('s', 'arrowdown') - on('w', 'arrowup') + touch.reduce((n, v) => n + v[1], 0));
    game.input.attack = attackKey;
    game.input.sprint = keys.has('shift');
    if (document.querySelector('dialog')) for (const k in game.s.zoneTimers) game.s.zoneTimers[k] += gap; // paused
    else game.update(dt);
    canvas.width = innerWidth; canvas.height = innerHeight; g.imageSmoothingEnabled = false;
    game.peers = (coop && net.room?.players.filter((p) => p.id !== net.id && p.zoneId === game.s.currentZoneId)) || [];
    if (coop && now - sent >= 66) {
      sent = now;
      net.send({ type: 'state', state: toState(game.s, { attacking: attackKey }) });
    }
    game.draw(g, canvas.width, canvas.height);
    drawMinimap(game, $<HTMLCanvasElement>('#minimap', app));
    const s = game.s;
    const values = { hp: s.currentHp / s.stats.health, mp: s.currentMp / s.stats.mana, aura: s.currentAura / s.stats.aura, xp: s.xp / xpForLevel(s.level) };
    Object.entries(values).forEach(([id, v]) => ($(`#${id}`, app).style.width = `${Math.max(0, Math.min(1, v)) * 100}%`));
    set('who', `${s.name}, ${classTitle(s)}`);
    const c = s.companionState;
    set('pal', c && s.activeCompanionId ? `${COMPANIONS[s.activeCompanionId].name}, level ${c.level}, HP ${Math.ceil(c.hp)}/${c.maxHp}${c.hp ? '' : ' (down: rest)'}` : 'No Permanent Companion');
    const m = Math.floor(s.inGameMinutes) % 720;
    set('clock', `${game.zone.name}, ${Math.floor(m / 60) || 12}:${String(m % 60).padStart(2, '0')}`);
    set('nums', `Gold ${s.gold}, HP ${Math.ceil(s.currentHp)}, MP ${Math.floor(s.currentMp)}, Stamina ${Math.floor(s.currentAura)}`);
    s.skillSlots.forEach((k, i) => set(`s${i}`, k ? `${k.name} ${k.remainingCooldownMs ? Math.ceil(k.remainingCooldownMs / 1000) + 's' : `(${'ZXCT'[i]})`}` : 'Empty'));
    s.quickSlots.forEach((q, i) => {
      set(`q${i}`, q ? `${q.name.split(' ')[1]} ${q.qty}` : String(i + 1));
      const el = $(`#q${i}`, app), t = q ? tipFor(game, q.name) : 'Empty quick slot';
      if (el.dataset.tip !== t) el.dataset.tip = t;
    });
    set('use', game.context() ? `${game.context()} (E)` : 'Interact');
    set('heal', `Recover (H) ${s.recoveryCharges}/${s.maxRecoveryCharges}`);
    const wpn = s.weapon ?? '', wd = disciplineOf(wpn), wart = artOf(wpn);
    set('crit', game.critCd > 0 ? `${CRIT[wd]} ${Math.ceil(game.critCd)}s` : `${CRIT[wd]} (R)`);
    set('art', wart ? (game.artCd > 0 ? `${wart[0]} ${Math.ceil(game.artCd)}s` : `Weapon Art: ${wart[0]} (Y)`) : 'Weapon Art (Y): none');
    set('draw', game.weaponDrawn ? 'Sheathe (Q)' : 'Draw (Q)');
    $('#slock', app).setAttribute('aria-pressed', String(cam.shiftLock));
    const bf = game.bossFight, bossEl = $('#boss', app), dmgEl = $('#dmg', app);
    if (bf && bf.f.hp > 0) { // boss bar and damage leaderboard
      bossEl.hidden = false; dmgEl.hidden = false;
      const max = bf.f.max ?? bf.f.hp;
      set('bossname', `${bf.f.name} Lv. ${game.zone.tier * 10 + 5}`); set('bossnums', `${Math.ceil(bf.f.hp)} / ${Math.ceil(max)}`);
      $('#bossfill', app).style.width = `${Math.max(0, bf.f.hp / max) * 100}%`;
      dmgEl.innerHTML = `<b>Damage</b>${Object.entries(bf.dmg).sort((a, b) => b[1] - a[1]).map(([n, d]) => `<div>${esc(n)}: ${Math.round(d)} (${((d / max) * 100).toFixed(1)}%)</div>`).join('')}<small>Resets in ${Math.max(0, Math.ceil(30 - (game.clock - bf.last)))}s</small>`;
    } else { bossEl.hidden = true; dmgEl.hidden = true; }
    const aura = s.unlockedAura === 'none' ? 'Locked (Req: Lv.50 Weapon Mastery)' : `Manifest ${s.unlockedAura === 'basic' ? 'Basic' : 'Proper'} Aura (V)`;
    set('manifest', game.auraActive > 0 ? `Aura ${Math.ceil(game.auraActive)}s` : game.auraCd > 0 && s.unlockedAura !== 'none' ? `Aura recovering ${Math.ceil(game.auraCd)}s` : aura);
    const art = CLASSES[s.mainClass].dash;
    set('fly', game.dashCd > 0 ? `${art} ${Math.ceil(game.dashCd)}s` : `${art} (K)`);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
