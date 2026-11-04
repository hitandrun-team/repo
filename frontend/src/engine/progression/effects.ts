import { BATTER_FOCUS, PITCHER_FOCUS } from "@/content/tuning";
import { clamp } from "../match/performance";
import type { Effect, GameState } from "../model/types";
import type { Attribute, StatusKey } from "../model/values";
import { calculateOvr, hasAttribute, lowerAttribute, raiseAttribute } from "../player/attributes";
import type { Rng } from "../rng/rng";
import { growthMultiplier, randomRound } from "./growth";

// 아이템·이벤트·수상의 효과를 적용한다. 효과는 content의 데이터이고, 해석하는 코드는 여기 하나뿐이다 (FE.md 8장).

function changeAttribute(draft: GameState, attribute: Attribute, amount: number, rng: Rng): void {
  if (!hasAttribute(draft.player, attribute)) return;
  if (amount < 0) {
    draft.player = lowerAttribute(draft.player, attribute, -amount);
    return;
  }
  const gain = randomRound(rng, amount * growthMultiplier(draft.player, attribute, draft.age));
  draft.player = raiseAttribute(draft.player, attribute, gain);
}

export function focusAttribute(player: GameState["player"]): Attribute {
  return player.playerType === "batter" ? BATTER_FOCUS[player.archetype][0] : PITCHER_FOCUS[player.archetype][0];
}

export function applyEffect(draft: GameState, effect: Effect, rng: Rng): void {
  for (const [attribute, amount] of Object.entries(effect.attributes ?? {})) {
    changeAttribute(draft, attribute as Attribute, amount, rng);
  }
  if (effect.focus) changeAttribute(draft, focusAttribute(draft.player), effect.focus, rng);
  draft.ovr = calculateOvr(draft.player);

  const status = { ...draft.status };
  for (const [key, amount] of Object.entries(effect.status ?? {})) {
    status[key as StatusKey] = clamp(status[key as StatusKey] + amount, 0, 100);
  }
  draft.status = status;

  draft.money = Math.max(0, draft.money + (effect.money ?? 0));
  draft.trainingsLeft += effect.trainings ?? 0;
}
