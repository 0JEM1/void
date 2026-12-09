import { CLASSES, ELEMENTS, PRIMARY, TALENTS, STAT_TIP, classBonus, computeStats } from '../data/creationData';
import { getProfile, getSave, writeSave } from '../services/storage';
import { SLOTS, type MainClass, type NewSave, type Primary, type SlotId } from '../types/game';
import { click, esc } from './dom';
import { sheet } from './load';
const any = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const POINTS = 7; // 6 free + 1 Human versatility
export function showCharacterCreation(app: HTMLElement, back: () => void, play: (id: SlotId) => void) {
  let step = 1, name = getProfile().displayName, mainClass: MainClass = 'Warrior', slot: SlotId = 'slot1', note = '', confirm = false, wild = '';
  let picked: string[] = [];
  const element = any(ELEMENTS);
  const spent: Record<Primary, number> = { str: 0, agi: 0, con: 0, int: 0, wis: 0, lck: 0 };
  const left = () => POINTS - PRIMARY.reduce((n, k) => n + spent[k], 0);
  const opt = (k: string, v: string, on: boolean, label = v, off = false) => `<button class="btn" data-k="${k}:${v}" aria-pressed="${on}" ${off ? 'disabled' : ''}>${label}</button>`;
  function draw() {
    const cls = CLASSES[mainClass], bonus = classBonus(mainClass);
    const all = Object.values(TALENTS).flatMap((p) => Object.keys(p)), own = Object.keys(TALENTS[mainClass]);
    picked = picked.filter((p) => own.includes(p));
    if (picked.includes(wild)) wild = '';
    const bonusText = PRIMARY.filter((k) => bonus[k]).map((k) => `+${bonus[k]} ${k.toUpperCase()}`).join(', ');
    const page = step === 1
      ? `<div class="flex gap-2"><input id="hero" maxlength="16" placeholder="Character name" value="${esc(name)}">${opt('random', '', false, 'Randomize')}</div>
        <div class="grid grid-cols-3 gap-2 text-center">${(Object.keys(CLASSES) as MainClass[]).map((c) => opt('class', c, c === mainClass, `<svg viewBox="0 0 24 24" class="w-14 h-14 mx-auto" fill="none" stroke="${CLASSES[c].color}" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">${CLASSES[c].icon}</svg>${c}`)).join('')}</div>
        <p>Subclasses earned later: ${cls.subclasses.join(', ')}</p><p><b>Class Power: ${esc(cls.power)}</b><br>${cls.manifest}<br>Class bonus: ${bonusText}</p>`
      : `<h2>Choose 2 ${mainClass} talents and 1 wildcard</h2>
        <div class="grid grid-cols-2 gap-2">${Object.entries(TALENTS[mainClass]).map(([t, e]) => opt('talent', t, picked.includes(t), `${t}<br><small>${e}</small>`)).join('')}</div>
        <label class="block">Wildcard <select id="wild" class="btn"><option value="">Choose one</option>${all.filter((t) => !picked.includes(t)).map((t) => `<option ${t === wild ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <h2>Stat points left: ${left()} (unspent points are kept)</h2>
        ${PRIMARY.map((k) => `<div class="flex items-center gap-2"><span class="flex-1" title="${STAT_TIP[k]}">${k.toUpperCase()}: ${10 + spent[k]} + ${bonus[k]} = ${10 + spent[k] + bonus[k]}</span>${opt('sub', k, false, '−', !spent[k])}${opt('add', k, false, '+', !left())}</div>`).join('')}
        <label class="block">Save to <select id="slot" class="btn">${SLOTS.map((s) => `<option value="${s}" ${s === slot ? 'selected' : ''}>${s === 'quick' ? 'Quicksave' : `Slot ${s.slice(-1)}`} (${esc(getSave(s)?.name ?? 'empty')})</option>`).join('')}</select></label>
        ${opt('forge', '', false, confirm ? 'Overwrite this save' : 'FORGE VESSEL &amp; ENTER A FOREST ROAD')}`;
    app.innerHTML = `<h1 class="text-3xl">Forge your vessel</h1><div class="flex gap-2">${['Class', 'Talents and stats'].map((l, i) => opt('step', String(i + 1), step === i + 1, l)).join('')}</div>
    <div class="panel w-full max-w-3xl space-y-3 text-left">${page}</div><p role="status">${note}</p>
    <div class="flex gap-2">${opt('back', '', false, 'Main menu')}${step === 1 ? opt('step', '2', false, 'Next') : ''}</div>`;
    click(app, '[data-k]', (el) => {
      const [k, v] = el.dataset.k!.split(':');
      note = '';
      if (k !== 'forge') confirm = false;
      if (k === 'back') return back();
      if (k === 'step') step = +v;
      if (k === 'random') name = any(['Ka', 'Mi', 'Ren', 'Ash', 'Ly', 'Zhao']) + any(['el', 'ra', 'jin', 'wyn', 'ko', 'thas']);
      if (k === 'class') mainClass = v as MainClass;
      if (k === 'add') spent[v as Primary]++;
      if (k === 'sub') spent[v as Primary]--;
      if (k === 'talent') {
        if (picked.includes(v)) picked = picked.filter((p) => p !== v);
        else if (picked.length < 2) picked.push(v);
        else note = 'Two class talents is the limit. Remove one first.';
      }
      if (k === 'forge') {
        if (!name.trim()) note = 'Enter a character name on the Class tab.';
        else if (picked.length !== 2 || !wild) note = 'Choose 2 class talents and 1 wildcard.';
        else if (getSave(slot) && !confirm) confirm = true;
        else return forge();
      }
      draw();
    });
    const input = app.querySelector<HTMLInputElement>('#hero');
    if (input) input.oninput = () => { name = input.value; };
    app.querySelectorAll('select').forEach((s) => (s.onchange = () => {
      if (s.id === 'wild') wild = s.value; else slot = s.value as SlotId;
      confirm = false;
      draw();
    }));
  }
  function forge() {
    const stats = computeStats(mainClass);
    for (const k of PRIMARY) stats[k] += spent[k];
    stats.health += spent.con * 8; stats.aura += spent.con * 4; stats.mana += spent.int * 6;
    const data: NewSave = {
      name: name.trim(), race: 'Human', mainClass, subClass: null, unlockedHiddenClasses: [], level: 1, xp: 0, continent: 'Tutorial: A Forest Road',
      timestamp: Date.now(), stats, bonusStats: classBonus(mainClass), dranaAffinity: CLASSES[mainClass].power,
      elementalBranch: mainClass === 'Mage' ? element : null, weapon: null, talents: [...picked, wild], flowingMana: stats.mana, hardenedMana: stats.aura, skillPoints: left(),
    };
    if (!writeSave(slot, data)) { note = 'Could not save. Allow site storage and try again.'; return draw(); }
    app.innerHTML = `<h1 class="text-3xl">Vessel forged</h1><div class="panel">${sheet(getSave(slot)!)}</div><button class="btn" id="enter">Enter Tutorial</button><button class="btn" id="menu">Back to main menu</button>`;
    click(app, '#menu', back);
    click(app, '#enter', () => play(slot));
  }
  draw();
}
