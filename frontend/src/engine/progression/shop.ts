import { findItem, type ItemContent } from "@/content/items";
import { EngineError } from "../errors";
import type { GameState } from "../model/types";
import type { Rng } from "../rng/rng";
import { applyEffect } from "./effects";

// GAME_RULES 4.3의 아이템. 시즌 중 허브(스프링캠프, 올스타 브레이크)에서 지금까지 받은 돈으로 산다.

// 살 수 없으면 이유를, 살 수 있으면 null을 돌려준다
export function canBuyItem(state: GameState, item: ItemContent): string | null {
  if (state.phase !== "preseason" && state.phase !== "allstar") {
    return "아이템은 스프링캠프와 올스타 브레이크에서만 살 수 있습니다.";
  }
  if (item.playerType && item.playerType !== state.player.playerType) return "이 선수는 쓸 수 없는 아이템입니다.";
  if (state.season.items.includes(item.code)) return "이번 시즌에 이미 산 아이템입니다.";
  if (state.money < item.price) return "자금이 부족합니다.";
  return null;
}

export function buyItem(draft: GameState, code: string, rng: Rng): void {
  const item = findItem(code);
  if (!item) throw new EngineError("없는 아이템입니다.");
  const problem = canBuyItem(draft, item);
  if (problem) throw new EngineError(problem);

  draft.money -= item.price;
  draft.season.items.push(item.code);
  applyEffect(draft, item.effect, rng);
}
