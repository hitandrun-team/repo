import { BATTER_FOCUS, PITCHER_FOCUS, POTENTIAL_SHOP, TRAINING } from "@/content/tuning";
import { EngineError } from "../errors";
import type { GameState, Player, TrainingTarget } from "../model/types";
import { calculateOvr, hasAttribute, raiseAttribute } from "../player/attributes";
import type { Rng } from "../rng/rng";
import { growthMultiplier, randomRound } from "./growth";

// 아키타입의 주·보조 능력치는 훈련 효율이 높다 (GAME_RULES 3.2, 4.1). 내구성은 훈련으로 잘 오르지 않는다
function efficiency(player: Player, attribute: TrainingTarget): number {
  if (attribute === "durability") return TRAINING.durabilityEfficiency;
  const [primary, secondary]: string[] =
    player.playerType === "batter" ? BATTER_FOCUS[player.archetype] : PITCHER_FOCUS[player.archetype];
  if (attribute === primary) return TRAINING.primaryEfficiency;
  if (attribute === secondary) return TRAINING.secondaryEfficiency;
  return TRAINING.otherEfficiency;
}

// 일반 훈련은 허브에서 TRAINING.perHub번, 특별 훈련은 올스타 브레이크에서만 (GAME_RULES 4.1~4.2)
export function train(draft: GameState, attribute: TrainingTarget, rng: Rng, special: boolean): void {
  if (!hasAttribute(draft.player, attribute)) {
    throw new EngineError("이 선수에게 없는 능력치입니다.");
  }
  if (special) {
    if (draft.phase !== "allstar" || draft.specialTrainingsLeft <= 0) {
      throw new EngineError("특별 훈련은 올스타 브레이크에서만 할 수 있습니다.");
    }
    draft.specialTrainingsLeft--;
  } else {
    if ((draft.phase !== "preseason" && draft.phase !== "allstar") || draft.trainingsLeft <= 0) {
      throw new EngineError("지금은 훈련할 수 없습니다.");
    }
    draft.trainingsLeft--;
  }

  // 특별 훈련은 아키타입 보너스 없이 어떤 능력치든 같은 양이 오른다. 약점을 메우는 데 쓴다
  const base = special ? TRAINING.specialGain : TRAINING.gain * efficiency(draft.player, attribute);
  const durabilityPenalty = special && attribute === "durability" ? TRAINING.durabilityEfficiency : 1;
  const expectedGain = base * durabilityPenalty * growthMultiplier(draft.player, attribute, draft.age) * (1 + draft.potentialLevel * POTENTIAL_SHOP.trainingPerLevel);
  draft.player = raiseAttribute(draft.player, attribute, randomRound(rng, expectedGain));
  draft.ovr = calculateOvr(draft.player);
  draft.status = { ...draft.status, fatigue: Math.min(100, draft.status.fatigue + TRAINING.fatigue) };
}
