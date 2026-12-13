import { CRAFTS, type Craft } from '../systems/masterySystem';
import type { Game, Thing } from '../game/engine';
import { gearDef } from '../data/creationData';
import { modal } from './dom';

const frame = (dialog: HTMLDialogElement, step: (dt: number) => void) => {
  let last = performance.now();
  const tick = (now: number) => {
    if (!dialog.isConnected || !dialog.open) return;
    step(Math.min(0.05, (now - last) / 1000)); last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
/** Space (hold) and pointer input for a modal minigame. */
const input = (dialog: HTMLDialogElement, area: HTMLElement | null, onDown: () => void, onUp: () => void = () => {}) => {
  const ctl = new AbortController(), o = { signal: ctl.signal };
  document.addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) onDown(); } }, o);
  document.addEventListener('keyup', (e) => { if (e.code === 'Space') onUp(); }, o);
  area?.addEventListener('pointerdown', onDown, o);
  area?.addEventListener('pointerup', onUp, o);
  area?.addEventListener('pointerleave', onUp, o);
  dialog.addEventListener('close', () => ctl.abort());
};
const $q = <T extends HTMLElement>(root: HTMLElement, sel: string) => root.querySelector<T>(sel)!;
const needs = (r: Craft) => Object.entries(r.needs).map(([m, n]) => `${n} ${m}`).join(', ');

export function fishing(game: Game) {
  const { dialog, body } = modal('Fishing');
  const s = game.s, lvl = s.lifeSkills.Angler.level, size = Math.min(40, 22 + lvl * 0.5), gain = 22 + lvl * 0.6 + s.stats.lck * 0.4;
  body.innerHTML = `<p>Hold Space, hold the button, or click and hold the water to lift the green zone. Keep the fish inside it.</p>
    <canvas id="track" width="320" height="44" class="w-full" style="touch-action:none;cursor:pointer;image-rendering:pixelated"></canvas>
    <button class="btn w-full" id="reel">Hold to Reel (Space)</button>
    <progress id="catch" max="100" value="0" class="w-full"></progress><p id="msg" role="status"></p>`;
  const canvas = $q<HTMLCanvasElement>(body, '#track'), g = canvas.getContext('2d')!, reel = $q(body, '#reel');
  g.imageSmoothingEnabled = false;
  let zone = 0, fish = 50, target = 50, retarget = 0, hold = false, progress = 0, done = false;
  const down = () => { hold = true; }, up = () => { hold = false; };
  input(dialog, canvas, down, up);
  reel.addEventListener('pointerdown', down); reel.addEventListener('pointerup', up); reel.addEventListener('pointerleave', up);
  const px = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const draw = () => {
    const now = performance.now();
    px(0, 0, 320, 44, '#05040a');
    for (let i = 0; i < 8; i++) px((i * 47 + now / 40) % 320, 12 + (i % 3) * 10, 18, 2, '#12263d');
    const zx = 4 + (zone / 100) * 312, zw = (size / 100) * 312;
    g.save(); g.shadowColor = '#3fbf5f'; g.shadowBlur = 12; g.globalAlpha = 0.45; g.fillStyle = '#3fbf5f'; g.fillRect(zx, 4, zw, 36); g.restore();
    g.strokeStyle = '#3fbf5f'; g.lineWidth = 2; g.strokeRect(zx + 1, 5, zw - 2, 34);
    const fx = 4 + (fish / 100) * 312, fy = 16;
    const shape = (e: number, c: string) => { // body, tail and two tail fins
      px(fx + 4 - e, fy - e, 14 + 2 * e, 12 + 2 * e, c); px(fx - e, fy + 2 - e, 5 + 2 * e, 8 + 2 * e, c);
      px(fx - 2 - e, fy - e, 4 + 2 * e, 4 + 2 * e, c); px(fx - 2 - e, fy + 8 - e, 4 + 2 * e, 4 + 2 * e, c);
    };
    shape(1, '#090a10'); shape(0, '#7ee08a'); px(fx + 14, fy + 3, 2, 2, '#090a10');
    g.strokeStyle = '#6b5a8e'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 317, 41);
  };
  draw();
  frame(dialog, (dt) => {
    if (done) return;
    zone = Math.max(0, Math.min(100 - size, zone + (hold ? 55 : -40) * dt));
    retarget -= dt;
    if (retarget <= 0) { target = Math.random() * 93; retarget = 0.7 + Math.random() * 0.9; }
    fish += (target - fish) * 1.6 * dt;
    const centre = fish + 3.5, inside = centre >= zone && centre <= zone + size;
    progress = Math.max(0, Math.min(100, progress + (inside ? gain : -14) * dt));
    $q<HTMLProgressElement>(body, '#catch').value = progress;
    draw();
    if (progress < 100) return;
    done = true;
    const rare = Math.random() < Math.min(0.25, lvl * 0.01 + s.stats.lck * 0.004);
    const name = rare ? (Math.random() < 0.7 ? 'River Trout' : 'Golden Carp') : 'Fresh Fish';
    game.reward('Angler', { [name]: 1 }, rare ? 20 : 10);
    $q(body, '#msg').textContent = `Caught: ${name}!`;
  });
}

