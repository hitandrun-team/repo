import { ATTRIBUTE, BATTER_FOCUS, PITCHER_FOCUS, POTENTIAL_CAP_RANGE } from "@/content/tuning";
import { clamp } from "../match/performance";
import type { Effect, GameState } from "../model/types";
import { POTENTIAL_GRADES, type Attribute, type StatusKey } from "../model/values";
import { calculateOvr, getAttribute, hasAttribute, lowerAttribute, raiseAttribute, rawOvr } from "../player/attributes";

// 아이템·이벤트·수상의 효과를 적용한다. 효과는 content의 데이터이고, 해석하는 코드는 여기 하나뿐이다 (FE.md 8장).

function changeAttribute(draft: GameState, attribute: Attribute, amount: number): void {
  if (!hasAttribute(draft.player, attribute)) return;
  draft.player =
    amount < 0 ? lowerAttribute(draft.player, attribute, -amount) : raiseAttribute(draft.player, attribute, amount);
}

function raisePotential(draft: GameState, amount: number): void {
  const { potential } = draft.player;
  const potentialCap = Math.min(ATTRIBUTE.max, draft.player.potentialCap + amount);
  const better = POTENTIAL_GRADES[POTENTIAL_GRADES.indexOf(potential) - 1];
  const grade = better && potentialCap > POTENTIAL_CAP_RANGE[potential][1] ? better : potential;
  draft.player = { ...draft.player, potentialCap, potential: grade };
}

// 아키타입이 훈련을 잘 받는 능력치 두 개 (주, 보조)
export function focusAttributes(player: GameState["player"]): readonly Attribute[] {
  return player.playerType === "batter" ? BATTER_FOCUS[player.archetype] : PITCHER_FOCUS[player.archetype];
}

// 이벤트가 올려 주는 능력치. 주 능력치가 끝까지 올랐으면 보조 능력치를 올린다
export function focusAttribute(player: GameState["player"]): Attribute {
  const [primary, secondary] = focusAttributes(player);
  return getAttribute(player, primary) >= ATTRIBUTE.max ? secondary : primary;
}

// 이 능력치가 더 오를 수 있는지. 능력치 최대값이나 잠재력이 정한 최대 OVR에 닿으면 못 오른다
export function canImprove(player: GameState["player"], attribute: Attribute): boolean {
  return hasAttribute(player, attribute) && getAttribute(player, attribute) < ATTRIBUTE.max && rawOvr(player) < player.potentialCap;
}

export function applyEffect(draft: GameState, effect: Effect): void {
  if (effect.potential) raisePotential(draft, effect.potential);
  for (const [attribute, amount] of Object.entries(effect.attributes ?? {})) {
    changeAttribute(draft, attribute as Attribute, amount);
  }
  if (effect.focus) changeAttribute(draft, focusAttribute(draft.player), effect.focus);
  draft.ovr = calculateOvr(draft.player);

  // 시즌 내내 가는 컨디션·사기는 산 순간부터 그만큼 오른다
  const { condition = 0, morale = 0 } = effect.season ?? {};
  const changes: Partial<Record<StatusKey, number>> = { ...effect.status };
  changes.condition = (changes.condition ?? 0) + condition;
  changes.morale = (changes.morale ?? 0) + morale;

  const status = { ...draft.status };
  for (const [key, amount] of Object.entries(changes)) {
    status[key as StatusKey] = clamp(status[key as StatusKey] + amount, 0, 100);
  }
  draft.status = status;

  draft.money = Math.max(0, draft.money + (effect.money ?? 0));
  draft.trainingsLeft += effect.trainings ?? 0;
}
