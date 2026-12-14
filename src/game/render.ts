import * as THREE from 'three';
import { BESTIARY } from '../data/bestiary';
import { STANCE, disciplineOf, rankOf } from '../data/creationData';
import { HUBS } from '../data/quests';
import { BIOMES, PORTS, ZONES } from '../data/worldMap';
import type { Game, Thing } from './engine';

export const WATER = [...PORTS, 'sunken', 'fountain', 'liurnia', 'undine'];
/** Third-person camera state. fx/fz is the ground direction the camera faces; movement is relative to it. */
export const cam = { yaw: 0, zoom: 1, fx: 0, fz: -1, shiftLock: false };
let lockEl: HTMLElement | undefined;
/** Ctrl: lock the pointer and turn with the mouse. Falls back to a plain toggle if the browser blocks pointer lock. */
export function toggleShiftLock() {
  if (!lockEl) return;
  if (cam.shiftLock) { if (document.pointerLockElement) document.exitPointerLock(); cam.shiftLock = false; return; }
  cam.shiftLock = true;
  try { const r: any = lockEl.requestPointerLock(); r?.catch?.(() => {}); } catch { /* keep the plain toggle */ }
}
const smooth = (a: number) => a * a * (3 - 2 * a);
/** Ground height. Flat on the crossroads and in the town square, rolling hills in the wilds, ridges at the borders, a carved riverbed in water zones. */
export function terrainY(x: number, z: number, zoneId: string, town: boolean, wet: boolean) {
  const road = Math.min(Math.abs(x - 328), Math.abs(z - 328)) - 22;
  const plaza = town ? Math.max(20 - x, x - 400, 200 - z, z - 530) : 99;
  const k = smooth(Math.max(0, Math.min(1, Math.min(road, plaza) / 50)));
  const seed = [...zoneId].reduce((n, c) => n + c.charCodeAt(0), 0);
  const hills = (Math.sin(x * 0.011 + seed) * Math.cos(z * 0.013 - seed) * 0.5 + 0.5) * 14 + (Math.sin(x * 0.031 + 1) * Math.sin(z * 0.027) + 1) * 2;
  const edge = Math.min(x, z, 640 - x, 640 - z), ridge = edge < 60 ? (1 - edge / 60) * 22 * (0.6 + 0.4 * Math.sin(x * 0.09 + z * 0.07)) : 0;
  let y = k * (4 + hills * 0.78 + ridge);
  if (wet && z > 520) { const c = Math.min(1, (z - 520) / 24); y = y * (1 - c) - 2.5 * c; }
  return y;
}
const AURA: Record<string, number> = { Warrior: 0xffc83a, Mage: 0x38bdf8, Rogue: 0x34d399 };
const RANK_FX: Record<string, { color: number; emissive: number; metal: number; guard?: number } | undefined> = {
  A: { color: 0x9fe8ff, emissive: 0x1d4a5a, metal: 0.9, guard: 0xe8c547 }, // cyan and gold sheen
  S: { color: 0x8b5cf6, emissive: 0x7a1030, metal: 0.8 }, // violet with a crimson edge
  SS: { color: 0xffe08a, emissive: 0xd02a20, metal: 1 }, // radiant gold and crimson core
};
const TUNIC: Record<string, number> = { Warrior: 0x4a6fa5, Mage: 0x7c4dbd, Rogue: 0x2f8f63 };
const LABEL: Record<string, string> = { timber: 'Ancient Timber', vein: 'Ore Vein', water: 'Fishing Spot', herb: 'Wild Herbs', loom: 'Loom', bench: 'Workbench', anvil: 'Anvil', fire: 'Campfire', npc: 'Traveller', board: 'Town Hall', chest: 'Chest', dungeon: 'Sealed Entrance' };
const OUT = '#090a10';
const mat = (c: string | number, extra: object = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...extra });
const hashColor = (s: string) => new THREE.Color().setHSL(([...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % 360) / 360, 0.55, 0.5);
function cube(parent: any, w: number, h: number, d: number, c: string | number, x = 0, y = 0, z = 0, extra: object = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, extra));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m);
  return m;
}
const cone = (parent: any, r: number, h: number, c: string | number, x: number, y: number, z: number, seg = 8) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(c)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
};