export function mining(game: Game, node: Thing) {
  const { dialog, body } = modal('Mining');
  const s = game.s, band = Math.min(0.2, 0.08 + s.lifeSkills.Miner.level * 0.003);
  if ((node.rock ?? 100) <= 0) {
    if (performance.now() < (node.regen ?? 0)) { body.innerHTML = '<p>This vein is depleted. It will regrow in time.</p>'; return; }
    node.rock = 100;
  }
  body.innerHTML = `<p id="rock"></p><progress id="hp" max="100" class="w-full"></progress>
    <canvas id="gauge" width="64" height="200" class="mx-auto" style="touch-action:none;cursor:pointer;image-rendering:pixelated"></canvas>
    <button class="btn w-full" id="strike">Strike (Space)</button><p id="msg" role="status"></p>`;
  const canvas = $q<HTMLCanvasElement>(body, '#gauge'), g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  let pos = 0, dir = 1, speed = 1.1, center = 0.2 + Math.random() * 0.6, pause = 0;
  const draw = () => {
    g.fillStyle = '#05040a'; g.fillRect(0, 0, 64, 200);
    const top = 200 * (1 - (center + band)), h = 400 * band;
    g.save(); g.shadowColor = '#3fbf5f'; g.shadowBlur = 12; g.fillStyle = '#3fbf5f'; g.fillRect(6, top, 52, h); g.restore();
    const y = Math.round(200 * (1 - pos)) - 3;
    g.fillStyle = '#090a10'; g.fillRect(2, y - 1, 60, 8); g.fillStyle = '#ffffff'; g.fillRect(3, y, 58, 6);
    g.strokeStyle = '#6b5a8e'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 61, 197);
  };
  const paint = () => {
    $q<HTMLProgressElement>(body, '#hp').value = node.rock ?? 0;
    $q(body, '#rock').textContent = `Rock HP ${Math.ceil(node.rock ?? 0)}`;
    draw();
  };
  paint();
  const strike = () => {
    if (pause > 0 || (node.rock ?? 0) <= 0) return;
    const acc = Math.max(0, 1 - Math.abs(pos - center) / 0.5), dmg = 25 * acc * (1 + s.stats.str / 20);
    node.rock = Math.max(0, (node.rock ?? 100) - dmg);
    if (node.rock < 0.5) node.rock = 0; // an empty-looking bar never reads "Rock HP 1"
    pause = 0.7; speed += 0.1;
    let msg = `Accuracy ${Math.round(acc * 100)}%: ${dmg.toFixed(0)} damage.`;
    if (acc >= 0.95 && Math.random() < 0.5) { game.reward('Miner', { [Math.random() < 0.5 ? 'Iron Scrap' : 'Rune Fragment']: 1 }, 2); msg += ' Bonus find!'; }
    if (node.rock <= 0) {
      node.regen = performance.now() + 60000; game.reward('Miner', { 'Iron Ore': 2 }, 10);
      msg += ' The rock breaks! +2 Iron Ore';
      $q<HTMLButtonElement>(body, '#strike').disabled = true;
      setTimeout(() => { if (dialog.open) dialog.close(); }, 700);
    }
    $q(body, '#msg').textContent = msg; paint();
  };
  input(dialog, canvas, strike);
  $q(body, '#strike').onclick = strike;
  frame(dialog, (dt) => {
    if (pause > 0) { pause -= dt; if (pause <= 0) center = 0.2 + Math.random() * 0.6; }
    else { pos += dir * speed * dt; if (pos >= 1) { pos = 1; dir = -1; } if (pos <= 0) { pos = 0; dir = 1; } }
    draw();
  });
}

export function cooking(game: Game) {
  const { dialog, body } = modal('Campfire Pot');
  const s = game.s, recipes = CRAFTS.Cook ?? [], time = Math.max(4, 6 - s.lifeSkills.Cook.level * 0.1);
  let pick = 0, left = 0, state: 'pick' | 'cook' | 'done' = 'pick';
  const have = (r: Craft) => Object.entries(r.needs).every(([m, n]) => (s.materials[m] ?? 0) >= n);
  const draw = () => {
    body.innerHTML = state === 'pick'
      ? `${recipes.map((r, i) => `<button class="btn w-full" data-r="${i}" aria-pressed="${i === pick}" ${have(r) ? '' : 'disabled'}>${r.name}<br><small>${needs(r)}</small></button>`).join('')}<button class="btn w-full" id="start" ${have(recipes[pick]) ? '' : 'disabled'}>Start Cooking</button>`
      : state === 'cook' ? `<p>Simmering ${recipes[pick].name}...</p><progress id="sim" max="${time}" value="0" class="w-full"></progress><p id="cd"></p>`
      : `<p>${recipes[pick].name} is ready.</p><button class="btn w-full" id="collect">Collect Dish</button>`;
    body.querySelectorAll<HTMLElement>('[data-r]').forEach((b) => (b.onclick = () => { pick = +b.dataset.r!; draw(); }));
    const start = body.querySelector<HTMLElement>('#start'), collect = body.querySelector<HTMLElement>('#collect');
    if (start) start.onclick = () => { state = 'cook'; left = time; draw(); };
    if (collect) collect.onclick = () => { game.craft('Cook', recipes[pick]); state = 'pick'; draw(); };
  };
  draw();
  frame(dialog, (dt) => {
    if (state !== 'cook') return;
    left -= dt;
    $q<HTMLProgressElement>(body, '#sim').value = time - left; $q(body, '#cd').textContent = `${Math.max(0, left).toFixed(1)}s`;
    if (left <= 0) { state = 'done'; draw(); }
  });
}

