import { ATTRIBUTE, POTENTIAL_SHOP } from "@/content/tuning";
import { EngineError } from "../errors";
import type { GameState, PotentialMethod } from "../model/types";
import { chance, type Rng } from "../rng/rng";
import { applyEffect } from "./effects";

// 선수 탭의 잠재력 강화 (FE.md 💬G32). 자금과 쿠폰은 같은 단계와 실패 보정을 함께 쓴다.
// 결과는 여기서 한 번 정해서 potentialLog에 남기고, 화면은 그 기록만 다시 보여 준다

export const POTENTIAL_MAX_LEVEL = POTENTIAL_SHOP.successRates.length;

export function potentialPrice(state: GameState): number {
  const salary = state.contracts[state.contracts.length - 1]?.salary ?? 0;
  const base = Math.max(POTENTIAL_SHOP.minPrice, salary * POTENTIAL_SHOP.salaryShare);
  return Math.round((base * POTENTIAL_SHOP.priceGrowth ** state.potentialLevel) / 100) * 100;
}

// 지금 단계의 기본 확률, 실패 보정, 최종 확률. 5단계를 마쳤으면 모두 0
export function potentialOdds(state: GameState): { base: number; bonus: number; chance: number } {
  const base = POTENTIAL_SHOP.successRates[state.potentialLevel] ?? 0;
  if (base === 0) return { base: 0, bonus: 0, chance: 0 };
  const bonus = state.potentialFails * POTENTIAL_SHOP.failBonus;
  // 0.4 + 0.05처럼 소수 더하기의 오차를 없애려고 퍼센트 단위로 반올림한다
  return { base, bonus, chance: Math.min(1, Math.round((base + bonus) * 100) / 100) };
}

export function potentialChance(state: GameState): number {
  return potentialOdds(state).chance;
}

// 성공하면 실제로 오르는 상한. 99를 넘지 않으므로 98에서는 +1이다
export function potentialGain(state: GameState, method: PotentialMethod): number {
  const amount = method === "coupon" ? POTENTIAL_SHOP.couponAmount : POTENTIAL_SHOP.moneyAmount;
  return Math.min(ATTRIBUTE.max, state.player.potentialCap + amount) - state.player.potentialCap;
}

// 올릴 수 없으면 이유를, 올릴 수 있으면 null을 돌려준다
export function canRaisePotential(state: GameState, method: PotentialMethod): string | null {
  if (state.careerStatus !== "active") return "은퇴한 선수는 강화할 수 없습니다.";
  if (state.age > POTENTIAL_SHOP.maxAge) return `잠재력 강화는 만 ${POTENTIAL_SHOP.maxAge}세까지 가능해요. 황혼기에는 강화할 수 없어요.`;
  if (state.pendingDecision || state.pendingEvent) return "먼저 진행 중인 선택을 마쳐 주세요.";
  if (state.phase !== "preseason" && state.phase !== "allstar") {
    return "잠재력은 스프링캠프와 올스타 브레이크에서만 올릴 수 있습니다.";
  }
  if (state.player.potentialCap >= ATTRIBUTE.max) return "잠재력이 이미 최고(99)입니다.";
  if (state.potentialLevel >= POTENTIAL_MAX_LEVEL) return `강화 ${POTENTIAL_MAX_LEVEL}단계를 모두 마쳤습니다.`;
  if (method === "coupon") return state.coupons > 0 ? null : "잠재력 쿠폰이 없습니다.";
  if (state.potentialTries.includes(state.seasonNo)) return "이번 시즌 자금 강화 기회를 이미 썼습니다.";
  if (state.money < potentialPrice(state)) return "자금이 부족합니다.";
  return null;
}

export function raisePotential(draft: GameState, method: PotentialMethod, rng: Rng): void {
  const problem = canRaisePotential(draft, method);
  if (problem) throw new EngineError(problem);
  const odds = potentialOdds(draft);
  const levelBefore = draft.potentialLevel;
  const capBefore = draft.player.potentialCap;
  const cost = method === "money" ? potentialPrice(draft) : 1;
  const success = chance(rng, odds.chance);
  // 성공·실패 모두 비용을 쓴다. 자금은 이번 시즌 기회도 쓴다
  if (method === "money") {
    draft.money -= cost;
    draft.potentialTries.push(draft.seasonNo);
  } else {
    draft.coupons--;
  }
  if (success) {
    draft.potentialLevel++;
    draft.potentialFails = 0;
    applyEffect(draft, { potential: method === "coupon" ? POTENTIAL_SHOP.couponAmount : POTENTIAL_SHOP.moneyAmount });
  } else {
    draft.potentialFails++;
  }
  draft.potentialLog.push({
    seasonNo: draft.seasonNo,
    phase: draft.phase,
    method,
    success,
    levelBefore,
    capBefore,
    capAfter: draft.player.potentialCap,
    chance: odds.chance,
    cost,
  });
}