/** R6-style blocky humanoid, about 20 units tall. */
function makeRig(tunic: string | number, skin: string | number, hair: string | number) {
  const g = new THREE.Group(), r: any = { g, weapon: '', helm: '' };
  r.torso = cube(g, 8, 8, 4, tunic, 0, 12, 0);
  r.head = cube(g, 4, 4, 4, skin, 0, 18, 0); cube(r.head, 4.4, 1.4, 4.4, hair, 0, 2, 0); cube(r.head, 0.7, 0.7, 0.3, 0x090a10, 1, 0.3, 2.1);
  const limb = (w: number, h: number, c: string | number, x: number, y: number) => { const pv = new THREE.Group(); pv.position.set(x, y, 0); g.add(pv); cube(pv, w, h, w, c, 0, -h / 2, 0); return pv; };
  r.la = limb(2.5, 8, skin, -5.3, 16); r.ra = limb(2.5, 8, skin, 5.3, 16); r.ll = limb(3.5, 8, 0x3a2a20, -2, 8); r.rl = limb(3.5, 8, 0x3a2a20, 2, 8);
  g.rotation.order = 'YXZ'; g.scale.setScalar(0.58); // about 11.6 units tall, fits under a 14-unit doorway
  return r;
}
function makeBeast(c: string | number) {
  const g = new THREE.Group(), r: any = { g, legs: [] as any[] };
  cube(g, 7, 7, 14, c, 0, 8, 0);
  const h = cube(g, 6, 6, 6, c, 0, 10, 9); cube(h, 1, 3, 1, 0xddd6c8, -2, 4, 0); cube(h, 1, 3, 1, 0xddd6c8, 2, 4, 0); cube(h, 1.2, 1.2, 0.5, 0xff4040, 1.6, 1, 3.1);
  for (const [x, z] of [[-2.5, 4.5], [2.5, 4.5], [-2.5, -4.5], [2.5, -4.5]]) { const pv = new THREE.Group(); pv.position.set(x, 5, z); g.add(pv); cube(pv, 2, 5, 2, c, 0, -2.5, 0); r.legs.push(pv); }
  return r;
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const STEPS = [
  { a0: -2.5, a1: 0.65, tw: 1, col: 0xfff2b0, rz: 0.7 }, // horizontal slash
  { a0: 0.5, a1: -2.2, tw: -1, col: 0x9fe8ff, rz: -0.7 }, // upward diagonal
  { a0: -1.6, a1: -1.6, tw: 0, col: 0xff8a8a, rz: 0 }, // spinning finisher
];
/** prog is the 0..1 progress of the current swing, or null when not swinging. */
function pose(r: any, moving: boolean, t: number, prog: number | null, raise = false) {
  const fast = r.sprint ? 1 : 0, sw = moving ? Math.sin(t * (fast ? 15 : 10)) * (fast ? 1.1 : 0.9) : 0;
  if (r.legs) { r.legs.forEach((l: any, i: number) => { l.rotation.x = i % 2 ? -sw : sw; }); return; }
  r.ll.rotation.x = sw; r.rl.rotation.x = -sw; r.la.rotation.x = -sw; r.la.rotation.z = 0; r.ra.rotation.z = 0;
  r.torso.rotation.y = 0; r.torso.rotation.x = fast ? 0.35 : 0; r.g.rotation.x = r.slide ? -1.1 : 0;
  let ra = raise ? -2.6 : moving ? sw : 0, crescent = 0;
  if (r.drawn && prog === null && !moving && !raise) {
    switch (r.stance) { // battle stance, one per weapon discipline
      case 'duelist': ra = -0.55; r.torso.rotation.y = 0.3; break;
      case 'heavy_shoulder': ra = -2.3; r.torso.rotation.y = 0.15; break;
      case 'spear_guard': ra = -1.1; r.la.rotation.x = -0.9; break;
      case 'reverse_grip': ra = -0.7; r.torso.rotation.y = -0.3; break;
      case 'archer_draw': r.la.rotation.x = -1.55; ra = -1.35; break;
      case 'arcane_float': ra = -0.9; r.g.position.y += 0.6 + Math.sin(t * 2) * 0.4; break;
      case 'martial_boxer': ra = -1.2; r.la.rotation.x = -1.2; r.torso.rotation.y = Math.sin(t * 6) * 0.1; break;
    }
  }
  const st = STEPS[r.step ?? 0];
  if (prog !== null) {
    if (r.lunge && r.kind !== 'bow' && r.kind !== 'staff') { ra = -1.5; r.torso.rotation.x = 0.7; r.torso.rotation.y = lerp(0.9, -0.9, prog); crescent = Math.sin(Math.PI * prog); }
    else if (r.kind === 'bow') { r.la.rotation.x = -1.55; ra = -1.35; }
    else if (r.kind === 'staff') ra = -1.45 * Math.sin(Math.PI * prog);
    else if (prog < 0.25) { const k = prog / 0.25; ra = lerp(-0.55, st.a0, k); r.torso.rotation.y = 0.35 * st.tw * k; }
    else if (prog < 0.65) { const k = (prog - 0.25) / 0.4; ra = lerp(st.a0, st.a1, k * k); r.torso.rotation.y = lerp(0.35, -0.45, k) * st.tw; crescent = 1 - k; }
    else { const k = (prog - 0.65) / 0.35; ra = lerp(st.a1, -0.55, k); r.torso.rotation.y = -0.45 * st.tw * (1 - k); }
    if (r.step === 2 && r.kind !== 'bow' && r.kind !== 'staff') r.g.rotation.y += prog * Math.PI * 2;
  }
  r.ra.rotation.x = ra;
  if (r.gem) r.gem.material.emissive.setHex(prog !== null && prog > 0.2 && prog < 0.8 ? 0xaaf0ff : 0x2288aa);
  if (crescent > 0 && !r.cres) {
    r.cres = new THREE.Mesh(new THREE.TorusGeometry(12, 0.9, 4, 18, Math.PI * 0.8), new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, side: THREE.DoubleSide }));
    r.cres.position.set(0, 10, 10); r.cres.rotation.set(0.2, 0, 0.7); r.g.add(r.cres);
  }
  if (r.cres) { r.cres.visible = crescent > 0; r.cres.material.opacity = 0.8 * crescent; r.cres.material.color.setHex(st.col); r.cres.rotation.z = st.rz; }
  r.torso.scale.y = 1 + (moving ? 0 : Math.sin(t * 2) * 0.02);
}

