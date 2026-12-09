import { CLASSES, PRIMARY, STAT_TIP, classTitle, isWeapon, xpForLevel } from '../data/creationData';
import { Game } from '../game/engine';
import { getSave, getSettings, writeSave } from '../services/storage';
import type { SlotId, Stat } from '../types/game';
import { CRAFTS, DISCIPLINES, LIFE_SKILLS, TECHNIQUES, masteryRows } from '../systems/masterySystem';
import { $, click, esc, modal } from './dom';
import { sheet } from './load';
import { net, toState } from '../services/network';
import { openWorldMap } from './worldMapModal';
import { openQuests } from './questModal';
import { drawMinimap } from '../game/render';
import { openFactions } from './factionModal';
import { openBestiary } from './bestiaryModal';
import { COMPANIONS } from '../data/factions';

export function startGame(app: HTMLElement, slot: SlotId, exit: () => void, coop = false) {
  const save = getSave(slot);
  if (!save) return exit();
  const settings = getSettings();
  const btn = (id: string, label = '') => `<button class="btn" id="${id}">${label}</button>`;
  const dirs = [[-1, -1, 'W'], [0, -1, 'NW'], [1, -1, 'N'], [-1, 0, 'SW'], [0, 0, ''], [1, 0, 'NE'], [-1, 1, 'S'], [0, 1, 'SE'], [1, 1, 'E']];
  document.body.classList.add('game');
  app.innerHTML = `<div class="hud top-2 left-2 w-52 text-left">
    <button class="btn w-full text-left" id="portrait"><span id="who"></span>${['hp', 'mp', 'aura', 'xp'].map((b) => `<span class="bar"><i id="${b}"></i></span>`).join('')}<small id="nums"></small></button>
    <div class="panel text-sm" id="pal">No Permanent Companion</div></div>
  <div class="hud top-2 right-2 w-48 text-right"><canvas id="minimap" width="148" height="148" aria-label="Minimap"></canvas><div id="clock"></div>${coop && net.room ? btn('room', `Room ${esc(net.room.code)} (copy)`) : ''}</div>
  <div class="hud center"><div id="log" class="log" ${settings.combatLog ? '' : 'hidden'}></div><input id="chat" maxlength="120" placeholder="Press Enter to chat"></div>
  <div class="hud bottom-2 inset-x-2 flex flex-wrap items-end justify-between gap-2">
    <div class="grid grid-cols-3 gap-1">${btn('bestiary', 'Bestiary (B)')} ${btn('factions', 'Factions (G)')} ${btn('journal', 'Journal (L)')} ${btn('map', 'Map (M)')} ${btn('quick', 'Quicksave')} ${btn('leave', 'Menu')}</div>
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
    ' ': () => game.dodge(), k: () => game.parry(), f: () => game.dashArt(), e: () => game.interact(), r: () => game.recover(), m: () => { release(); openWorldMap(game); }, l: () => { release(); openQuests(game); }, g: () => { release(); openFactions(game); }, v: () => game.manifestAura(), b: () => { release(); openBestiary(game); },
  };
  ['z', 'x', 'c', 't'].forEach((k, i) => (act[k] = () => game.skill(i)));
  [0, 1, 2, 3, 4].forEach((i) => (act[String(i + 1)] = () => game.useItem(i)));
  addEventListener('keydown', (e) => {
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
      body.innerHTML = `<p class="text-sm">${Object.entries(have).filter(([, n]) => n > 0).map(([m, n]) => `${m} x${n}`).join(', ') || 'No materials yet.'}</p>${skill === 'Alchemist' ? '<button class="btn w-full" data-gather>Gather herbs</button>' : ''}${recipes.map((r, i) => `<button class="btn w-full" data-make="${i}" ${Object.entries(r.needs).every(([m, n]) => (have[m] ?? 0) >= n) ? '' : 'disabled'}>${r.name}<br><small>${Object.entries(r.needs).map(([m, n]) => `${n} ${m}`).join(', ')}</small></button>`).join('')}`;
      click(body, '[data-gather]', () => { game.gather(skill, 'Wild Herbs'); draw(); });
      click(body, '[data-make]', (el) => { game.craft(skill, recipes[+el.dataset.make!]); draw(); });
    };
    draw();
  };
  const ids: Record<string, string> = { manifest: 'v', bestiary: 'b', factions: 'g', journal: 'l', map: 'm', use: 'e', heal: 'r', fly: 'f', parry: 'k', dodge: ' ' };
  Object.entries(ids).forEach(([id, k]) => click(app, `#${id}`, act[k]));
  [0, 1, 2, 3].forEach((i) => click(app, `#s${i}`, () => game.skill(i)));
  [0, 1, 2, 3, 4].forEach((i) => click(app, `#q${i}`, () => game.useItem(i)));
  click(app, '#quick', () => log(persist('quick') ? 'Quicksaved' : 'Could not save'));
  click(app, '#leave', () => { persist(slot); stop.abort(); document.body.classList.remove('game'); dispatchEvent(new Event('resize')); exit(); });
  click(app, '#portrait', () => {
    release();
    const { dialog, body } = modal('Character sheet');
    const ready = game.s.xp >= xpForLevel(game.s.level);
    body.innerHTML = `${sheet(game.s)}<p>Inventory: ${esc(game.s.inventory.join(', '))}</p>${ready ? '<button class="btn" id="up">Level up</button>' : ''}<p>Gold: ${game.s.gold}</p><button class="btn" id="log-open">Quest journal</button>`;
    click(body, '#up', () => { game.levelUp(); dialog.close(); });
    const extra = document.createElement('div');
    body.append(extra);
    const draw = () => {
      const s = game.s;
      extra.innerHTML = `<h3>Stat points: ${s.skillPoints}</h3>${PRIMARY.map((k) => `<p title="${STAT_TIP[k]}">${k.toUpperCase()}: ${s.stats[k] - s.bonusStats[k]} base + ${s.bonusStats[k]} bonus = ${s.stats[k]} <button class="btn" data-stat="${k}" aria-label="Add ${k}" ${s.skillPoints ? '' : 'disabled'}>+</button></p>`).join('')}
      <h3>Weapon: ${esc(s.weapon ?? 'Unarmed')}</h3><button class="btn" data-equip="">Unequip (Unarmed)</button>${s.inventory.filter(isWeapon).map((w) => `<button class="btn" data-equip="${esc(w)}">Equip ${esc(w)}</button>`).join('')}
      <h3>Life skills</h3>${masteryRows(s.lifeSkills, LIFE_SKILLS)}<h3>Weapon disciplines</h3>${masteryRows(s.weaponMastery, DISCIPLINES)}
      <h3>Combat techniques</h3>${masteryRows(s.skillMastery, [...TECHNIQUES, ...s.skillSlots.flatMap((k) => (k ? [k.name] : []))])}`;
      click(extra, '[data-equip]', (el) => { game.equip(el.dataset.equip || null); draw(); });
      click(extra, '[data-stat]', (el) => { game.spend(el.dataset.stat as Stat); draw(); });
    };
    draw();
    click(body, '#log-open', () => { dialog.close(); openQuests(game); });
  });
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
    s.quickSlots.forEach((q, i) => set(`q${i}`, q ? `${q.name.split(' ')[1]} ${q.qty}` : String(i + 1)));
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
