import { GROWTH } from "@/content/tuning";
import { clamp } from "../match/performance";
import { START_AGE } from "../model/rules";
import type { Player } from "../model/types";
import type { Attribute } from "../model/values";
import { getAttribute, rawOvr } from "../player/attributes";
import { chance, type Rng } from "../rng/rng";

// 소수 부분은 확률로 반올림한다. 예: 2.4 → 60% 확률로 2, 40% 확률로 3 (평균은 그대로 2.4)
export function randomRound(rng: Rng, value: number): number {
  const whole = Math.floor(value);
  return whole + (chance(rng, value - whole) ? 1 : 0);
}

// 어릴수록 빨리 큰다
export function ageMultiplier(age: number): number {
  const stage = GROWTH.ageMultipliers.find((item) => age <= item.upTo);
  return stage ? stage.multiplier : GROWTH.ageMultipliers[GROWTH.ageMultipliers.length - 1].multiplier;
}

// 최대 OVR까지 남은 거리가 멀수록 빨리 크고, 가까워질수록 느려진다
export function potentialMultiplier(player: Player): number {
  const room = player.potentialCap - rawOvr(player);
  return clamp(room / GROWTH.roomReference, GROWTH.minRoomMultiplier, GROWTH.maxRoomMultiplier);
}

// 그 나이에 무리 없이 오를 수 있는 능력치 기준선. 나이가 들수록, 잠재력이 높을수록 높다
export function developmentLimit(age: number, potentialCap: number): number {
  const progress = Math.min(1, (age - START_AGE + 1) / GROWTH.developmentYears);
  return GROWTH.limitStart + (potentialCap + GROWTH.limitMargin - GROWTH.limitStart) * progress;
}

// 기준선 아래면 그대로, 넘어서면 성장이 빠르게 줄어든다. 어린 나이에 한 능력치만 몰아서 키우는 것을 막는다
export function limitMultiplier(value: number, age: number, potentialCap: number): number {
  const over = value - developmentLimit(age, potentialCap);
  if (over <= 0) return 1;
  return clamp(1 - over / GROWTH.limitSoftness, GROWTH.minLimitMultiplier, 1);
}

// 훈련을 고르기 전에 보여 주는 전망. blocked는 최대 OVR에 닿아서 더 오르지 않고, slow는 잘 오르지 않는다
export type TrainingOutlook = "normal" | "slow" | "blocked";

export function trainingOutlook(player: Player, attribute: Attribute, age: number): TrainingOutlook {
  if (player.potentialCap - rawOvr(player) <= 0) return "blocked";
  return growthMultiplier(player, attribute, age) < GROWTH.slowMultiplier ? "slow" : "normal";
}

// 능력치 하나의 성장 배율 = 나이 배율 × 잠재력 배율 × 기준선 배율
export function growthMultiplier(player: Player, attribute: Attribute, age: number): number {
  const limit = limitMultiplier(getAttribute(player, attribute), age, player.potentialCap);
  return ageMultiplier(age) * potentialMultiplier(player) * limit;
}
