import { leagueOf } from "@/content/teams";
import { REST, leagueOvr } from "@/content/tuning";
import { clamp } from "../match/performance";
import type { GameState } from "../model/types";

// 타자가 이번 경기를 쉴 확률. 주전 여부, 포지션, 내구성, 피로를 함께 본다
export function restChance(state: GameState): number {
  const { player } = state;
  if (player.playerType !== "batter") return 0;

  const position = player.position === "C" ? REST.catcherChance : 0;
  const worn = (REST.durabilityFrom - player.attributes.durability) * REST.perDurability;
  const tired = Math.max(0, state.status.fatigue - REST.fatigueFrom) * REST.perFatigue;
  const bench = Math.max(0, leagueOvr(leagueOf(state.teamCode), state.level) + REST.regularMargin - state.ovr) * REST.perOvrBelowRegular;
  return clamp(REST.baseChance + position + worn + tired + bench, REST.minChance, REST.maxChance);
}
