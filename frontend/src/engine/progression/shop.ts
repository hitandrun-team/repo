import { ITEMS, findItem, type ItemContent } from "@/content/items";
import { SHOP } from "@/content/tuning";
import { EngineError } from "../errors";
import type { GameState, SeasonBoost } from "../model/types";
import type { Attribute } from "../model/values";
import { hasAttribute, raiseAttribute } from "../player/attributes";
import { createRng, intBetween, seedToState, weightedPick } from "../rng/rng";
import { applyEffect } from "./effects";

// GAME_RULES 4.3의 아이템. 시즌 중 허브(스프링캠프, 올스타 브레이크)에서 지금까지 받은 돈으로 산다.

// 지금 상점에 뜬 아이템. 시드, 시즌, 단계로만 정해서 새로고침해도 바뀌지 않고, 경기 난수에도 영향이 없다
export function shopStock(state: GameState): ItemContent[] {
  const rng = createRng(seedToState(`${state.seed}:shop:${state.seasonNo}:${state.phase}`));
  const pool = ITEMS.filter((item) => !item.playerType || item.playerType === state.player.playerType);
  const count = intBetween(rng, SHOP.minStock, SHOP.maxStock);

  const stock: ItemContent[] = [];
  while (stock.length < count && pool.length > 0) {
    const code = weightedPick(rng, Object.fromEntries(pool.map((item) => [item.code, item.weight])));
    const index = pool.findIndex((item) => item.code === code);
    stock.push(...pool.splice(index, 1));
  }
  return stock.sort((a, b) => a.price - b.price);
}

// 연봉이 오르면 아이템도 비싸진다 (FE.md 💬G27). 다만 연봉보다 훨씬 느리게 오르고(기준 연봉의 4배면 2배), 정가의 3배를 넘지 않는다.
// 그래서 연봉이 높을수록 아이템이 연봉에서 차지하는 몫은 줄어든다. 연봉이 기준 이하이거나 아직 계약이 없으면(고3) 정가다
export function priceMultiplier(state: GameState): number {
  const salary = state.contracts[state.contracts.length - 1]?.salary ?? 0;
  return Math.min(SHOP.priceMaxMultiplier, Math.max(1, Math.pow(salary / SHOP.priceBaseSalary, SHOP.priceCurve)));
}

// 지금 이 선수가 내야 하는 가격 (100만 원 단위로 반올림)
export function itemPrice(state: GameState, item: ItemContent): number {
  return Math.round((item.price * priceMultiplier(state)) / 100) * 100;
}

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
  if (state.season.items.length >= SHOP.itemsPerSeason) return "이번 시즌에는 이미 아이템을 샀습니다.";
  if (!shopStock(state).some((stocked) => stocked.code === item.code)) return "지금 상점에 없는 아이템입니다.";
  if (state.money < itemPrice(state, item)) return "자금이 부족합니다.";
  if (raisesNothing(state, item)) return "잠재력 한계에 닿아서 더 오르지 않습니다.";
  return null;
}

export function buyItem(draft: GameState, code: string): void {
  const item = findItem(code);
  if (!item) throw new EngineError("없는 아이템입니다.");
  const problem = canBuyItem(draft, item);
  if (problem) throw new EngineError(problem);

  draft.money -= itemPrice(draft, item);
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
