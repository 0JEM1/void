import { CLASSES, PRIMARY, STAT_TIP, classBonus, classTitle, disciplineOf, hasAffinity, isWeapon, weaponPower, weaponStat, xpForLevel } from '../data/creationData';
import { Game } from '../game/engine';
import { getSave, getSettings, writeSave } from '../services/storage';
import type { Primary, SlotId, Stat, Track } from '../types/game';
import { CRAFTS, DISCIPLINES, LIFE_SKILLS, TECHNIQUES, masteryNeed } from '../systems/masterySystem';
import { $, click, esc, modal } from './dom';
import { sheet } from './load';
import { net, toState } from '../services/network';
import { openWorldMap } from './worldMapModal';
import { openQuests } from './questModal';
import { drawMinimap } from '../game/render';
import { openFactions } from './factionModal';
import { openBestiary } from './bestiaryModal';
import { COMPANIONS } from '../data/factions';

const LINK: Record<string, string> = {
  Cook: 'WIS', Woodcutter: 'STR', Angler: 'LCK', Tailor: 'AGI', Miner: 'CON', Alchemist: 'INT', Carpenter: 'STR', Blacksmith: 'STR',
  Swordsmanship: 'STR', 'Heavy Arms': 'STR', Polearms: 'STR', Daggers: 'AGI', Archery: 'AGI', Unarmed: 'AGI', Spellcraft: 'INT', 'Parry & Deflect': 'CON', 'Evasive Step': 'AGI',
};
const GEAR_TIPS: [string, string][] = [['Traveler Cloak', '+1 AGI and +1 CON while you own it'], ['Wooden Shield', '+2 CON while you own it'], ['Guard Cloak', '+15 max HP'], ['Relic Blade', '+4 STR'], ['Relic Mail', '+30 max HP'], ['Dragonscale Aegis', '+40 max HP'], ['Voidsteel Blade', '+6 STR']];
const ITEM_TIPS: Record<string, string> = {
  'Health Potion': 'Restores 50 HP', 'Mana Pill': 'Restores 50 MP', 'Qi Stone': 'Restores 30 Stamina', 'Drana Stabilizer': 'Restores 30 MP and 30 Stamina',
  'Spiced Fish': 'Restores 40 HP and 10 MP', 'Trail Ration': 'Restores 15 HP and 30 Stamina',
  Timber: 'Woodcutter. Used by Carpenter, Blacksmith and Tailor', 'Iron Ore': 'Miner. Used by Blacksmith', 'Fresh Fish': 'Angler. Cooked at a campfire', 'Wild Herbs': 'Herb stations. Used by Alchemist and Cook',
  'Flax Cloth': 'Sometimes found with herbs. Used by Tailor', 'Goblin Ear': 'Monster drop. Brews a Health Potion', 'Iron Scrap': 'Monster drop. Makes Qi Stones and weapon upgrades',
  'Beast Hide': 'Monster drop', 'Spirit Ash': 'Monster drop. Used for Drana Stabilizers', 'Rune Fragment': 'Monster drop. Brews Mana Pills', 'Dragon Scale': 'Dragon and boss drop. Forges the Dragonscale Aegis', 'Void Core': 'Boss drop. Forges the Voidsteel Blade',
};
function weaponTip(g: Game, w: string) {
  const s = g.s, upg = s.weaponUpgrades[w] ?? 0, d = disciplineOf(w), stat = weaponStat(w), match = !!w && hasAffinity(s.mainClass, w);
  const lvl = (s.weaponMastery[d]?.level ?? 0) + (s.skillMastery['Basic Strike']?.level ?? 0);
  const base = (w ? s.stats[stat] * weaponPower(w) * (1 + 0.15 * upg) : s.stats.str + s.stats.agi * 0.5) * (1 + 0.02 * lvl) * (match ? 1.25 : 1);
  const aura = s.stats.int * 0.75 + s.stats.wis * 0.75, ranged = d === 'Archery' || /Wand|Magic Staff/.test(w);
  return [w ? `${w} +${upg}` : 'Unarmed', `Discipline: ${d}`,
    `Damage per hit: ${base.toFixed(1)}${g.auraActive > 0 ? ` + ${aura.toFixed(1)} Aura = ${(base + aura).toFixed(1)}` : ` (${(base + aura).toFixed(1)} with Aura)`}`,
    w ? `Scales with ${stat.toUpperCase()} x${weaponPower(w)}, upgrade +${upg} (+${upg * 15}% damage)` : 'Unarmed: scales with STR + 0.5x AGI',
    `Mastery level ${lvl}: +${lvl * 2}% damage`, w ? (match ? 'Class Affinity: +25% damage' : 'Off-affinity: 100% stat scaling') : 'Unarmed trains the Unarmed discipline',
    ranged ? (d === 'Archery' ? 'Ranged. +10% critical chance' : 'Ranged spell attack') : 'Melee'].join('\n');
}
function tipFor(g: Game, name: string) {
  if (!name || isWeapon(name)) return weaponTip(g, name);
  const gear = GEAR_TIPS.find(([k]) => name.endsWith(k));
  if (gear) return `${name}\nGear\n${gear[1]}`;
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
  <div class="hud top-2 right-2 w-48 text-right"><canvas id="minimap" width="148" height="148" aria-label="Minimap"></canvas><div id="clock"></div>${coop && net.room ? btn('room', `Room ${esc(net.room.code)} (copy)`) : ''}</div>
  <div class="hud center"><div id="log" class="log" ${settings.combatLog ? '' : 'hidden'}></div><input id="chat" maxlength="120" placeholder="Press Enter to chat"></div>
  <div class="hud bottom-2 inset-x-2 flex flex-wrap items-end justify-between gap-2">
    <div class="grid grid-cols-3 gap-1">${btn('inventory', 'Inventory (I)')} ${btn('bestiary', 'Bestiary (B)')} ${btn('factions', 'Factions (G)')} ${btn('journal', 'Journal (L)')} ${btn('map', 'Map (M)')} ${btn('quick', 'Quicksave')} ${btn('leave', 'Menu')}</div>
    <div class="grid grid-cols-3 gap-1" ${settings.dpad ? '' : 'hidden'}>${dirs.map(([x, y, l]) => (l ? `<button class="btn hold" data-dir="${x},${y}">${l}</button>` : '<span></span>')).join('')}</div>
    <div class="mx-auto space-y-1"><div class="flex gap-1">${[0, 1, 2, 3].map((i) => btn(`s${i}`)).join('')}</div><div class="flex gap-1">${[0, 1, 2, 3, 4].map((i) => btn(`q${i}`)).join('')}</div></div>
    <div class="grid grid-cols-2 gap-1">${btn('use')}${btn('heal')}${btn('fly')}${btn('parry', 'Parry (K)')}${btn('dodge', 'Dodge')}<button class="btn col-span-2" id="manifest"></button><button class="btn hold col-span-2" id="attack">Hold to attack (J)</button></div></div>`;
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
    ' ': () => game.dodge(), k: () => game.parry(), f: () => game.dashArt(), e: () => game.interact(), r: () => game.recover(), m: () => { release(); openWorldMap(game); }, l: () => { release(); openQuests(game); }, g: () => { release(); openFactions(game); }, v: () => game.manifestAura(), p: () => openSheet(), i: () => openInventory(), b: () => { release(); openBestiary(game); },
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
    if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
    keys.add(k);
    if (k === 'j') attackKey = true;
    if (!e.repeat) act[k]?.();
  }, { signal });
  addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); if (e.key.toLowerCase() === 'j') attackKey = false; }, { signal });
  const release = () => { keys.clear(); pad.clear(); attackKey = false; };
  addEventListener('blur', release, { signal });
  addEventListener('pagehide', () => persist(slot), { signal });
  const hold = (el: HTMLElement, down: () => void, up: () => void) => {
    el.addEventListener('pointerdown', (e) => { if (e.button === 0) down(); }, { signal });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((n) => el.addEventListener(n, up, { signal }));
  };
  const canvas = $<HTMLCanvasElement>('#bg'), g = canvas.getContext('2d')!;
  hold(canvas, () => (attackKey = true), () => (attackKey = false));
  hold($('#attack', app), () => (attackKey = true), () => (attackKey = false));
  app.querySelectorAll<HTMLElement>('[data-dir]').forEach((el) => hold(el, () => pad.set(el.dataset.dir!, el.dataset.dir!.split(',').map(Number)), () => pad.delete(el.dataset.dir!)));
  addEventListener('contextmenu', (e) => { e.preventDefault(); if (e.target === canvas) game.parry(); }, { signal });
  game.askGraduate = () => {
    release();
    const { dialog, body } = modal('Leave the tutorial?');
    body.innerHTML = `<p>You restart at level 1 with stats reset: 7 points plus 25% of your tutorial points to assign again, and one skill. Choose the skill, or close to stay.</p>${game.s.skillSlots.map((k, i) => (k ? `<button class="btn w-full" data-skill="${i}">${esc(k.name)}</button>` : '')).join('')}`;
    click(body, '[data-skill]', (el) => { dialog.close(); game.graduate(+el.dataset.skill!); game.travel('lannegar'); });
  };
  game.openQuests = (source) => { release(); openQuests(game, source); };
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
  const ids: Record<string, string> = { manifest: 'v', inventory: 'i', bestiary: 'b', factions: 'g', journal: 'l', map: 'm', use: 'e', heal: 'r', fly: 'f', parry: 'k', dodge: ' ' };
  Object.entries(ids).forEach(([id, k]) => click(app, `#${id}`, act[k]));
  [0, 1, 2, 3].forEach((i) => click(app, `#s${i}`, () => game.skill(i)));
  [0, 1, 2, 3, 4].forEach((i) => click(app, `#q${i}`, () => game.useItem(i)));
  click(app, '#quick', () => log(persist('quick') ? 'Quicksaved' : 'Could not save'));
  click(app, '#leave', () => { persist(slot); stop.abort(); document.body.classList.remove('game'); dispatchEvent(new Event('resize')); exit(); });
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
    <section class="sheet-card space-y-2"><h3>Life skills</h3><div class="${grid}">${LIFE_SKILLS.map((k) => row(s.lifeSkills, k)).join('')}</div>
      <h3>Weapon disciplines</h3><div class="${grid}">${DISCIPLINES.map((k) => row(s.weaponMastery, k)).join('')}</div>
      <h3>Combat techniques</h3><div class="${grid}">${[...TECHNIQUES, ...s.skillSlots.flatMap((k) => (k ? [k.name] : []))].map((k) => row(s.skillMastery, k)).join('')}</div></section>`;
  };
  const invHtml = () => {
    const s = game.s, eq = s.weapon, upg = (w: string) => s.weaponUpgrades[w] ?? 0;
    return `<section class="sheet-card flex flex-wrap items-center justify-between gap-2"><span>Gold ${s.gold}</span>
      <span data-tip="${esc(tipFor(game, eq ?? ''))}">Equipped: <b>${esc(eq ?? 'Unarmed')}</b> <span class="chip">${eq ? `+${upg(eq)}` : 'Unarmed'}</span></span><button class="btn" id="to-sheet">Character Sheet (P)</button></section>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <section class="sheet-card space-y-2"><h3>Active loadout and weapons</h3>
        <button class="btn" data-equip="" ${eq ? '' : 'disabled'}>Unequip (Unarmed)</button>
        <div class="grid gap-1">${s.inventory.filter(isWeapon).map((w) => `<div class="flex items-center gap-2" data-tip="${esc(tipFor(game, w))}"><span class="flex-1">${esc(w)} <span class="chip">+${upg(w)}</span></span><button class="btn" data-equip="${esc(w)}" ${w === eq ? 'disabled' : ''}>${w === eq ? 'Equipped' : 'Equip'}</button></div>`).join('') || 'No weapons yet'}</div></section>
      <section class="sheet-card space-y-2"><h3>Gear and armor</h3><div class="flex flex-wrap gap-1">${s.inventory.filter((i) => !isWeapon(i)).map((i) => chip(i)).join('') || 'None'}</div><p class="text-sm opacity-70">More gear slots will appear here.</p></section>
      <section class="sheet-card space-y-2"><h3>Consumables</h3><div class="grid gap-1">${s.quickSlots.map((q, i) => (q && q.qty ? `<div class="flex items-center gap-2" data-tip="${esc(tipFor(game, q.name))}"><span class="flex-1">${esc(q.name)} x${q.qty}</span><button class="btn" data-use="${i}">Use</button></div>` : '')).join('') || 'None'}</div></section>
      <section class="sheet-card space-y-2"><h3>Materials</h3><div class="flex flex-wrap gap-1">${Object.entries(s.materials).filter(([, n]) => n > 0).map(([m, n]) => chip(m, `${m} x${n}`)).join('') || 'None'}</div></section></div>`;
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
    set('heal', `Recover ${s.recoveryCharges}/${s.maxRecoveryCharges}`);
    const aura = s.unlockedAura === 'none' ? 'Locked (Req: Lv.50 Weapon Mastery)' : `Manifest ${s.unlockedAura === 'basic' ? 'Basic' : 'Proper'} Aura (V)`;
    set('manifest', game.auraActive > 0 ? `Aura ${Math.ceil(game.auraActive)}s` : game.auraCd > 0 && s.unlockedAura !== 'none' ? `Aura recovering ${Math.ceil(game.auraCd)}s` : aura);
    const art = CLASSES[s.mainClass].dash;
    set('fly', game.dashCd > 0 ? `${art} ${Math.ceil(game.dashCd)}s` : `${art} (F)`);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
