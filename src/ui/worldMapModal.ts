import { BIOMES, CONTINENTS, PORTS, ZONES, respawnIn } from '../data/worldMap';
import { HUBS } from '../data/quests';
import { WATER } from '../game/render';
import type { Game } from '../game/engine';
import { $, click, esc, modal } from './dom';
const DOT: Record<string, string> = { exit: '#22d3ee', fire: '#f97316', chest: '#facc15', npc: '#f59e0b', board: '#f59e0b', bench: '#d97706', anvil: '#a78bfa', loom: '#c084fc', timber: '#4ade80', vein: '#86efac', herb: '#22c55e', water: '#60a5fa', dungeon: '#6d28d9' };
export function openWorldMap(game: Game) {
  const { dialog, body } = modal('Map');
  const s = game.s, here = game.zone;
  const time = (ms: number) => (ms < 0 ? '' : `, respawn ${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);
  const draw = (tab: 'local' | 'atlas') => {
    const canSail = s.tutorialGraduated && PORTS.includes(here.id);
    body.innerHTML = `<div class="flex gap-2"><button class="btn" data-tab="local" aria-pressed="${tab === 'local'}">Local area</button><button class="btn" data-tab="atlas" aria-pressed="${tab === 'atlas'}">World atlas</button></div>` + (tab === 'local'
      ? `<p>${esc(here.name)}. You are at ${Math.round(s.position.x)}, ${Math.round(s.position.y)}. Enemy: ${esc(here.enemy)}.</p><canvas width="360" height="230" class="w-full" style="image-rendering:pixelated"></canvas>
        <p class="text-sm"><span style="color:#fff">■</span> You <span style="color:#ef4444">■</span> Enemies <span style="color:#22d3ee">■</span> Exits <span style="color:#f97316">■</span> Campfire <span style="color:#facc15">■</span> Chest <span style="color:#f59e0b">■</span> NPC, board, bench <span style="color:#a78bfa">■</span> Anvil, loom <span style="color:#4ade80">■</span> Gathering <span style="color:#60a5fa">■</span> Fishing<br>Exits: ${esc(here.exits.map((e) => ZONES[e].name).join('; '))}</p>`
      : CONTINENTS.map((c) => `<section class="border border-violet-900 p-2"><h3>${c}</h3>${Object.values(ZONES).filter((z) => z.continent === c).map((z) => `<p class="text-sm ${s.discoveredZones.includes(z.id) ? '' : 'opacity-50'}">${z === here ? '📍 ' : ''}${esc(z.name)}, tier ${z.tier}${time(respawnIn(s, z.id))}
        ${canSail && z !== here && PORTS.includes(z.id) && s.discoveredZones.includes(z.id) ? `<button class="btn" data-sail="${z.id}">Sea voyage</button>` : ''}</p>`).join('')}</section>`).join(''));
    click(body, '[data-tab]', (el) => draw(el.dataset.tab as 'local' | 'atlas'));
    click(body, '[data-sail]', (el) => { dialog.close(); game.travel(el.dataset.sail!); });
    if (tab !== 'local') return;
    const g = $<HTMLCanvasElement>('canvas', body).getContext('2d')!;
    g.imageSmoothingEnabled = false;
    // (0,0) is the top corner, (320,320) the centre and (640,640) the bottom corner
    const iso = (x: number, y: number): [number, number] => [180 + (x - y) * 0.27, 24 + (x + y) * 0.135];
    const poly = (pts: [number, number][], col: string) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(...iso(x, y))); g.closePath(); g.fill(); };
    const rect = (x: number, y: number, w: number, h: number, col: string) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], col);
    rect(0, 0, 640, 640, BIOMES[here.biome][0]);
    rect(320, 0, 16, 640, '#75593b'); rect(0, 320, 640, 16, '#75593b');
    if (HUBS.includes(here.id)) rect(32, 224, 352, 288, '#7b757d');
    if (WATER.includes(here.id)) { rect(0, 528, 640, 16, '#c2a878'); rect(0, 544, 640, 96, '#2c7da0'); rect(160, 528, 32, 112, '#8a5e38'); rect(320, 528, 32, 112, '#8a5e38'); }
    game.buildings.forEach((b) => rect(b.x - b.w / 2, b.y - b.d / 2, b.w, b.d, b.roof));
    g.strokeStyle = '#6b5a8e'; g.lineWidth = 1; g.beginPath();
    [[0, 0], [640, 0], [640, 640], [0, 640], [0, 0]].forEach(([x, y]) => g.lineTo(...iso(x, y)));
    g.stroke();
    g.font = '9px monospace';
    const dot = (x: number, y: number, col: string, n = 4) => {
      const [a, b] = iso(x, y), px = Math.round(a - n / 2), py = Math.round(b - n / 2);
      g.fillStyle = '#05040a'; g.fillRect(px - 1, py - 1, n + 2, n + 2); g.fillStyle = col; g.fillRect(px, py, n, n);
    };
    for (const t of game.props) {
      dot(t.x, t.y, DOT[t.kind] ?? '#ffffff');
      if (t.to) { const [a, b] = iso(t.x, t.y); g.fillStyle = '#22d3ee'; g.fillText(ZONES[t.to].name.slice(0, 14), Math.max(2, Math.min(a - 24, 290)), b - 6); }
    }
    for (const f of game.foes) if (f.hp > 0) dot(f.x, f.y, f.kind === 'dummy' ? '#9ca3af' : '#ef4444', f.boss ? 7 : 4);
    const [px, py] = iso(s.position.x, s.position.y);
    dot(s.position.x, s.position.y, '#ffffff', 6);
    g.fillStyle = '#ffffff'; g.fillText('You', px + 6, py - 5);
  };
  draw('local');
}
