import type { Track } from '../types/game';
export const DISCIPLINES = ['Swordsmanship', 'Heavy Arms', 'Polearms', 'Daggers', 'Archery', 'Spellcraft', 'Unarmed'];
export const TECHNIQUES = ['Basic Strike', 'Parry & Deflect', 'Evasive Step'];
const need = (level: number) => 50 * (level + 1);
/** Adds practice XP (Human +10%). Returns the new level if it rose. */
export function train(book: Record<string, Track>, key: string, amount: number): number | null {
  const t = (book[key] ??= { level: 0, xp: 0 });
  const before = t.level;
  t.xp += Math.round(amount * 1.1);
  while (t.xp >= need(t.level)) { t.xp -= need(t.level); t.level++; }
  return t.level > before ? t.level : null;
}
export const masteryRows = (book: Record<string, Track>, keys: string[]) => keys.map((k) => {
  const t = book[k] ?? { level: 0, xp: 0 };
  return `<p class="text-sm">${k}: level ${t.level}<progress class="w-full" max="${need(t.level)}" value="${t.xp}"></progress></p>`;
}).join('');
