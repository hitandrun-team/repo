import { AGING } from "@/content/tuning";
import type { GameState } from "../model/types";
import { attributeKeys, calculateOvr, lowerAttribute, raiseAttribute } from "../player/attributes";
import { chance, pick, type Rng } from "../rng/rng";

// 소수 부분은 확률로 반올림한다. 예: 2.4 → 60% 확률로 2, 40% 확률로 3 (평균은 그대로 2.4)
export function randomRound(rng: Rng, value: number): number {
  const whole = Math.floor(value);
  return whole + (chance(rng, value - whole) ? 1 : 0);
}

// 시즌이 바뀔 때 나이에 따른 자연 성장과 노쇠 (수치는 임시)
export function applyAging(draft: GameState, rng: Rng): void {
  let player = draft.player;
  const keys = attributeKeys(player);

  if (draft.age <= AGING.growthUntil) {
    for (let i = 0; i < AGING.growthPerSeason; i++) {
      player = raiseAttribute(player, pick(rng, keys), 1);
    }
  }

  if (draft.age >= AGING.declineFrom) {
    // 은퇴 권고를 거절할수록 감소 폭이 커진다 (GAME_RULES 2.4)
    const amount =
      (draft.age - (AGING.declineFrom - 1)) *
      AGING.declinePerYear *
      (1 + draft.retirementRefusals * AGING.refusalDeclineBonus);
    for (const key of keys) {
      player = lowerAttribute(player, key, randomRound(rng, amount));
    }
  }

  draft.player = player;
  draft.ovr = calculateOvr(player);
}