/** Weapon in hand while in combat, sheathed across the back otherwise. */
function holds(r: any, w: string, drawn: boolean) {
  if (!r.wm || r.weapon !== w) {
    r.weapon = w; r.drawn = undefined; r.gem = null;
    if (r.wm) r.wm.parent?.remove(r.wm);
    (r.auraMeshes ?? []).forEach((a: any) => a.parent?.remove(a)); r.auraMeshes = [];
    const d = disciplineOf(w), m = (r.wm = new THREE.Group()), fx = w ? RANK_FX[rankOf(w)] : undefined;
    const glow = (parent: any, geo: any, x: number, y: number, z: number) => {
      const a = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.4, depthWrite: false }));
      a.position.set(x, y, z); a.visible = false; parent.add(a); r.auraMeshes.push(a); return a;
    };
    const tint = (mesh: any) => { if (fx) { mesh.material.color.setHex(fx.color); mesh.material.emissive.setHex(fx.emissive); mesh.material.metalness = fx.metal; } };
    r.kind = !w ? 'fist' : d === 'Archery' ? 'bow' : d === 'Spellcraft' || /Staff/.test(w) ? 'staff' : 'melee';
    r.stance = STANCE[d] ?? 'martial_boxer';
    if (r.kind === 'fist') {
      cube(m, 3, 3, 3, 0xddd6c8);
      glow(r.ra, new THREE.BoxGeometry(3.3, 3.3, 3.3), 0, -8, 0); glow(r.la, new THREE.BoxGeometry(3.3, 3.3, 3.3), 0, -8, 0);
    } else if (r.kind === 'bow') {
      const geo = new THREE.TorusGeometry(6, 0.4, 4, 12, Math.PI); geo.rotateZ(Math.PI / 2);
      const bow = new THREE.Mesh(geo, mat(0xa5703f)); bow.rotation.y = Math.PI / 2; bow.castShadow = true; m.add(bow); cube(m, 0.15, 12, 0.15, 0xeeeeee); tint(bow);
      const coat = glow(m, new THREE.TorusGeometry(6, 0.75, 6, 14, Math.PI), 0, 0, 0); coat.geometry.rotateZ(Math.PI / 2); coat.rotation.y = Math.PI / 2;
    } else if (r.kind === 'staff') {
      tint(cube(m, 0.8, 18, 0.8, 0x8a5e38, 0, 4, 0)); r.gem = cube(m, 2.2, 2.2, 2.2, 0x7fe0ff, 0, 13.5, 0, { emissive: 0x2288aa });
      glow(m, new THREE.BoxGeometry(1.5, 18.6, 1.5), 0, 4, 0); glow(m, new THREE.BoxGeometry(3.3, 3.3, 3.3), 0, 13.5, 0);
      if (rankOf(w) === 'SS') cube(m, 0.4, 18, 0.4, 0xfff2b0, 0, 4, 0, { emissive: 0xffa000 });
    } else {
      const len = d === 'Daggers' ? 6 : 12;
      tint(cube(m, 0.9, len, 1.6, 0xd7dde8, 0, len / 2 + 1, 0)); cube(m, 4, 0.8, 1, fx?.guard ?? 0x8a5e38, 0, 1, 0);
      if (d === 'Heavy Arms') cube(m, 6, 4, 1.4, 0xaab2c0, 0, len, 0);
      if (rankOf(w) === 'SS') cube(m, 0.4, len, 0.9, 0xfff2b0, 0, len / 2 + 1, 0, { emissive: 0xffa000 }); // radiant core
      glow(m, new THREE.BoxGeometry(1.7, len + 0.8, 2.5), 0, len / 2 + 1, 0);
      if (d === 'Heavy Arms') glow(m, new THREE.BoxGeometry(6.8, 4.8, 2.2), 0, len, 0);
    }
  }
  if (r.drawn === drawn) return;
  r.drawn = drawn;
  const m = r.wm; m.parent?.remove(m);
  if (r.kind === 'fist') { r.ra.add(m); m.position.set(0, -8, 0); m.rotation.set(0, 0, 0); }
  else if (drawn) { (r.kind === 'bow' ? r.la : r.ra).add(m); m.position.set(0, -7.5, 0.5); m.rotation.set(r.kind === 'bow' ? 0 : r.kind === 'staff' ? Math.PI / 2.4 : Math.PI / 2, 0, 0); }
  else { r.g.add(m); m.position.set(0, 12, -2.4); m.rotation.set(0, 0, 0.65); }
}
const tree = (parent: any, x: number, z: number, s = 1, y = 0) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  cube(g, 3, 14, 3, 0x6b4a2e, 0, 7, 0); cone(g, 11, 20, 0x1f5a32, 0, 22, 0); cone(g, 8, 18, 0x2a7040, 0, 34, 0);
  return g;
};

