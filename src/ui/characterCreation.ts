import { CLASSES, ELEMENTS, TALENTS, affinityBadge, computeStats, hasAffinity, isBow, statLine, weaponStat, xpForLevel } from '../data/creationData';
import { getProfile, getSave, getSettings, writeSave } from '../services/storage';
import { SLOTS, type MainClass, type NewSave, type SlotId } from '../types/game';
import { click, esc } from './dom';
import { sheet } from './load';
const any = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export function showCharacterCreation(app: HTMLElement, back: () => void, play: (id: SlotId) => void) {
  let step = 1, name = getProfile().displayName, mainClass: MainClass = 'Warrior', weapon = 'Longsword', slot: SlotId = 'slot1', note = '', confirm = false;
  let picked: string[] = [], wild = '';
  const shuffle = (a: string[]) => [...a].sort(() => Math.random() - 0.5);
  const element = any(ELEMENTS);
  const rolls = new Map<MainClass, string[]>();
  const opt = (k: string, v: string, on: boolean, label = v, off = false) => `<button class="btn" data-k="${k}:${v}" aria-pressed="${on}" ${off ? 'disabled' : ''}>${label}</button>`;
  function draw() {
    const cls = CLASSES[mainClass], stats = computeStats(mainClass), bow = isBow(weapon);
    const all = Object.values(TALENTS).flatMap((p) => Object.keys(p)), own = Object.keys(TALENTS[mainClass]);
    picked = picked.filter((p) => own.includes(p));
    if (picked.includes(wild)) wild = '';
    let talents = wild ? [...picked, wild] : picked;
    if (bow) {
      const two = shuffle(own).slice(0, 2);
      talents = rolls.get(mainClass) ?? [...two, shuffle(all.filter((t) => !two.includes(t)))[0]];
      rolls.set(mainClass, talents);
    }
    const power = `<div class="border border-violet-900 p-2"><b>Class Power Manifestation: ${esc(cls.power)}</b><p class="text-sm">${cls.manifest}${mainClass === 'Mage' ? ` Starting elemental focus: ${element}.` : ''}</p></div>`;
    const line = statLine(stats);
    let page: string;
    if (step === 1) {
      page = `<div class="flex gap-2"><input id="hero" maxlength="16" placeholder="Character name" value="${esc(name)}">${opt('random', '', false, 'Randomize')}</div>
      <div class="grid grid-cols-3 gap-2 text-center">${(Object.keys(CLASSES) as MainClass[]).map((c) => opt('class', c, c === mainClass, `<svg viewBox="0 0 24 24" class="w-14 h-14 mx-auto" fill="none" stroke="${CLASSES[c].color}" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">${CLASSES[c].icon}</svg>${c}`)).join('')}</div>
      <p>Subclasses earned later: ${cls.subclasses.join(', ')}</p>${power}<p>${line}</p>`;
    } else if (step === 2) {
      const stat = weaponStat(weapon);
      page = `<label class="block">Starting weapon <select id="weapon" class="btn">${Object.entries(CLASSES).map(([c, d]) => `<optgroup label="${c} affinity">${d.weapons.map((w) => `<option ${w === weapon ? 'selected' : ''}>${w}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <p><b>${affinityBadge(mainClass, weapon)}</b></p><p>Scales with ${stat}: base damage ${stats[stat] * (hasAffinity(mainClass, weapon) ? 1.25 : 1)}</p>
      <p>Longbow and Crossbow roll 3 random Talents instead of letting you choose.</p>`;
    } else {
      page = `<p><b>${esc(name || 'Unnamed')}</b>, Level 1 Human [${mainClass}]<br>${line}<br>${weapon}: ${affinityBadge(mainClass, weapon)}<br>Human versatility: +10% mastery gain, +1 stat point<br>
      XP to level: ${[1, 2, 3].map((l) => xpForLevel(l).toLocaleString()).join(', ')}. Level-up mode: ${getSettings().levelMode}</p>${power}
      <h2>${bow ? 'Bow Blessing: 3 Random Talents Rolled!' : `Choose 2 ${mainClass} talents and 1 wildcard`}</h2>
      ${bow ? `<p>${talents.join(', ')}</p>` : `<div class="grid grid-cols-2 gap-2">${Object.entries(TALENTS[mainClass]).map(([t, e]) => opt('talent', t, picked.includes(t), `${t}<br><small>${e}</small>`)).join('')}</div>
      <label class="block">Wildcard <select id="wild" class="btn"><option value="">Choose one</option>${all.filter((t) => !picked.includes(t)).map((t) => `<option ${t === wild ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`}
      <label class="block">Save to <select id="slot" class="btn">${SLOTS.map((s) => `<option value="${s}" ${s === slot ? 'selected' : ''}>${s === 'quick' ? 'Quicksave' : `Slot ${s.slice(-1)}`} (${esc(getSave(s)?.name ?? 'empty')})</option>`).join('')}</select></label>
      ${opt('forge', '', false, confirm ? 'Overwrite this save' : 'FORGE VESSEL &amp; ENTER A FOREST ROAD')}`;
    }
    app.innerHTML = `<h1 class="text-3xl">Forge your vessel</h1><div class="flex gap-2">${['Class', 'Weapon', 'Talents'].map((l, i) => opt('step', String(i + 1), step === i + 1, l)).join('')}</div>
    <div class="panel w-full max-w-3xl space-y-3 text-left">${page}</div><p role="status">${note}</p>
    <div class="flex gap-2">${opt('back', '', false, 'Main menu')}${step < 3 ? opt('step', String(step + 1), false, 'Next') : ''}</div>`;
    click(app, '[data-k]', (el) => {
      const [k, v] = el.dataset.k!.split(':');
      note = '';
      if (k !== 'forge') confirm = false;
      if (k === 'back') return back();
      if (k === 'step') step = +v;
      if (k === 'random') name = any(['Ka', 'Mi', 'Ren', 'Ash', 'Ly', 'Zhao']) + any(['el', 'ra', 'jin', 'wyn', 'ko', 'thas']);
      if (k === 'class') mainClass = v as MainClass;
      if (k === 'talent' && !bow) {
        if (picked.includes(v)) picked = picked.filter((p) => p !== v);
        else if (picked.length < 2) picked.push(v);
        else note = 'Two talents is the limit. Remove one first.';
      }
      if (k === 'forge') {
        if (!name.trim()) note = 'Enter a character name on the Class tab.';
        else if (talents.length !== 3) note = 'Choose 2 class talents and 1 wildcard.';
        else if (getSave(slot) && !confirm) confirm = true;
        else return forge(talents);
      }
      draw();
    });
    const input = app.querySelector<HTMLInputElement>('#hero');
    if (input) input.oninput = () => { name = input.value; };
    app.querySelectorAll('select').forEach((s) => (s.onchange = () => {
      if (s.id === 'weapon') weapon = s.value; else if (s.id === 'wild') wild = s.value; else slot = s.value as SlotId;
      confirm = false;
      draw();
    }));
  }
  function forge(talents: string[]) {
    const stats = computeStats(mainClass);
    const data: NewSave = {
      name: name.trim(), race: 'Human', mainClass, subClass: null, unlockedHiddenClasses: [], level: 1, xp: 0, continent: 'Tutorial: A Forest Road',
      timestamp: Date.now(), stats, dranaAffinity: CLASSES[mainClass].power,
      elementalBranch: mainClass === 'Mage' ? element : null, weapon, talents, flowingMana: stats.mana, hardenedMana: stats.aura, skillPoints: 1,
    };
    if (!writeSave(slot, data)) { note = 'Could not save. Allow site storage and try again.'; return draw(); }
    app.innerHTML = `<h1 class="text-3xl">Vessel forged</h1><div class="panel">${sheet(getSave(slot)!)}</div><button class="btn" id="enter">Enter Tutorial</button><button class="btn" id="menu">Back to main menu</button>`;
    click(app, '#menu', back);
    click(app, '#enter', () => play(slot));
  }
  draw();
}
