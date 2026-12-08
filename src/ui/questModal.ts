import { GUILD_QUESTS } from '../data/factions';
import { CATALOG, generateTownHallContracts } from '../data/quests';
import { ZONES } from '../data/worldMap';
import type { Game } from '../game/engine';
import type { ActiveQuest, QuestDefinition } from '../types/game';
import { click, esc, modal } from './dom';
type Tab = 'Active' | 'Available' | 'Archive';
export function openQuests(game: Game, source?: 'board' | 'npc') {
  const { body } = modal(source === 'board' ? 'Town Hall' : 'Quest journal');
  const s = game.s, zone = s.currentZoneId;
  // unaccepted, expired contracts are replaced with new ones
  let board = (s.townHallBoard[zone] ?? []).filter((c) => c.expiresAtInGameMinutes > s.inGameMinutes);
  if (source === 'board') board = s.townHallBoard[zone] = [...board, ...generateTownHallContracts(zone, s.inGameMinutes)].slice(0, 3);
  const taken = (id: string) => s.completedQuests.includes(id) || s.failedQuests.includes(id) || s.activeQuests.some((q) => q.id === id);
  const offers: QuestDefinition[] = source ? [...Object.values(CATALOG).filter((q) => q.giverZoneId === zone && (!q.requires || s.completedQuests.includes(q.requires))), ...(source === 'board' && game.rep() > -10 ? board : [])].filter((q) => !taken(q.id) && (!GUILD_QUESTS[q.id] || (s.reputation[GUILD_QUESTS[q.id]] ?? 0) >= 25)) : [];
  const canTurnIn = (q: ActiveQuest) => game.ready(q) && (q.category === 'Town Hall' ? source === 'board' && q.giverZoneId === zone : source === 'board' || (source === 'npc' && q.giverZoneId === zone));
  const left = (q: QuestDefinition & { expiresAtInGameMinutes?: number }) => (q.expiresAtInGameMinutes ? `, ${Math.max(0, Math.ceil(q.expiresAtInGameMinutes - s.inGameMinutes))} in-game minutes left` : '');
  const card = (q: QuestDefinition, extra: string) => `<section class="border border-violet-900 p-2"><h3>${esc(q.title)}</h3><p class="text-sm">${q.category}. ${esc(q.summary)}<br>Target: ${esc(ZONES[q.targetZoneId].name)}. Reward: ${q.xpReward} XP, ${q.goldReward} gold${left(q)}</p>${extra}</section>`;
  const draw = (tab: Tab) => {
    const content = tab === 'Active'
      ? s.activeQuests.map((q) => card(q, `<progress class="w-full" max="${q.requiredCount}" value="${q.progress}"></progress><p>${esc(q.targetName)} ${q.progress}/${q.requiredCount}${game.ready(q) ? ', ready to turn in' : ''}</p>${canTurnIn(q) ? `<button class="btn" data-turn="${esc(q.id)}">Turn in</button>` : ''}`)).join('') || '<p>No active quests.</p>'
      : tab === 'Available'
        ? offers.filter((q) => !taken(q.id)).map((q) => card(q, `<button class="btn" data-take="${esc(q.id)}">Accept</button>`)).join('') || `<p>${source ? 'No work here right now.' : 'Talk to an NPC or a Town Hall board to find work.'}</p>`
        : `<h3>Completed</h3>${s.completedQuests.map((id) => `<p>${esc(CATALOG[id]?.title ?? id)}</p>`).join('')}<h3>Failed</h3>${s.failedQuests.map((id) => `<p>${esc(id)}</p>`).join('')}`;
    body.innerHTML = `<div class="flex gap-2">${(['Active', 'Available', 'Archive'] as Tab[]).map((t) => `<button class="btn" data-tab="${t}" aria-pressed="${t === tab}">${t}</button>`).join('')}</div>${content}`;
    click(body, '[data-tab]', (el) => draw(el.dataset.tab as Tab));
    click(body, '[data-take]', (el) => { game.accept(offers.find((q) => q.id === el.dataset.take)!); draw('Active'); });
    click(body, '[data-turn]', (el) => { game.turnIn(el.dataset.turn!); draw('Active'); });
  };
  draw(source && !s.activeQuests.some(canTurnIn) ? 'Available' : 'Active');
}