function flora(parent: any, x: number, z: number, s: number, kind: string, y: number) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  if (kind === 'dead') { // twisted ash tree
    cube(g, 2.6, 22, 2.6, 0x4a4540, 0, 11, 0).rotation.z = 0.12;
    for (const [bx, by, rz] of [[4, 17, -0.9], [-4, 13, 0.9], [3, 9, -0.7]]) cube(g, 1.4, 10, 1.4, 0x4a4540, bx, by, 0).rotation.z = rz;
  } else if (kind === 'pine') {
    cube(g, 2.6, 12, 2.6, 0x5a3f2a, 0, 6, 0);
    for (const [r, h, yy] of [[10, 14, 16], [8, 14, 25], [6, 12, 34], [4, 10, 42]]) cone(g, r, h, 0x1d5a3a, 0, yy, 0, 7);
  } else { // broad-canopy oak
    cube(g, 3, 13, 3, 0x6b4a2e, 0, 6.5, 0);
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(13, 0), mat(0x2f7a3f)); c.scale.y = 0.75; c.position.y = 22; c.castShadow = true; g.add(c);
  }
}
function buildProps(S: any, game: Game, grp: any) {
  S.flames = []; S.npcs = [];
  for (const t of game.props) {
    const g = new THREE.Group(); g.position.set(t.x, S.hy(t.x, t.y), t.y); grp.add(g);
    switch (t.kind) {
      case 'fire': {
        cube(g, 8, 1.6, 1.6, 0x6b4a2e, 0, 0.8, 0); cube(g, 1.6, 1.6, 8, 0x6b4a2e, 0, 1.6, 0);
        const flame = cone(g, 2.6, 7, 0xff8a2a, 0, 5, 0, 6); flame.material.emissive.setHex(0xff5a00);
        const light = new THREE.PointLight(0xff8a3a, 2.5, 110); light.position.y = 9; g.add(light); S.flames.push({ flame, light }); break;
      }
      case 'chest': cube(g, 10, 6, 7, 0x8a5e38, 0, 3, 0); cube(g, 10.4, 2.4, 7.4, 0xa5703f, 0, 7, 0); cube(g, 1.6, 3, 0.5, 0xe8c547, 0, 5, 3.6); break;
      case 'exit': {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 46, 20, 1, true), mat(0x22d3ee, { emissive: 0x22d3ee, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
        col.position.y = 23; g.add(col); const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 0.9, 8, 24), mat(0xc9f4ff, { emissive: 0x88ddee })); ring.rotation.x = Math.PI / 2; ring.position.y = 1; g.add(ring); break;
      }
      case 'npc': { const r = makeRig(0xb9a36a, 0xe4c4a8, 0x4a3a2a); g.add(r.g); S.npcs.push(r); break; }
      case 'timber': g.remove(); grp.remove(g); tree(grp, t.x, t.y, 1.5, S.hy(t.x, t.y)); break;
      case 'vein': cube(g, 16, 8, 14, 0x6d717c, 0, 4, 0); cube(g, 10, 7, 9, 0x868b97, 1, 10, 1); cube(g, 2, 8, 2, 0x7fe0ff, -2, 15, 0, { emissive: 0x2288aa }); cube(g, 2, 4, 2, 0xe8c547, 4, 12, 2); break;
      case 'herb': for (let i = 0; i < 4; i++) cone(g, 1.6, 6, 0x4caf50, (i - 1.5) * 3, 3, (i % 2) * 2, 5); break;
      case 'water': { const ring = new THREE.Mesh(new THREE.TorusGeometry(5, 0.4, 6, 20), mat(0xbfe9ff)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.4; g.add(ring); cube(g, 1.6, 1.6, 1.6, 0xe8453c, 0, 1, 0); break; }
      case 'anvil': cube(g, 6, 5, 6, 0x3b3f4a, 0, 2.5, 0); cube(g, 14, 4, 6, 0x8a8f9c, 0, 7, 0); break;
      case 'bench': cube(g, 16, 2, 8, 0xa5703f, 0, 8, 0); cube(g, 2, 8, 2, 0x6b4a2e, -6, 4, 0); cube(g, 2, 8, 2, 0x6b4a2e, 6, 4, 0); break;
      case 'loom': cube(g, 2, 18, 2, 0x8a5e38, -7, 9, 0); cube(g, 2, 18, 2, 0x8a5e38, 7, 9, 0); cube(g, 16, 2, 2, 0x8a5e38, 0, 18, 0); cube(g, 11, 10, 1, 0xc0a0d0, 0, 10, 0); break;
      case 'board': cube(g, 2, 14, 2, 0x6b4a2e, -8, 7, 0); cube(g, 2, 14, 2, 0x6b4a2e, 8, 7, 0); cube(g, 22, 12, 1.5, 0xa5703f, 0, 16, 0); cube(g, 6, 7, 0.5, 0xe8e0c8, -4, 16, 0.9); cube(g, 6, 6, 0.5, 0xe8e0c8, 5, 15, 0.9); break;
      case 'dungeon': cube(g, 24, 22, 8, 0x4d4b58, 0, 11, 0); cube(g, 14, 16, 8.4, 0x1a0f2e, 0, 8, 0); break;
    }
  }
}
function buildZone(S: any, game: Game) {
  const z = game.zone, wet = WATER.includes(z.id), town = HUBS.includes(z.id);
  S.hy = (x: number, zz: number) => terrainY(x, zz, z.id, town, wet);
  if (S.zone) S.scene.remove(S.zone);
  const grp = (S.zone = new THREE.Group()); S.scene.add(grp);
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d')!, k = 1024 / 640, R = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x * k, y * k, w * k, h * k); };
  R(0, 0, 640, 640, BIOMES[z.biome][0]);
  for (let i = 0; i < 500; i++) R(Math.random() * 640, Math.random() * 640, 7, 7, BIOMES[z.biome][1]);
  R(320, 0, 16, 640, '#6b5236'); R(0, 320, 640, 16, '#6b5236');
  if (town) R(32, 224, 352, 288, '#7b757d');
  if (wet) R(0, 528, 640, 16, '#c2a878');
  R(384, 96, 16, 16, '#5b2a3a');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(640, 640, 96, 96);
  geo.rotateX(-Math.PI / 2); geo.translate(320, 0, 320);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, S.hy(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  ground.receiveShadow = true; grp.add(ground);
  S.water = null;
  if (wet) {
    S.water = new THREE.Mesh(new THREE.PlaneGeometry(640, 96), new THREE.MeshStandardMaterial({ color: 0x2c7da0, roughness: 0.2, transparent: true, opacity: 0.88 }));
    S.water.rotation.x = -Math.PI / 2; S.water.position.set(320, -0.5, 592); grp.add(S.water);
    cube(grp, 32, 1.6, 112, 0x8a5e38, 176, 0.1, 584); cube(grp, 32, 1.6, 112, 0x8a5e38, 336, 0.1, 584);
  }
  for (const b of game.buildings) {
    cube(grp, b.w, 34, b.d, 0xc9b48a, b.x, 17, b.y); cube(grp, 8, 14, 1, 0x5a3d26, b.x, 7, b.y + b.d / 2 + 0.3);
    const pv = new THREE.Group(); pv.position.set(b.x, 34 + 11, b.y); pv.scale.x = b.w / b.d; grp.add(pv);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(b.d * 0.78, 22, 4), mat(b.roof)); roof.rotation.y = Math.PI / 4; roof.castShadow = true; pv.add(roof);
  }
  const kind = ['caelid', 'ashina', 'hirata', 'mibu'].includes(z.id) ? 'dead' : ['snow', 'stone'].includes(z.biome) ? 'pine' : 'oak';
  for (let k2 = 0; k2 < 90; k2++) {
    const x = ((k2 * 97 + 23) % 600) + 20, y = ((k2 * 57 + ((k2 * k2 * 13) % 160) + 17) % 600) + 20;
    if ((x < 400 && y > 180 && y < 540) || Math.abs(x - 328) < 24 || Math.abs(y - 328) < 24 || (wet && y > 500)) continue;
    flora(grp, x, y, 0.9 + (k2 % 5) * 0.12, kind, S.hy(x, y));
  }
  // landmarks: stone arches and rune obelisks on the crossroads, border boulders, lanterns in town, shore rocks
  const H = S.hy, at = (m: any, x: number, zz: number, rot = 0) => { m.position.set(x, H(x, zz), zz); m.rotation.y = rot; grp.add(m); return m; };
  for (const [ax, az, rot] of [[328, 140, 0], [328, 516, 0], [520, 328, Math.PI / 2]]) {
    const a = at(new THREE.Group(), ax, az, rot);
    cube(a, 5, 30, 5, 0x8d8a96, -18, 15, 0); cube(a, 5, 30, 5, 0x8d8a96, 18, 15, 0); cube(a, 42, 6, 7, 0x77747f, 0, 32, 0); cube(a, 12, 4, 8, 0x8d8a96, 0, 37, 0);
  }
  for (const [ox2, oz2] of [[300, 300], [356, 300], [300, 356], [356, 356]]) {
    const o = at(new THREE.Group(), ox2, oz2);
    cube(o, 5, 26, 5, 0x4a4858, 0, 13, 0); cube(o, 1.2, 14, 5.2, 0x22d3ee, 0, 14, 0, { emissive: 0x22d3ee }); cube(o, 5.2, 1.2, 1.2, 0x22d3ee, 0, 22, 0, { emissive: 0x22d3ee });
  }
  for (let i = 0; i < 36; i++) {
    const side = i % 4, along = (i * 53 + 17) % 600 + 20, depth = (i * 29) % 40 + 4, bx = side < 2 ? along : side === 2 ? depth : 640 - depth, bz = side < 2 ? (side ? 640 - depth : depth) : along;
    const r = 4 + (i % 5) * 2, rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat(0x6d717c)); rock.scale.y = 0.7; rock.castShadow = true;
    rock.position.set(bx, H(bx, bz) + r * 0.3, bz); rock.rotation.set(i, i * 2, 0); grp.add(rock);
  }
  if (town) for (const [lx, lz] of [[150, 314], [250, 342], [314, 420], [342, 260]]) {
    const l = at(new THREE.Group(), lx, lz);
    cube(l, 1.2, 16, 1.2, 0x5a3d26, 0, 8, 0); cube(l, 3, 3, 3, 0xffb060, 0, 17, 0, { emissive: 0xffa040 });
    const light = new THREE.PointLight(0xffb060, 1.4, 70); light.position.y = 18; l.add(light);
  }
  if (wet) for (let i = 0; i < 12; i++) {
    const rx2 = (i * 71 + 30) % 600 + 20; if ((rx2 > 150 && rx2 < 200) || (rx2 > 310 && rx2 < 360)) continue;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(3 + (i % 3), 0), mat(0x7d8088)); rock.position.set(rx2, H(rx2, 530) + 1, 524 + (i % 4) * 4); rock.castShadow = true; grp.add(rock);
  }
  buildProps(S, game, grp);
  const sky = new THREE.Color(BIOMES[z.biome][1]).lerp(new THREE.Color(0x9ec8ff), 0.7);
  S.scene.background = sky; S.scene.fog = new THREE.Fog(sky, 160, 520);
  S.grass.material.color = new THREE.Color(BIOMES[z.biome][1]).offsetHSL(0, 0.12, 0.08);
  S.zoneKey = z.id; S.propsRef = game.props; S.bRef = game.buildings;
}
const onPath = (game: Game, x: number, z: number, town: boolean, wet: boolean) =>
  (x >= 316 && x <= 340) || (z >= 316 && z <= 340) || (town && x > 28 && x < 388 && z > 220 && z < 516) || (wet && z > 524) || x < 0 || z < 0 || x > 640 || z > 640
  || game.buildings.some((b) => Math.abs(x - b.x) < b.w / 2 + 4 && Math.abs(z - b.y) < b.d / 2 + 4);

