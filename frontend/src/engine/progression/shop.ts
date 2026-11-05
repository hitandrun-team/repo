import { findItem, type ItemContent } from "@/content/items";
import { ITEMS_PER_SEASON } from "@/content/tuning";
import { EngineError } from "../errors";
import type { GameState, SeasonBoost } from "../model/types";
import type { Attribute } from "../model/values";
import { hasAttribute, raiseAttribute } from "../player/attributes";
import { applyEffect } from "./effects";

// GAME_RULES 4.3의 아이템. 시즌 중 허브(스프링캠프, 올스타 브레이크)에서 지금까지 받은 돈으로 산다.

// 잠재력 상한에 닿아서 능력치가 더 오르지 않으면 사도 소용이 없다
function raisesNothing(state: GameState, item: ItemContent): boolean {
  const attributes = Object.entries(item.effect.attributes ?? {});
  if (attributes.length === 0) return false;
  return attributes.every(([key, amount]) => {
    const attribute = key as Attribute;
    return hasAttribute(state.player, attribute) && raiseAttribute(state.player, attribute, amount) === state.player;
  });
}

// 살 수 없으면 이유를, 살 수 있으면 null을 돌려준다
export function canBuyItem(state: GameState, item: ItemContent): string | null {
  if (state.phase !== "preseason" && state.phase !== "allstar") {
    return "아이템은 스프링캠프와 올스타 브레이크에서만 살 수 있습니다.";
  }
  if (item.playerType && item.playerType !== state.player.playerType) return "이 선수는 쓸 수 없는 아이템입니다.";
  if (state.season.items.length >= ITEMS_PER_SEASON) return "이번 시즌에는 이미 아이템을 샀습니다.";
  if (state.money < item.price) return "자금이 부족합니다.";
  if (raisesNothing(state, item)) return "잠재력 한계에 닿아서 더 오르지 않습니다.";
  return null;
}

export function buyItem(draft: GameState, code: string): void {
  const item = findItem(code);
  if (!item) throw new EngineError("없는 아이템입니다.");
  const problem = canBuyItem(draft, item);
  if (problem) throw new EngineError(problem);

  draft.money -= item.price;
  draft.season.items.push(item.code);
  applyEffect(draft, item.effect);
}

// 이번 시즌에 산 아이템이 시즌 끝까지 주는 효과
export function seasonBoost(items: string[]): SeasonBoost {
  const boost: Required<SeasonBoost> = { condition: 0, morale: 0, recovery: 0 };
  for (const code of items) {
    const season = findItem(code)?.effect.season;
    boost.condition += season?.condition ?? 0;
    boost.morale += season?.morale ?? 0;
    boost.recovery += season?.recovery ?? 0;
  }
  return boost;
}
