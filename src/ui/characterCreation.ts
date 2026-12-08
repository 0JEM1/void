import { AFFINITIES, CATEGORIES, ELEMENTS, RACES, TALENTS, WEAPONS, computeStats, isBow, xpForLevel } from '../data/creationData';
import { getProfile, getSave, getSettings, writeSave } from '../services/storage';
import { SLOTS, type Affinity, type Element, type RaceCategory, type NewSave, type SaveData, type SlotId } from '../types/game';
import { $, click, esc } from './dom';
import { sheet } from './load';
const any = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export function showCharacterCreation(app: HTMLElement, back: () => void, play: (id: SlotId) => void) {
  let step = 1, name = getProfile().displayName, category: RaceCategory = 'Humanoid', race = RACES[0];
  let affinity: Affinity = 'Physical Magic', element: Element = 'Fire', weapon = 'Longsword', slot: SlotId = 'slot1';
  let note = '', confirm = false;
  let picked: string[] = [];
  const rolls = new Map<string, string[]>(); // one roll per build, so toggling weapons can't reroll
  const up = Math.floor(Math.random() * 6);
  const mutation: [number, number] = [up, (up + 1 + Math.floor(Math.random() * 5)) % 6];
  const opt = (k: string, v: string, on: boolean, label = v, off = false) =>
    `<button class="btn" data-k="${k}:${v}" aria-pressed="${on}" ${off ? 'disabled' : ''}>${label}</button>`;
  const select = (id: string, label: string, html: string) => `<label class="block">${label} <select id="${id}" class="btn">${html}</select></label>`;
  const options = (list: readonly string[], on: string) => list.map((v) => `<option ${v === on ? 'selected' : ''}>${v}</option>`).join('');

  function draw() {
    const focus = document.activeElement as HTMLElement | null;
    const key = focus?.dataset.k ? `[data-k="${focus.dataset.k}"]` : focus?.id ? `#${focus.id}` : '';
    const stats = computeStats(race, affinity, mutation);
    const valid = TALENTS.filter((t) => t.ok({ race, affinity, weapon, stats }));
    const bow = isBow(weapon);
    picked = picked.filter((p) => valid.some((t) => t.name === p));
    let talents = picked;
    if (bow) {
      const id = `${race.name}|${affinity}`;
      talents = rolls.get(id) ?? [...valid].sort(() => Math.random() - 0.5).slice(0, 3).map((t) => t.name);
      rolls.set(id, talents);
    }
    let page: string;
    if (step === 1) {
      page = `<div class="flex gap-2"><input id="hero" maxlength="16" placeholder="Character name" value="${esc(name)}">${opt('random', '', false, 'Randomize name')}</div>
      <div class="flex flex-wrap gap-2">${CATEGORIES.map((c) => opt('cat', c, c === category)).join('')}</div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${RACES.filter((r) => r.category === category).map((r) => opt('race', r.name, r === race, r.locked ? `${r.name}<br><small>Locked. ${r.passive}</small>` : r.name, r.locked)).join('')}</div>
      <p><b>${race.name}</b>: ${race.passive}<br>Movement: ${race.movement.note}<br>HP ${stats.health}, MP ${stats.mana}, Aura ${stats.aura}, STR ${stats.strength}, SPD ${stats.speed}, Mind ${stats.mind}</p>`;
    } else if (step === 2) {
      const i = ELEMENTS.indexOf(element);
      page = `<details><summary>Flowing mana, aura and the Drana State</summary><p>Flowing mana powers spells and witchcraft through a medium. Hardened mana (aura) strengthens the body and coats weapons. The Drana State raises your power but strains the body and can harm you.</p></details>
      ${(Object.keys(AFFINITIES) as Affinity[]).map((a) => `<div>${opt('aff', a, a === affinity)}<p class="text-sm">${AFFINITIES[a]}</p></div>`).join('')}
      ${affinity === 'Elemental Magic' ? select('element', 'Element', options(ELEMENTS, element)) + `<p class="text-sm">Neighbours ${ELEMENTS[(i + 7) % 8]} and ${ELEMENTS[(i + 1) % 8]} can be partly learned later. Time, Gravity, Light and Dark need Curse of Knowledge or special inheritance.</p>` : ''}
      ${select('weapon', 'Starting weapon', Object.entries(WEAPONS).map(([g, w]) => `<optgroup label="${g}">${options(w, weapon)}</optgroup>`).join(''))}
      <p>Bow wielders receive 3 random Talents instead of choosing 2.</p>`;
    } else {
      page = `<p>HP ${stats.health}, MP ${stats.mana}, Aura ${stats.aura}, STR ${stats.strength}, SPD ${stats.speed}, Mind ${stats.mind}<br>
      XP to level: ${[1, 2, 3, 4].map((l) => `L${l} ${xpForLevel(l).toLocaleString()}`).join(', ')}<br>Level-up mode: ${getSettings().levelMode}${getProfile().supporter ? '<br><b>+10% XP ("lol")</b>' : ''}</p>
      <h2>${bow ? 'Bow Blessing: 3 Random Talents Rolled!' : `Choose 2 talents (${talents.length}/2)`}</h2>
      <div class="grid sm:grid-cols-2 gap-2">${TALENTS.map((t) => opt('talent', t.name, talents.includes(t.name), `${t.name}<br><small>${t.effect}. Needs: ${t.needs}</small>`, bow ? !talents.includes(t.name) : !valid.includes(t))).join('')}</div>
      ${select('slot', 'Save to', SLOTS.map((s) => `<option value="${s}" ${s === slot ? 'selected' : ''}>${s === 'quick' ? 'Quicksave' : `Slot ${s.slice(-1)}`} (${esc(getSave(s)?.name ?? 'empty')})</option>`).join(''))}
      ${opt('forge', '', false, confirm ? 'Overwrite this save' : 'FORGE VESSEL &amp; ENTER TUTORIAL (A FOREST ROAD)')}`;
    }
    app.innerHTML = `<h1 class="text-3xl">Forge your vessel</h1><div class="flex gap-2">${['Race', 'Power', 'Talents'].map((l, i) => opt('step', String(i + 1), step === i + 1, l)).join('')}</div>
    <div class="panel w-full max-w-3xl space-y-3 text-left">${page}</div><p role="status">${note}</p>
    <div class="flex gap-2">${opt('back', '', false, 'Main menu')}${step < 3 ? opt('step', String(step + 1), false, 'Next') : ''}</div>`;

    click(app, '[data-k]', (el) => {
      const [k, v] = el.dataset.k!.split(':');
      note = '';
      if (k !== 'forge') confirm = false;
      if (k === 'back') return back();
      if (k === 'step') step = +v;
      if (k === 'random') name = any(['Ka', 'Mi', 'Ren', 'Ash', 'Ly', 'Zhao']) + any(['el', 'ra', 'jin', 'wyn', 'ko', 'thas']);
      if (k === 'cat') category = v as RaceCategory;
      if (k === 'race') race = RACES.find((r) => r.name === v)!;
      if (k === 'aff') affinity = v as Affinity;
      if (k === 'talent' && !bow) {
        if (picked.includes(v)) picked = picked.filter((p) => p !== v);
        else if (picked.length < 2) picked.push(v);
        else note = 'Two talents is the limit. Remove one first.';
      }
      if (k === 'forge') {
        if (!name.trim()) note = 'Enter a character name on the Race tab.';
        else if (talents.length !== (bow ? 3 : 2)) note = 'Choose 2 talents.';
        else if (getSave(slot) && !confirm) confirm = true;
        else return forge(stats, talents);
      }
      draw();
    });
    const input = app.querySelector<HTMLInputElement>('#hero');
    if (input) input.oninput = () => { name = input.value; };
    app.querySelectorAll('select').forEach((s) => (s.onchange = () => {
      if (s.id === 'element') element = s.value as Element;
      if (s.id === 'weapon') weapon = s.value;
      if (s.id === 'slot') slot = s.value as SlotId;
      confirm = false;
      draw();
    }));
    if (key) app.querySelector<HTMLElement>(key)?.focus();
  }
  function forge(stats: SaveData['stats'], talents: string[]) {
    const data: NewSave = {
      name: name.trim(), race: race.name, level: 1, xp: 0, continent: 'Tutorial: A Forest Road', timestamp: Date.now(),
      xpBoost: getProfile().supporter ? 10 : 0, stats, dranaAffinity: affinity, elementalBranch: affinity === 'Elemental Magic' ? element : null,
      weapon, talents, flowingMana: stats.mana, hardenedMana: stats.aura, skillPoints: race.name === 'Human' ? 1 : 0,
    };
    if (!writeSave(slot, data)) { note = 'Could not save. Allow site storage and try again.'; return draw(); }
    app.innerHTML = `<h1 class="text-3xl">Foundation 2 complete</h1><div class="panel">${sheet(getSave(slot)!)}</div><button class="btn" id="enter">Enter Tutorial</button><button class="btn" id="menu">Back to main menu</button>`;
    click(app, '#menu', back);
    click(app, '#enter', () => play(slot));
  }
  draw();
}