let S: any;
function init(overlay: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.id = 'gl'; document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 1, 1000);
  scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x3a4a2a, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 1, far: 400 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);
  const N = 2600, grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.6, 4, 3), mat(0x4caf50), N);
  grass.frustumCulled = false; scene.add(grass);
  const seeds = Array.from({ length: N }, () => [Math.random() * 300, Math.random() * 300, 0.6 + Math.random() * 1.2, Math.random() * 6]);
  let drag = false;
  overlay.addEventListener('pointerdown', (e) => { if (e.button === 2) { drag = true; overlay.setPointerCapture(e.pointerId); } });
  overlay.addEventListener('pointerup', () => { drag = false; });
  overlay.addEventListener('pointermove', (e) => { if (drag || cam.shiftLock) cam.yaw -= e.movementX * 0.006; });
  lockEl = overlay;
  document.addEventListener('pointerlockchange', () => { cam.shiftLock = document.pointerLockElement === overlay; });
  overlay.addEventListener('wheel', (e) => { cam.zoom = Math.max(0.5, Math.min(2, cam.zoom * (1 + e.deltaY * 0.001))); e.preventDefault(); }, { passive: false });
  addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('game') || document.querySelector('dialog')) return;
    if (e.key === '[') cam.yaw -= 0.15; if (e.key === ']') cam.yaw += 0.15;
  });
  S = { renderer, scene, camera, sun, grass, seeds, rigs: new Map(), foes: new Map(), v: new THREE.Vector3(), dummy: new THREE.Object3D(), zoneKey: '', ghosts: [] };
}
const classOf = (race: string) => /Mage|Rogue/.exec(race)?.[0] ?? 'Warrior';