export function forge(game: Game) {
  const { dialog, body } = modal('Blacksmith Forge');
  const s = game.s, recipes = CRAFTS.Blacksmith ?? [];
  let pick = -1, step: 1 | 2 | 3 = 1, hits = 0, ang = 0, speed = 200, arc = Math.random() * 360, flash = 0, msg = '';
  const ok = (r: Craft) => Object.entries(r.needs).every(([m, n]) => (s.materials[m] ?? 0) >= n)
    && (r.name === 'Reinforce +1' || !s.inventory.includes(r.name) || ['wrist', 'finger'].includes(gearDef(r.name)?.kind ?? ''))
    && (r.name !== 'Reinforce +1' || (!!s.weapon && (s.weaponUpgrades[s.weapon] ?? 0) < 5));
  const draw = () => {
    body.innerHTML = step === 1
      ? `<p>Choose what to forge.</p><div class="grid grid-cols-2 gap-1">${recipes.map((r, i) => `<button class="btn" data-r="${i}" aria-pressed="${i === pick}" ${ok(r) ? '' : 'disabled'}>${r.name}<br><small>${needs(r)}</small></button>`).join('')}</div><button class="btn w-full" id="heat" ${pick >= 0 ? '' : 'disabled'}>Heat in Forge</button>`
      : step === 2 ? '<canvas id="ring" width="220" height="220" class="mx-auto"></canvas><p id="msg" role="status"></p><button class="btn w-full" id="hammer">Hammer (Space)</button>'
      : `<p>${msg}</p><button class="btn w-full" id="again">Forge another</button>`;
    body.querySelectorAll<HTMLElement>('[data-r]').forEach((b) => (b.onclick = () => { pick = +b.dataset.r!; draw(); }));
    const heat = body.querySelector<HTMLElement>('#heat'), hammer = body.querySelector<HTMLElement>('#hammer'), again = body.querySelector<HTMLElement>('#again');
    if (heat) heat.onclick = () => { step = 2; hits = 0; speed = 200; arc = Math.random() * 360; msg = ''; draw(); };
    if (hammer) hammer.onclick = swing;
    if (again) again.onclick = () => { step = 1; pick = -1; draw(); };
  };
  function swing() {
    if (step !== 2) return;
    const delta = ((ang - arc + 540) % 360) - 180;
    if (Math.abs(delta) <= 25) {
      hits++; flash = 0.3; speed += 30; arc = Math.random() * 360;
      if (hits >= 3) { game.craft('Blacksmith', recipes[pick]); step = 3; msg = `${recipes[pick].name} is finished.`; draw(); return; }
      $q(body, '#msg').textContent = `Strike ${hits} of 3!`;
    } else $q(body, '#msg').textContent = 'Missed. The metal cools a little. Swing again.';
  }
  input(dialog, null, swing);
  draw();
  frame(dialog, (dt) => {
    if (step !== 2) return;
    ang = (ang + speed * dt) % 360; flash = Math.max(0, flash - dt);
    const c = $q<HTMLCanvasElement>(body, '#ring'), g = c.getContext('2d')!, r = (a: number) => ((a - 90) * Math.PI) / 180;
    g.clearRect(0, 0, 220, 220);
    g.fillStyle = flash > 0 ? '#ffe9a8' : '#ff7a2a'; g.beginPath(); g.arc(110, 110, 38, 0, 7); g.fill();
    g.lineWidth = 14; g.strokeStyle = '#3b3f4a'; g.beginPath(); g.arc(110, 110, 80, 0, 7); g.stroke();
    g.strokeStyle = '#ff2a2a'; g.shadowColor = '#ff2a2a'; g.shadowBlur = 12; g.beginPath(); g.arc(110, 110, 80, r(arc - 25), r(arc + 25)); g.stroke(); g.shadowBlur = 0;
    g.fillStyle = '#ffffff'; g.fillRect(110 + 80 * Math.cos(r(ang)) - 7, 110 + 80 * Math.sin(r(ang)) - 7, 14, 14);
    g.fillStyle = '#ffd34d'; for (let i = 0; i < hits; i++) g.fillRect(90 + i * 18, 104, 12, 12);
  });
}
