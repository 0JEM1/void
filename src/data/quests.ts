import type { QuestCategory, QuestDefinition, TownHallContract } from '../types/game';
import { ZONES } from './worldMap';
export const HUBS = ['lannegar', 'limgrave', 'castle', 'ashina', 'swilvane'];
// id|title|category|giver|target|type|targetName|count|reward tier|summary
const TABLE = `letter|The Unsealed Letter|Story|forest_road|forest_road|kill|Goblin|3|1|Clear the goblin ambush, then reach Harrowmere Vale.
key|A Key Unforgotten|Story|lannegar|limgrave|reach_zone|Valenreach Harbor|1|2|Investigate the ruins of Valenreach Harbor.
shards|The Splintered Seal|Story|limgrave|castle|interact|Arcane seal|1|4|Ask about the arcane seal at the castle.
amarisa|Where Is the Missing Warden?|Story|ashina|arun|reach_zone|Everroot|1|6|Follow the signal to the Everroot.
ark|The Ark of Veyrun|Story|arun|giants|kill|Fire Monk|3|9|Win the Ark's key to open Stormwreck Citadel.
honor|The Shieldbearer's Oath|Companion|limgrave|limgrave|kill|Ruin Soldier|3|3|Aid Marrowyn against the soldiers.
faith|The Lost Sunmark|Companion|altus|altus|collect|Holy Symbol|1|5|Recover Thessaly's Holy Symbol from a chest.
book|The Misplaced Tome|Guild|hogsmeade|hogsmeade|collect|Lost book|1|2|Wizard's Guild: find the book in a chest.
outpost|Hold the Watchpost|Guild|outskirts|outskirts|kill|Cindervault Soldier|3|3|Warrior's Guild: hold the outpost.
smugglers|Smugglers After Dark|Guild|coast|coast|interact|Smuggler contact|1|3|Veilhand House: meet the contact.
hunt|Goblin Hunt|Side|forest_road|forest_road|kill|Goblin|3|1|Thin out the goblins.
seed|The Seed of Trust|Side|castle|shogwarts|interact|Herbalist|1|2|Visit the herbalist to the south.
lore|Forgotten Lore|Side|arun|spriggan|collect|Old tablet|1|5|Search the Spriggan ruins.
river|The Poisoned River|Side|swilvane|undine|kill|Water Sprite|3|4|Cleanse the Undine waters.
abbey|The Hollow Abbey|Side|ashina|senpou|kill|Warrior Monk|3|6|Break the curse on the temple.
weapons|The Hallowed Arms|Side|ashina|hirata|collect|Sacred blade|1|4|Recover a blade from the estate.
codex|The Vellum Codex|Side|limgrave|liurnia|collect|Codex|1|4|Find the codex in the marshes.`;
export const CATALOG: Record<string, QuestDefinition> = {};
for (const row of TABLE.split('\n')) {
  const [id, title, category, giverZoneId, targetZoneId, type, targetName, count, tier, summary] = row.split('|');
  CATALOG[id] = { id, title, category: category as QuestCategory, giverZoneId, targetZoneId, objectiveType: type as QuestDefinition['objectiveType'],
    targetName, requiredCount: +count, xpReward: +tier * 2500, goldReward: +tier * 25, summary };
}
['letter', 'key', 'shards', 'amarisa', 'ark'].forEach((id, i, chain) => { if (i) CATALOG[id].requires = chain[i - 1]; });
CATALOG.letter.thenReachZoneId = 'lannegar';
CATALOG.ark.unlocksZoneId = 'azula';
export function generateTownHallContracts(zoneId: string, now: number): TownHallContract[] {
  const targets = [zoneId, ...ZONES[zoneId].exits].map((id) => ZONES[id]).filter((z) => z.tier > 0 && z.id !== 'azula');
  return [0, 1, 2].map((i) => {
    const z = targets[Math.floor(Math.random() * targets.length)];
    const kill = Math.random() < 0.7;
    const title = kill ? `Bounty: Slay ${z.enemy}s in ${z.name}` : `Errand: Carry word to ${z.name}`;
    return { id: `${title} #${Math.floor(now)}-${i}`, title, category: 'Town Hall', giverZoneId: zoneId, targetZoneId: z.id,
      objectiveType: kill ? 'kill' : 'interact', targetName: kill ? z.enemy : 'Local contact', requiredCount: kill ? 3 : 1,
      xpReward: z.tier * 1500, goldReward: z.tier * 20, summary: kill ? 'Defeat 3 and report back.' : 'Talk to the local and report back.',
      expiresAtInGameMinutes: now + 360 + Math.floor(Math.random() * 361) };
  });
}
