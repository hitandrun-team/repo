import { ATTRIBUTE, POTENTIAL_SHOP } from "@/content/tuning";
import { EngineError } from "../errors";
import type { GameState, PotentialMethod } from "../model/types";
import { chance, type Rng } from "../rng/rng";
import { applyEffect } from "./effects";

// 선수 탭의 잠재력 올리기 (FE.md 💬G32).
// 자금 강화는 확률형 5단계다. 시즌마다 한 번 도전하고, 성공하면 단계와 상한이 오르고 실패하면 비용만 쓴다.
// 잠재력 쿠폰은 단계·확률과 상관없이 가진 만큼 상한을 올린다

export const POTENTIAL_MAX_LEVEL = POTENTIAL_SHOP.successRates.length;

export function potentialPrice(state: GameState): number {
  const salary = state.contracts[state.contracts.length - 1]?.salary ?? 0;
  const base = Math.max(POTENTIAL_SHOP.minPrice, salary * POTENTIAL_SHOP.salaryShare);
  return Math.round((base * POTENTIAL_SHOP.priceGrowth ** state.potentialLevel) / 100) * 100;
}

// 다음 단계에 도전할 때의 성공 확률. 5단계를 마쳤으면 0
export function potentialChance(state: GameState): number {
  return POTENTIAL_SHOP.successRates[state.potentialLevel] ?? 0;
}

// 성공하면 실제로 오르는 상한. 99를 넘지 않으므로 98에서는 +1이다
export function potentialGain(state: GameState, method: PotentialMethod): number {
  const amount = method === "coupon" ? POTENTIAL_SHOP.couponAmount : POTENTIAL_SHOP.moneyAmount;
  return Math.min(ATTRIBUTE.max, state.player.potentialCap + amount) - state.player.potentialCap;
}

// 올릴 수 없으면 이유를, 올릴 수 있으면 null을 돌려준다
export function canRaisePotential(state: GameState, method: PotentialMethod): string | null {
  if (state.phase !== "preseason" && state.phase !== "allstar") {
    return "잠재력은 스프링캠프와 올스타 브레이크에서만 올릴 수 있습니다.";
  }
  if (state.player.potentialCap >= ATTRIBUTE.max) return "잠재력이 이미 최고(99)입니다.";
  if (method === "coupon") return state.coupons > 0 ? null : "잠재력 쿠폰이 없습니다.";
  if (state.potentialLevel >= POTENTIAL_MAX_LEVEL) return `자금 강화 ${POTENTIAL_MAX_LEVEL}단계를 모두 마쳤습니다.`;
  if (state.potentialTries.includes(state.seasonNo)) return "이번 시즌에는 이미 자금 강화에 도전했습니다.";
  if (state.money < potentialPrice(state)) return "자금이 부족합니다.";
  return null;
}

export function raisePotential(draft: GameState, method: PotentialMethod, rng: Rng): void {
  const problem = canRaisePotential(draft, method);
  if (problem) throw new EngineError(problem);
  if (method === "coupon") {
    draft.coupons--;
    applyEffect(draft, { potential: POTENTIAL_SHOP.couponAmount });
    return;
  }
  // 성공·실패 모두 비용과 이번 시즌 기회를 쓴다
  const success = chance(rng, potentialChance(draft));
  draft.money -= potentialPrice(draft);
  draft.potentialTries.push(draft.seasonNo);
  if (!success) return;
  draft.potentialLevel++;
  applyEffect(draft, { potential: POTENTIAL_SHOP.moneyAmount });
}
