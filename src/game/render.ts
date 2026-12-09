import { BESTIARY } from '../data/bestiary';
import { disciplineOf } from '../data/creationData';
import { HUBS } from '../data/quests';
import { BIOMES, PORTS, ZONES } from '../data/worldMap';
import type { Game, Thing } from './engine';

export const WATER = [...PORTS, 'sunken', 'fountain', 'liurnia', 'undine'];
const TUNIC: Record<string, string> = { Warrior: '#4a6fa5', Mage: '#7c4dbd', Rogue: '#2f8f63' };
const LABEL: Record<string, string> = { timber: 'Ancient Timber', vein: 'Ore Vein', water: 'Fishing Spot', herb: 'Wild Herbs', loom: 'Loom', bench: 'Workbench', anvil: 'Anvil', fire: 'Campfire', npc: 'Traveller', board: 'Town Hall', chest: 'Chest', dungeon: 'Sealed Entrance' };
const OUT = '#090a10';
type P = readonly [number, number];
const iso = (x: number, y: number): P => [x - y, (x + y) / 2];

export function render(game: Game, g: CanvasRenderingContext2D, w: number, h: number) {
  const s = game.s, p = s.position, z = game.zone, now = performance.now();
  const town = HUBS.includes(z.id), wet = WATER.includes(z.id), Z = w < 700 ? 3 : 4, SZ = w < 700 ? 2 : 3;
  const [cx, cy] = iso(p.x, p.y), ox = Math.round(w / 2 - cx * Z), oy = Math.round(h / 2 - cy * Z);
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d0b1a'; g.fillRect(0, 0, w, h);
  g.setTransform(Z, 0, 0, Z, ox, oy);
  const quad = (pts: P[], c: string) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.fill(); };
  for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) {
    const odd = (i + j) % 2;
    let c = BIOMES[z.biome][odd];
    if (i === 20 || j === 20) c = odd ? '#6b5236' : '#75593b';
    if (town && i >= 2 && i < 24 && j >= 14 && j < 32) c = odd ? '#6f6a72' : '#7b757d';
    if (i === 24 && j === 6) c = '#5b2a3a';
    if (wet && j === 33) c = '#c2a878';
    if (wet && j > 33) c = (i + j + Math.floor(now / 600)) % 2 ? '#1b4965' : '#2c7da0';
    if (wet && j >= 33 && [10, 11, 20, 21].includes(i)) c = j % 2 ? '#7a5230' : '#8a5e38';
    const x = i * 16, y = j * 16;
    quad([iso(x, y), iso(x + 16, y), iso(x + 16, y + 16), iso(x, y + 16)], c);
  }
  const world = () => g.setTransform(Z, 0, 0, Z, ox, oy);
  let flip = false;
  const at = (x: number, y: number, left = false) => {
    const [a, b] = iso(x, y);
    g.setTransform(SZ, 0, 0, SZ, Math.round(ox + a * Z), Math.round(oy + b * Z)); flip = left;
  };
  const box = (dx: number, dy: number, bw: number, bh: number, c: string) => {
    const x = flip ? -dx - bw : dx, e = 1 / SZ;
    g.fillStyle = OUT; g.fillRect(x - e, dy - e, bw + 2 * e, bh + 2 * e);
    g.fillStyle = c; g.fillRect(x, dy, bw, bh);
  };
  const shadow = (r: number) => { g.fillStyle = '#0006'; g.fillRect(-r, -1, r * 2, 3); };
  const hit = (t: Thing) => now - (t.hurt ?? 0) < 90;

  const hero = (x: number, y: number, color: string, cls: string, weapon: string, moving: boolean, left: boolean, attack: boolean, parry: boolean, aura = false) => {
    at(x, y, left); shadow(6);
    const step = moving ? Math.floor(now / 130) % 2 : 0, bob = moving ? step : Math.floor(now / 600) % 2, hy = -9 + bob;
    box(-4, -3 - step, 3, 3, '#3a2a20'); box(1, -3 - (moving ? 1 - step : 0), 3, 3, '#3a2a20');
    box(-4, -11 + bob, 8, 8, color);
    box(-3, -17 + bob, 6, 6, '#e4c4a8');
    box(-3, -18 + bob, 6, 2, cls === 'Warrior' ? '#6b3f22' : color);
    if (cls === 'Mage') box(-1, -22 + bob, 3, 4, color);
    if (cls === 'Rogue') box(-4, -17 + bob, 2, 6, color);
    box(1, -15 + bob, 1, 1, OUT);
    const d = disciplineOf(weapon);
    if (!weapon || weapon === 'Unarmed') box(4, hy, 2, 2, '#ddd6c8');
    else if (d === 'Archery') { box(6, hy - 5, 1, 11, '#a5703f'); box(4, hy - 5, 2, 1, '#a5703f'); box(4, hy + 5, 2, 1, '#a5703f'); }
    else if (d === 'Spellcraft' || /Staff/.test(weapon)) { box(5, hy - 8, 1, 13, '#8a5e38'); box(4, hy - 10, 3, 3, '#7fe0ff'); }
    else {
      const len = d === 'Daggers' ? 4 : 9;
      box(5, hy, 2, 2, '#8a5e38'); box(5, hy - len, 2, len, '#d7dde8');
      if (d === 'Heavy Arms') box(3, hy - 9, 6, 4, '#aab2c0');
    }
    if (attack) for (let k = 0; k < 4; k++) { const a = -1.2 + ((Math.floor(now / 60) + k) % 5) * 0.5; box(Math.round(7 + Math.cos(a) * 7), Math.round(hy + Math.sin(a) * 7), 2, 2, '#fff7c2'); }
    if (aura) {
      g.fillStyle = Math.floor(now / 150) % 2 ? '#ffd34d' : '#e0334c';
      g.fillRect(-8, -24 + bob, 16, 1); g.fillRect(-8, 1, 16, 1); g.fillRect(-8, -24 + bob, 1, 25); g.fillRect(7, -24 + bob, 1, 25);
      for (let k = 0; k < 6; k++) g.fillRect(-7 + ((k * 5 + Math.floor(now / 90)) % 14), -((now / 40 + k * 9) % 26), 1, 2);
      box(6, hy - 9, 1, 9, '#ffd34d');
    }
    if (parry) { box(7, hy - 7, 3, 11, '#9fe8ff'); box(8, hy - 10, 1, 2, '#ffffff'); }
  };
  const foe = (f: Thing) => {
    at(f.x, f.y, p.x - p.y < f.x - f.y);
    const kind = BESTIARY[f.boss ?? f.name ?? z.enemy]?.category, bob = Math.floor(now / 400) % 2;
    const skin = hit(f) ? '#ffffff' : f.stagger > 0 ? '#fff3b0' : f.boss ? '#8a1f3a' : z.enemy === 'Goblin' ? '#6fa04a' : '#9a7a62';
    if (f.boss) {
      g.fillStyle = '#e8c54733'; g.fillRect(-13, -35, 26, 35); shadow(11);
      box(-7, -6, 5, 6, '#33303a'); box(2, -6, 5, 6, '#33303a'); box(-8, -19 + bob, 16, 13, skin);
      box(-12, -19 + bob, 5, 6, '#aab2c0'); box(7, -19 + bob, 5, 6, '#aab2c0'); box(-5, -27 + bob, 10, 8, '#e4c4a8');
      box(-5, -30 + bob, 10, 3, '#e8c547'); box(-5, -33 + bob, 2, 3, '#e8c547'); box(3, -33 + bob, 2, 3, '#e8c547'); box(12, -30, 3, 28, '#d7dde8');
    } else if (kind === 'Beasts & Monsters') {
      shadow(8); box(-7, -3, 2, 3, skin); box(3, -3, 2, 3, skin); box(-8, -10 + bob, 14, 7, skin); box(4, -14 + bob, 7, 7, skin); box(9, -12 + bob, 1, 1, '#ff4040');
    } else {
      shadow(6); box(-4, -4, 3, 4, '#3a2a20'); box(1, -4, 3, 4, '#3a2a20'); box(-6, -12 + bob, 12, 8, '#5a4030'); box(-4, -19 + bob, 8, 7, skin);
      if (z.enemy === 'Goblin') { box(-6, -21 + bob, 2, 4, '#ddd6c8'); box(4, -21 + bob, 2, 4, '#ddd6c8'); } else box(-5, -21 + bob, 10, 3, '#3b3350');
      box(1, -16 + bob, 2, 1, OUT); box(7, -17 + bob, 2, 11, '#aab2c0');
    }
    if (f.wind > 0) box(7, f.boss ? -36 : -22, 3, 3, '#ff4040');
  };
  const tree = (x: number, y: number) => { at(x, y); shadow(8); box(-2, -9, 4, 9, '#6b4a2e'); box(-10, -18, 20, 9, '#1f5a32'); box(-7, -25, 14, 7, '#2a7040'); box(-4, -30, 8, 5, '#378a4e'); };
  const prop = (t: Thing) => {
    if (t.kind === 'npc') return hero(t.x, t.y, '#b9a36a', 'Rogue', '', false, false, false, false);
    if (t.kind === 'timber') { tree(t.x, t.y); return box(-4, -6, 8, 2, '#e8c547'); }
    at(t.x, t.y);
    const f = Math.floor(now / 110) % 3;
    switch (t.kind) {
      case 'fire': box(-6, -2, 12, 2, '#6b4a2e'); box(-3, -8 - f, 6, 6 + f, '#f06a2a'); box(-1, -4 - f, 3, 3, '#ffd34d'); break;
      case 'vein': shadow(8); box(-8, -7, 16, 7, '#6d717c'); box(-4, -11, 9, 4, '#868b97'); box(-2, -14, 2, 4, '#7fe0ff'); box(3, -9, 2, 3, '#e8c547'); break;
      case 'herb': box(-5, -3, 3, 3, '#4caf50'); box(0, -6, 3, 6, '#66bb6a'); box(4, -3, 3, 3, '#4caf50'); box(0, -8, 3, 2, '#f2a0c0'); break;
      case 'water': box(-6 - f, -1, 3, 1, '#bfe9ff'); box(4 + f, -1, 3, 1, '#bfe9ff'); box(-1, -4, 2, 3, '#e8453c'); break;
      case 'chest': shadow(7); box(-7, -7, 14, 7, '#8a5e38'); box(-7, -10, 14, 3, '#a5703f'); box(-1, -8, 2, 4, '#e8c547'); break;
      case 'anvil': shadow(7); box(-3, -4, 6, 4, '#3b3f4a'); box(-7, -8, 14, 4, '#8a8f9c'); break;
      case 'bench': shadow(9); box(-8, -4, 2, 4, '#6b4a2e'); box(6, -4, 2, 4, '#6b4a2e'); box(-9, -7, 18, 3, '#a5703f'); box(-4, -9, 6, 2, '#aab2c0'); break;
      case 'loom': shadow(7); box(-7, -16, 2, 16, '#8a5e38'); box(5, -16, 2, 16, '#8a5e38'); box(-5, -16, 10, 2, '#8a5e38'); box(-4, -13, 8, 9, '#c0a0d0'); break;
      case 'board': box(-8, -6, 2, 6, '#6b4a2e'); box(6, -6, 2, 6, '#6b4a2e'); box(-10, -17, 20, 11, '#a5703f'); box(-7, -15, 5, 6, '#e8e0c8'); box(2, -14, 5, 5, '#e8e0c8'); break;
      case 'dungeon': box(-10, -18, 20, 18, '#4d4b58'); box(-6, -13, 12, 13, '#1a0f2e'); break;
      case 'exit': box(-1, -14, 2, 14, '#8a5e38'); box(-8, -20, 16, 7, f ? '#7fe0ff' : '#c9f4ff'); break;
      case 'dummy': shadow(6); box(-1, -8, 2, 8, '#6b4a2e'); box(-4, -16, 8, 8, hit(t) ? '#ffffff' : '#c9a45c'); box(-8, -14, 4, 2, '#6b4a2e'); box(4, -14, 4, 2, '#6b4a2e'); box(-3, -23, 6, 6, '#d9b86c'); break;
    }
  };
  const house = (b: Game['buildings'][number]) => {
    const { x, y } = b, hw = b.w / 2, hd = b.d / 2, up = ([u, v]: P, n: number): P => [u, v - n];
    const a = iso(x - hw, y + hd), r = iso(x + hw, y + hd), c = iso(x + hw, y - hd), d = iso(x - hw, y - hd), top = up(iso(x, y), 56);
    quad([a, r, up(r, 34), up(a, 34)], '#c9b48a'); quad([r, c, up(c, 34), up(r, 34)], '#a8956f');
    g.strokeStyle = '#5a3d26'; g.lineWidth = 1.5;
    for (const [from, to] of [[a, up(a, 34)], [r, up(r, 34)], [c, up(c, 34)], [up(a, 17), up(r, 17)]] as [P, P][]) { g.beginPath(); g.moveTo(...from); g.lineTo(...to); g.stroke(); }
    quad([up(a, 34), up(r, 34), top], b.roof); quad([up(r, 34), up(c, 34), top], b.roof); quad([up(r, 34), up(c, 34), top], '#0004');
    quad([up(d, 34), up(a, 34), top], b.roof);
    quad([iso(x - 5, y + hd), iso(x + 5, y + hd), up(iso(x + 5, y + hd), 22), up(iso(x - 5, y + hd), 22)], '#5a3d26');
  };

  const list: [number, () => void][] = [];
  const add = (x: number, y: number, fn: () => void) => list.push([x + y, fn]);
  game.buildings.forEach((b) => add(b.x, b.y, () => house(b)));
  for (let k = 0; k < 90; k++) {
    const x = ((k * 97 + 23) % 600) + 20, y = ((k * 57 + ((k * k * 13) % 160) + 17) % 600) + 20;
    if ((x < 400 && y > 180 && y < 540) || Math.abs(x - 328) < 24 || Math.abs(y - 328) < 24 || (wet && y > 500)) continue;
    add(x, y, () => tree(x, y));
  }
  game.props.forEach((t) => add(t.x, t.y, () => prop(t)));
  const alive = game.foes.filter((f) => f.hp > 0);
  alive.forEach((f) => add(f.x, f.y, () => (f.kind === 'dummy' ? prop(f) : foe(f))));
  const moving = !!(game.input.x || game.input.y), face = game.face;
  add(p.x, p.y, () => {
    if (game.dodgeT > 0 || now - game.dashAt < 300) { at(p.x - face.x * 12, p.y - face.y * 12); box(-5, -3, 4, 3, '#b8ab95'); box(2, -5, 3, 3, '#d6ccb8'); }
    hero(p.x, p.y, game.dodgeT > 0 ? '#ddd6c8' : TUNIC[s.mainClass], s.mainClass, s.weapon ?? '', moving, face.x - face.y < 0, game.input.attack, game.parryT > 0, game.auraActive > 0);
  });
  game.peers.forEach((o) => {
    const cls = /Mage|Rogue/.exec(o.race)?.[0] ?? 'Warrior';
    add(o.x, o.y, () => hero(o.x, o.y, TUNIC[cls], cls, o.weapon, false, false, o.attacking, false));
  });
  if (s.companionState?.hp) { const c = game.pal; add(c.x, c.y, () => hero(c.x, c.y, '#c0628a', 'Warrior', 'Longsword', moving, face.x - face.y < 0, false, false)); }
  list.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => { fn(); world(); });

  g.setTransform(1, 0, 0, 1, 0, 0);
  g.font = "11px 'Pixelify Sans', monospace"; g.textAlign = 'center';
  const text = (x: number, y: number, lift: number, str: string, color: string): P => {
    const [a, b] = iso(x, y), sx = Math.round(a * Z + ox), sy = Math.round(b * Z + oy - lift * SZ);
    g.fillStyle = OUT; g.fillText(str, sx + 1, sy + 1); g.fillStyle = color; g.fillText(str, sx, sy);
    return [sx, sy];
  };
  const bar = (x: number, y: number, ratio: number, color: string, tall = 4) => {
    g.fillStyle = OUT; g.fillRect(x - 19, y - 1, 38, tall + 2);
    g.fillStyle = color; g.fillRect(x - 18, y, 36 * Math.max(0, Math.min(1, ratio)), tall);
  };
  for (const t of game.props) {
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (t.to) text(t.x, t.y, 24, ZONES[t.to].name, '#c9f4ff');
    else if (d <= 48) text(t.x, t.y, t.kind === 'timber' ? 34 : 26, `${LABEL[t.kind]}${d <= 20 ? ' [E]' : ''}`, '#e2e8f0');
  }
  for (const f of alive) {
    const near = Math.hypot(f.x - p.x, f.y - p.y) < 55;
    const name = f.kind === 'dummy' ? 'Training Dummy' : `Lv.${z.tier + 1} ${f.name ?? z.enemy}`;
    const [x, y] = text(f.x, f.y, f.boss ? 42 : 31, name, f.boss ? '#e8c547' : near && f.kind !== 'dummy' ? '#f87171' : '#e2e8f0');
    bar(x, y + 4, f.hp / (f.max || f.hp), '#ef4444');
    if (f.posture > 0 || f.stagger > 0) bar(x, y + 11, f.stagger > 0 ? 1 : f.posture / (f.boss ? 200 : 100), '#facc15', 2);
  }
  for (const o of game.peers) { const [x, y] = text(o.x, o.y, 31, `${o.name} Lv${o.level}`, '#a7f3d0'); bar(x, y + 4, o.hp / (o.maxHp || 1), '#5fd068'); }
  game.fx = game.fx.filter((e) => now - e.at < 700);
  for (const e of game.fx) text(e.x, e.y, 22 + (now - e.at) / 40, e.text, '#fde047');
}

