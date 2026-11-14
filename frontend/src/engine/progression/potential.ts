import { ATTRIBUTE, POTENTIAL_SHOP } from "@/content/tuning";
import { EngineError } from "../errors";
import type { GameState, PotentialMethod } from "../model/types";
import { applyEffect } from "./effects";

// 선수 칸의 잠재력 올리기 (FE.md 💬G32). 자금으로는 시즌마다 한 번, 잠재력 쿠폰으로는 가진 만큼 올린다.
// 자금 가격은 지금 연봉에 비례하고, 올릴수록 비싸진다

export function potentialPrice(state: GameState): number {
  const salary = state.contracts[state.contracts.length - 1]?.salary ?? 0;
  const base = Math.max(POTENTIAL_SHOP.minPrice, salary * POTENTIAL_SHOP.salaryShare);
  return Math.round((base * POTENTIAL_SHOP.priceGrowth ** state.potentialRaises.length) / 100) * 100;
}

// 올릴 수 없으면 이유를, 올릴 수 있으면 null을 돌려준다
export function canRaisePotential(state: GameState, method: PotentialMethod): string | null {
  if (state.phase !== "preseason" && state.phase !== "allstar") {
    return "잠재력은 스프링캠프와 올스타 브레이크에서만 올릴 수 있습니다.";
  }
  if (state.player.potentialCap >= ATTRIBUTE.max) return "잠재력이 이미 최고입니다.";
  if (method === "coupon") return state.coupons > 0 ? null : "잠재력 쿠폰이 없습니다.";
  if (state.potentialRaises.includes(state.seasonNo)) return "이번 시즌에는 이미 자금으로 올렸습니다.";
  if (state.money < potentialPrice(state)) return "자금이 부족합니다.";
  return null;
}

export function raisePotential(draft: GameState, method: PotentialMethod): void {
  const problem = canRaisePotential(draft, method);
  if (problem) throw new EngineError(problem);
  if (method === "coupon") {
    draft.coupons--;
    applyEffect(draft, { potential: POTENTIAL_SHOP.couponAmount });
    return;
  }
  draft.money -= potentialPrice(draft);
  draft.potentialRaises.push(draft.seasonNo);
  applyEffect(draft, { potential: POTENTIAL_SHOP.moneyAmount });
}
