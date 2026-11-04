import { INJURIES } from "@/content/injuries";
import { INJURY } from "@/content/tuning";
import type { MatchRole } from "../match/matchSimulator";
import type { InjuryRecord, Player } from "../model/types";
import { getAttribute } from "../player/attributes";
import { chance, intBetween, pick, weightedPick, type Rng } from "../rng/rng";

// 이번 경기에서 부상당할 확률 (GAME_RULES 3.6)
export function injuryChance(fatigue: number, durability: number, role: MatchRole): number {
  const byFatigue = Math.pow(2, (fatigue - INJURY.referenceFatigue) / INJURY.fatigueDoubling);
  const byDurability = Math.pow(2, -(durability - INJURY.referenceDurability) / INJURY.durabilityHalving);
  return Math.min(INJURY.maxChance, INJURY.baseChance * INJURY.roleMultiplier[role] * byFatigue * byDurability);
}

// 경기에 나간 뒤 부상 여부를 정한다. 부상이면 종류와 결장 경기 수를 돌려준다
export function rollInjury(
  rng: Rng,
  player: Player,
  fatigue: number,
  role: MatchRole,
  gameNumber: number,
): InjuryRecord | null {
  if (!chance(rng, injuryChance(fatigue, getAttribute(player, "durability"), role))) return null;

  const severity = weightedPick(rng, INJURY.severityWeights);
  const [minGames, maxGames] = INJURY.games[severity];
  return {
    code: pick(rng, INJURIES[player.playerType][severity]).code,
    gameNumber,
    games: intBetween(rng, minGames, maxGames),
  };
}