export function drawMinimap(game: Game, c: HTMLCanvasElement) {
  const g = c.getContext('2d')!, z = game.zone, k = c.width / 640;
  g.imageSmoothingEnabled = false;
  g.fillStyle = BIOMES[z.biome][0]; g.fillRect(0, 0, c.width, c.height);
  const R = (x: number, y: number, rw: number, rh: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round(x * k), Math.round(y * k), Math.max(1, Math.round(rw * k)), Math.max(1, Math.round(rh * k))); };
  R(320, 0, 16, 640, '#6b5236'); R(0, 320, 640, 16, '#6b5236');
  if (HUBS.includes(z.id)) R(32, 224, 352, 288, '#7b757d');
  if (WATER.includes(z.id)) { R(0, 528, 640, 16, '#c2a878'); R(0, 544, 640, 96, '#2c7da0'); R(160, 528, 32, 112, '#8a5e38'); R(320, 528, 32, 112, '#8a5e38'); }
  game.buildings.forEach((b) => R(b.x - b.w / 2, b.y - b.d / 2, b.w, b.d, b.roof));
  const dot = (x: number, y: number, col: string, n = 3) => { g.fillStyle = col; g.fillRect(Math.round(x * k) - 1, Math.round(y * k) - 1, n, n); };
  game.props.forEach((t) => dot(t.x, t.y, t.to ? '#22d3ee' : ['timber', 'vein', 'herb'].includes(t.kind) ? '#4ade80' : t.kind === 'water' ? '#60a5fa' : '#facc15'));
  game.foes.forEach((f) => { if (f.hp > 0 && f.kind === 'goblin') dot(f.x, f.y, '#ef4444', f.boss ? 5 : 3); });
  dot(game.s.position.x, game.s.position.y, '#ffffff', 4);
}