export function render(game: Game, g: CanvasRenderingContext2D, w: number, h: number) {
  if (!S) init(g.canvas);
  const s = game.s, p = s.position, z = game.zone, t = performance.now() / 1000, town = HUBS.includes(z.id), wet = WATER.includes(z.id);
  if (S.zoneKey !== z.id || S.propsRef !== game.props || S.bRef !== game.buildings) buildZone(S, game);
  const { renderer, camera, scene } = S;
  if (S.w !== w || S.h !== h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); S.w = w; S.h = h; }

  // over-the-shoulder camera
  const ox = (6.8 * Math.cos(cam.yaw) + 23 * Math.sin(cam.yaw)) * cam.zoom, oz = (-6.8 * Math.sin(cam.yaw) + 23 * Math.cos(cam.yaw)) * cam.zoom, len = Math.hypot(ox, oz);
  cam.fx = -ox / len; cam.fz = -oz / len;
  const gy = S.hy(p.x, p.y); S.gy = (S.gy ?? gy) + (gy - (S.gy ?? gy)) * 0.15; // ride the terrain smoothly
  S.ty = (S.ty ?? 7.2) + (7.2 + game.z * 0.5 - (S.ty ?? 7.2)) * 0.2;
  camera.position.set(p.x + ox, S.gy + 13.5 * cam.zoom, p.y + oz);
  camera.lookAt(p.x - cam.fz * 3.6, S.gy + S.ty, p.y + cam.fx * 3.6);
  S.sun.position.set(p.x + 90, 150, p.y + 60); S.sun.target.position.set(p.x, 0, p.y);

  // grass blades wrap around the player
  const R = 150, wrap = (v: number, c: number) => c + ((((v - c + R) % (2 * R)) + 2 * R) % (2 * R)) - R;
  S.seeds.forEach(([sx, sz, hh, ph]: number[], i: number) => {
    const x = wrap(sx + Math.floor(p.x / 300) * 300, p.x), zz = wrap(sz + Math.floor(p.y / 300) * 300, p.y), d = S.dummy;
    if (onPath(game, x, zz, town, wet)) d.scale.set(0, 0, 0);
    else { d.position.set(x, S.hy(x, zz) + 2 * hh, zz); d.rotation.set(0, ph, Math.sin(t * 1.6 + x * 0.08) * 0.28); d.scale.set(1, hh, 1); }
    d.updateMatrix(); S.grass.setMatrixAt(i, d.matrix);
  });
  S.grass.instanceMatrix.needsUpdate = true;
  S.flames.forEach((f: any, i: number) => { f.light.intensity = 2.2 + Math.sin(t * 12 + i) * 0.6 + Math.random() * 0.3; f.flame.scale.y = 1 + Math.sin(t * 14 + i) * 0.2; });
  if (S.water) S.water.material.color.setHSL(0.55, 0.5, 0.36 + 0.05 * Math.sin(t * 2));
  S.npcs.forEach((r: any) => pose(r, false, t, null));

  // characters
  const seen = new Set<any>();
  const place = (key: any, make: () => any, x: number, y: number, face: number, moving: boolean, prog: number | null, lift = 0, opts: any = {}) => {
    let r = S.rigs.get(key);
    if (!r) { r = make(); S.rigs.set(key, r); scene.add(r.g); }
    seen.add(key);
    const moved = Math.hypot((r.lx ?? x) - x, (r.ly ?? y) - y) > 0.05; r.lx = x; r.ly = y;
    r.g.position.set(x, S.hy(x, y) + lift, y); r.g.rotation.y = face;
    r.moved = moving || moved; r.step = opts.step ?? 0; r.sprint = !!opts.sprint; r.slide = !!opts.slide; r.lunge = !!opts.lunge;
    if (!r.dummy) pose(r, r.moved, t, prog);
    return r;
  };
  const faceTo = (x: number, y: number) => Math.atan2(x, y);
  const me = place('me', () => makeRig(TUNIC[s.mainClass], 0xe4c4a8, s.mainClass === 'Warrior' ? 0x6b3f22 : TUNIC[s.mainClass]), p.x, p.y, faceTo(game.face.x, game.face.y), !!(game.input.x || game.input.y), game.slashT > 0 ? 1 - game.slashT / game.slashMax : null, game.z, { step: game.slashStep, sprint: game.sprinting, slide: game.slideT > 0, lunge: game.runAtkT > 0 });
  holds(me, s.weapon ?? '', game.weaponDrawn);
  if (game.z > 0.2 && game.slashT <= 0) { // airborne pose
    me.la.rotation.set(-0.6, 0, -0.8); me.ra.rotation.set(-0.6, 0, 0.8); me.ll.rotation.x = -0.5; me.rl.rotation.x = 0.4;
  }
  me.torso.material.color.set(s.equippedGear.chest ? hashColor(s.equippedGear.chest) : TUNIC[s.mainClass]);
  if (me.helm !== (s.equippedGear.head ?? '')) { if (me.helmMesh) me.head.remove(me.helmMesh); me.helm = s.equippedGear.head ?? ''; me.helmMesh = me.helm ? cube(me.head, 4.8, 2.2, 4.8, hashColor(me.helm).getHex(), 0, 2.3, 0) : null; }
  (me.auraMeshes ?? []).forEach((a: any) => { a.visible = game.auraActive > 0; a.material.color.setHex(AURA[s.mainClass]); a.material.opacity = 0.34 + 0.14 * Math.sin(t * 7); });
  const ms = t * 1000; // afterimage trail for dodges and slides
  if ((game.dodgeT > 0 || game.slideT > 0) && ms - (S.ghostAt ?? 0) > 40) {
    S.ghostAt = ms;
    const gh = me.g.clone(true);
    gh.traverse((m: any) => { if (m.material) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.35; if (m.material.emissive) m.material.emissive.setHex(0x3366ff); } });
    gh.userData.at = ms; scene.add(gh); S.ghosts.push(gh);
  }
  S.ghosts = S.ghosts.filter((gh: any) => {
    const age = ms - gh.userData.at;
    if (age > 300) { scene.remove(gh); return false; }
    gh.traverse((m: any) => { if (m.material) m.material.opacity = 0.35 * (1 - age / 300); });
    return true;
  });
  if (game.parryT > 0) { if (!me.shield) { me.shield = cube(me.g, 12, 14, 0.8, 0x9fe8ff, 0, 12, 6, { transparent: true, opacity: 0.5, emissive: 0x66ccee }); } me.shield.visible = true; } else if (me.shield) me.shield.visible = false;
  for (const o of game.peers) {
    const c = classOf(o.race), r = place(o.id, () => makeRig(TUNIC[c], 0xe4c4a8, TUNIC[c]), o.x, o.y, 0, false, o.attacking ? (t * 3.5) % 1 : null);
    if (o.attacking) r.until = t + 4;
    holds(r, o.weapon === 'Unarmed' ? '' : o.weapon, t < (r.until ?? 0));
  }
  if (s.companionState?.hp) place('pal', () => makeRig(0xc0628a, 0xe4c4a8, 0x4a3a2a), game.pal.x, game.pal.y, faceTo(game.pal.x - p.x, game.pal.y - p.y) + Math.PI, false, null);
  for (const f of game.foes) {
    if (f.hp <= 0) continue;
    const beast = BESTIARY[f.boss ?? f.name ?? z.enemy]?.category === 'Beasts & Monsters';
    const r = place(f, () => {
      if (f.kind === 'dummy') { const o = { g: new THREE.Group(), ra: null, torso: null } as any; cube(o.g, 2, 16, 2, 0x6b4a2e, 0, 8, 0); cube(o.g, 14, 2, 2, 0x6b4a2e, 0, 14, 0); cube(o.g, 7, 8, 7, 0xc9a45c, 0, 12, 0); o.dummy = true; return o; }
      const o = beast ? makeBeast(f.boss ? 0x5a1a2a : 0x7a5a3a) : makeRig(f.boss ? 0x8a1f3a : 0x5a4030, z.enemy === 'Goblin' && !f.boss ? 0x6fa04a : 0x9a7a62, 0x222222);
      if (!beast) { cube(o.head, 0.9, 2.4, 0.9, 0xddd6c8, -2.2, 2.6, 0); cube(o.head, 0.9, 2.4, 0.9, 0xddd6c8, 2.2, 2.6, 0); }
      if (f.boss) { o.g.scale.setScalar(beast ? 1.9 : 1.15); cube(o.head ?? o.g, 4.6, 1.2, 4.6, 0xe8c547, 0, 3.4, 0, { emissive: 0x806000 }); }
      return o;
    }, f.x, f.y, faceTo(p.x - f.x, p.y - f.y), false, null);
    if (!r.dummy) { pose(r, r.moved, t, null, !!f.hot); r.g.rotation.z = f.stagger > 0 ? 0.35 : 0; }
    const flash = performance.now() - (f.hurt ?? 0) < 90;
    r.g.traverse((m: any) => { if (m.material?.emissive && !m.material.transparent) m.material.emissive.setHex(flash ? 0xffffff : f.stagger > 0 ? 0x665500 : m.material.userData.base ?? 0); });
  }
  for (const [key, r] of S.rigs) if (!seen.has(key)) { scene.remove(r.g); S.rigs.delete(key); }
  renderer.render(scene, camera);

  // overlay: bars, telegraph rings, labels
  g.clearRect(0, 0, w, h);
  if (cam.shiftLock) { // shift lock reticle
    g.lineWidth = 5; g.strokeStyle = OUT; g.beginPath(); g.arc(w / 2, h / 2, 11, 0, 7); g.stroke(); g.fillStyle = OUT; g.beginPath(); g.arc(w / 2, h / 2, 4, 0, 7); g.fill();
    g.lineWidth = 2; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, h / 2, 11, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, h / 2, 2, 0, 7); g.fill();
  }
  g.textAlign = 'center'; g.font = "12px 'Pixelify Sans', monospace";
  const proj = (x: number, y: number, zz: number): [number, number, boolean] => { S.v.set(x, y + S.hy(x, zz), zz).project(camera); return [(S.v.x * 0.5 + 0.5) * w, (-S.v.y * 0.5 + 0.5) * h, S.v.z < 1]; };
  const text = (sx: number, sy: number, str: string, color: string) => { g.fillStyle = OUT; g.fillText(str, sx + 1, sy + 1); g.fillStyle = color; g.fillText(str, sx, sy); };
  const arc = (sx: number, sy: number, r: number, ratio: number, from: number, span: number) => {
    g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = OUT; g.beginPath(); g.arc(sx, sy, r, from, from + span); g.stroke();
    g.lineWidth = 4; g.strokeStyle = '#22c55e'; g.beginPath(); g.arc(sx, sy, r, from, from + span * Math.max(0.001, ratio)); g.stroke();
  };
  for (const f of game.foes) {
    if (f.hp <= 0) continue;
    const top = f.boss ? 28 : 18, [sx, sy, ok] = proj(f.x, top, f.y);
    if (!ok) continue;
    const name = f.kind === 'dummy' ? 'Training Dummy' : `${f.name ?? z.enemy} Lv. ${z.tier + 1}`;
    text(sx, sy - 14, name, f.boss ? '#e8c547' : '#f87171');
    arc(sx, sy + 14, 24, f.hp / (f.max || f.hp), Math.PI * 1.2, Math.PI * 0.6);
    if (f.mobSkill && f.kind !== 'dummy') { g.font = "10px 'Pixelify Sans', monospace"; text(sx, sy + 6, `[${f.mobSkill}]`, '#9ca3af'); g.font = "12px 'Pixelify Sans', monospace"; }
    if (f.hot && f.windMax) { // concentric parry telegraph: red ring shrinks onto the white baseline
      const [cx, cy] = proj(f.x, 6, f.y), prog = Math.min(1, 1 - f.wind / f.windMax);
      if (f.amber) { // amber flash: dodge only, cannot be parried
        g.fillStyle = `rgba(251,191,36,${0.2 + 0.2 * Math.sin(t * 20)})`; g.beginPath(); g.arc(cx, cy, 52, 0, 7); g.fill();
        g.lineWidth = 3; g.strokeStyle = '#fbbf24'; g.stroke();
      } else {
        g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 28, 0, 7); g.stroke();
        g.strokeStyle = '#ef4444'; g.beginPath(); g.arc(cx, cy, 76 - 48 * prog, 0, 7); g.stroke();
      }
    }
  }
  { const [sx, sy, ok] = proj(p.x + cam.fz * 5, 16, p.y - cam.fx * 5); // left shoulder: HP arc and diamond
    if (ok) {
      const ratio = Math.max(0, Math.min(1, s.currentHp / s.stats.health)), a = Math.PI * 1.1 + Math.PI * 0.8 * ratio;
      arc(sx, sy, 22, ratio, Math.PI * 1.1, Math.PI * 0.8);
      g.save(); g.translate(sx + 22 * Math.cos(a), sy + 22 * Math.sin(a)); g.rotate(Math.PI / 4); g.shadowColor = '#4ade80'; g.shadowBlur = 10; g.fillStyle = '#86efac'; g.fillRect(-4, -4, 8, 8); g.restore();
    } }
  for (const t2 of game.props) {
    const d = Math.hypot(t2.x - p.x, t2.y - p.y), [sx, sy, ok] = proj(t2.x, t2.kind === 'timber' ? 50 : 26, t2.y);
    if (!ok) continue;
    if (t2.to) text(sx, sy, ZONES[t2.to].name, '#c9f4ff');
    else if (d <= 48) text(sx, sy, `${LABEL[t2.kind] ?? ''}${d <= 20 ? ' [E]' : ''}`, '#e2e8f0');
  }
  for (const o of game.peers) { const [sx, sy, ok] = proj(o.x, 16, o.y); if (ok) { text(sx, sy - 10, `${o.name} Lv${o.level}`, '#a7f3d0'); arc(sx, sy + 8, 20, o.hp / (o.maxHp || 1), Math.PI * 1.2, Math.PI * 0.6); } }
  const now = performance.now();
  game.fx = game.fx.filter((e) => now - e.at < 700);
  game.rings = game.rings.filter((e) => now - e.at < 350);
  for (const e of game.rings) {
    const k = (now - e.at) / 350, [cx, cy, ok] = proj(e.x, 1, e.y), [ex] = proj(e.x + e.r * k, 1, e.y);
    if (ok) { g.globalAlpha = 1 - k; g.lineWidth = 4; g.strokeStyle = e.col; g.beginPath(); g.arc(cx, cy, Math.abs(ex - cx) + 4, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }
  for (const e of game.fx) { const [sx, sy, ok] = proj(e.x, 18 + (now - e.at) / 25, e.y); if (ok) text(sx, sy, e.text, '#fde047'); }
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
