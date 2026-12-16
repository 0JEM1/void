import type { Primary, Stats } from '../types/game';
export type TraitKey = 'damage' | 'speed' | 'staRegen' | 'mpRegen' | 'crit';
export interface Trait { name: string; tier: number; fx: Partial<Record<TraitKey, number>> }
const STATS: Primary[] = ['str', 'agi', 'con', 'int', 'wis', 'lck'];
/** One trait per stat, then pairs, triples and all six: every 25 to 35 points of the weakest stat adds a tier, with no cap. */
const SOLO: Record<Primary, [string, TraitKey, number]> = {
  str: ['Ironarm', 'damage', 0.04], agi: ['Windfoot', 'speed', 0.03], con: ['Stoneblood', 'staRegen', 0.1],
  int: ['Arcane Conduit', 'mpRegen', 0.125], wis: ['Quiet Mind', 'mpRegen', 0.06], lck: ['Fortune’s Favourite', 'crit', 0.02],
};
const WORD: Record<Primary, string> = { str: 'Might', agi: 'Swiftness', con: 'Resolve', int: 'Intellect', wis: 'Insight', lck: 'Fortune' };
const PAIRS: Record<string, string> = {
  'str-agi': 'Duelist’s Grace', 'str-con': 'Juggernaut Frame', 'str-int': 'Runebreaker', 'str-wis': 'Sage Warrior', 'str-lck': 'Gambler’s Fist',
  'agi-con': 'Marathon Heart', 'agi-int': 'Quicksilver Mind', 'agi-wis': 'Still Water', 'agi-lck': 'Phantom Step', 'con-int': 'Warded Body',
  'con-wis': 'Ironwill', 'con-lck': 'Lucky Survivor', 'int-wis': 'Oracle’s Insight', 'int-lck': 'Starcaller', 'wis-lck': 'Fateweaver',
};
const LABEL: Record<TraitKey, string> = { damage: 'damage', speed: 'move speed', staRegen: 'stamina regeneration', mpRegen: 'mana regeneration', crit: 'critical chance' };
const subsets = (size: number) => STATS.reduce<Primary[][]>((acc, s) => acc.concat(acc.filter((a) => a.length < size).map((a) => [...a, s])), [[]]).filter((a) => a.length === size);
const SETS = [...subsets(1), ...subsets(2), ...subsets(3)];
const roman = (n: number) => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] ?? String(n);
const add = (fx: Trait['fx'], k: TraitKey, v: number) => { fx[k] = (fx[k] ?? 0) + v; };

export function activeTraits(x: Stats): Trait[] {
  const out: Trait[] = [];
  for (const set of SETS) {
    const tier = Math.floor(Math.min(...set.map((k) => x[k])) / [0, 25, 30, 35][set.length]);
    if (tier < 1) continue;
    const fx: Trait['fx'] = {}, scale = set.length === 1 ? 1 : set.length === 2 ? 0.6 : 0.45;
    for (const k of set) add(fx, SOLO[k][1], SOLO[k][2] * tier * scale);
    const name = set.length === 1 ? SOLO[set[0]][0] : set.length === 2 ? PAIRS[set.join('-')] : `Triune of ${set.map((k) => WORD[k]).join(', ').replace(/, ([^,]*)$/, ' and $1')}`;
    out.push({ name: `${name} ${roman(tier)}`, tier, fx });
  }
  const all = Math.floor(Math.min(...STATS.map((k) => x[k])) / 25) - 2;
  if (all >= 1) {
    const fx: Trait['fx'] = {};
    for (const k of ['damage', 'speed', 'staRegen', 'mpRegen'] as TraitKey[]) add(fx, k, 0.04 * all);
    add(fx, 'crit', 0.01 * all);
    out.push({ name: `Transcendent Sovereign ${roman(all)}`, tier: all, fx });
  }
  return out;
}
/** Multipliers for damage, speed and the regeneration rates, and an additive critical chance. */
export function traitFx(x: Stats) {
  const t = { damage: 1, speed: 1, staRegen: 1, mpRegen: 1, crit: 0 };
  for (const tr of activeTraits(x)) for (const [k, v] of Object.entries(tr.fx) as [TraitKey, number][]) t[k] += v;
  return t;
}
export const traitNote = (t: Trait) => Object.entries(t.fx).map(([k, v]) => `+${(v * 100).toFixed(k === 'crit' ? 1 : 0)}% ${LABEL[k as TraitKey]}`).join(', ');
