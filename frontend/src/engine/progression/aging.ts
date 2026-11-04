import { AGING, GROWTH } from "@/content/tuning";
import type { GameState } from "../model/types";
import { attributeKeys, calculateOvr, lowerAttribute, raiseAttribute } from "../player/attributes";
import type { Rng } from "../rng/rng";
import { growthMultiplier, randomRound } from "./growth";

// 시즌이 바뀔 때 나이에 따른 자연 성장과 황혼기 감소 (수치는 임시)
export function applyAging(draft: GameState, rng: Rng): void {
  let player = draft.player;
  const keys = attributeKeys(player);

  if (draft.age <= GROWTH.naturalGrowthUntil) {
    for (const key of keys) {
      if (key === "durability") continue;
      const growth = GROWTH.naturalGrowth * growthMultiplier(player, key, draft.age);
      player = raiseAttribute(player, key, randomRound(rng, growth));
    }
  }

  // 내구성은 다른 능력치보다 일찍부터 천천히 줄어든다
  if (draft.age >= AGING.durability.declineFrom) {
    const loss = (draft.age - AGING.durability.declineFrom + 1) * AGING.durability.declinePerYear;
    player = lowerAttribute(player, "durability", randomRound(rng, loss));
  }

  if (draft.age >= AGING.declineFrom) {
    // 나이가 들수록 해마다 더 많이 떨어지고, 은퇴 권고를 거절할수록 더 커진다 (GAME_RULES 2.4)
    const yearly =
      (draft.age - AGING.declineFrom + 1) *
      AGING.declinePerYear *
      (1 + draft.retirementRefusals * AGING.refusalDeclineBonus);
    for (const key of keys) {
      if (key === "durability") continue;
      player = lowerAttribute(player, key, randomRound(rng, yearly * AGING.attributeRates[key]));
    }
  }

  draft.player = player;
  draft.ovr = calculateOvr(player);
}
