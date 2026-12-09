import { CONTINENTS, PORTS, ZONES, respawnIn } from '../data/worldMap';
import type { Game } from '../game/engine';
import { $, click, esc, modal } from './dom';
const DOT: Record<string, string> = { goblin: '#ff5050', dummy: '#b08850', npc: '#fff', chest: '#d9a441', fire: '#f06a2a', dungeon: '#a070e0', exit: '#7fe0ff', board: '#c89a5a' };
export function openWorldMap(game: Game) {
  const { dialog, body } = modal('Map');
  const s = game.s, here = game.zone;
  const time = (ms: number) => (ms < 0 ? '' : `, respawn ${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);
  const draw = (tab: 'local' | 'atlas') => {
    const canSail = s.tutorialGraduated && PORTS.includes(here.id);
    body.innerHTML = `<div class="flex gap-2"><button class="btn" data-tab="local" aria-pressed="${tab === 'local'}">Local area</button><button class="btn" data-tab="atlas" aria-pressed="${tab === 'atlas'}">World atlas</button></div>` + (tab === 'local'
      ? `<p>${esc(here.name)}. You are at ${Math.round(s.position.x)}, ${Math.round(s.position.y)}. Enemy: ${esc(here.enemy)}.</p><canvas width="240" height="140" class="w-full"></canvas>
        <p class="text-sm">White: you and NPC. Red: enemies. Orange: campfire. Gold: chest. Blue: exits.<br>Exits: ${esc(here.exits.map((e) => ZONES[e].name).join('; '))}</p>`
      : CONTINENTS.map((c) => `<section class="border border-violet-900 p-2"><h3>${c}</h3>${Object.values(ZONES).filter((z) => z.continent === c).map((z) => `<p class="text-sm ${s.discoveredZones.includes(z.id) ? '' : 'opacity-50'}">${z === here ? '📍 ' : ''}${esc(z.name)}, tier ${z.tier}${time(respawnIn(s, z.id))}
        ${canSail && z !== here && PORTS.includes(z.id) && s.discoveredZones.includes(z.id) ? `<button class="btn" data-sail="${z.id}">Sea voyage</button>` : ''}</p>`).join('')}</section>`).join(''));
    click(body, '[data-tab]', (el) => draw(el.dataset.tab as 'local' | 'atlas'));
    click(body, '[data-sail]', (el) => { dialog.close(); game.travel(el.dataset.sail!); });
    if (tab !== 'local') return;
    const g = $<HTMLCanvasElement>('canvas', body).getContext('2d')!;
    const iso = (x: number, y: number) => [120 + (x - y) * 0.35, 12 + (x + y) * 0.18] as const;
    g.strokeStyle = '#6b5a8e';
    g.beginPath(); [[0, 0], [320, 0], [320, 320], [0, 320], [0, 0]].forEach(([x, y]) => g.lineTo(...iso(x, y))); g.stroke();
    g.font = '8px monospace';
    for (const t of [...game.props, ...game.foes.filter((f) => f.hp > 0)]) {
      const [x, y] = iso(t.x, t.y);
      g.fillStyle = DOT[t.kind]; g.fillRect(x - 2, y - 2, 4, 4);
      if (t.to) g.fillText(`→ ${ZONES[t.to].name.slice(0, 14)}`, Math.min(x, 165), y - 4);
    }
    const [x, y] = iso(s.position.x, s.position.y);
    g.fillStyle = '#fff'; g.fillText('You', x - 6, y - 5); g.fillRect(x - 3, y - 3, 6, 6);
  };
  draw('local');
}
