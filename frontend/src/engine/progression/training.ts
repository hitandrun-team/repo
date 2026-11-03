import { BATTER_FOCUS, PITCHER_FOCUS, TRAINING } from "@/content/tuning";
import { EngineError } from "../errors";
import type { GameState, Player, TrainingTarget } from "../model/types";
import { calculateOvr, hasAttribute, raiseAttribute } from "../player/attributes";
import type { Rng } from "../rng/rng";
import { randomRound } from "./aging";

// 아키타입의 주·보조 능력치는 훈련 효율이 높다 (GAME_RULES 3.2, 4.1)
function efficiency(player: Player, attribute: TrainingTarget): number {
  const [primary, secondary]: string[] =
    player.playerType === "batter" ? BATTER_FOCUS[player.archetype] : PITCHER_FOCUS[player.archetype];
  if (attribute === primary) return TRAINING.primaryEfficiency;
  if (attribute === secondary) return TRAINING.secondaryEfficiency;
  return 1;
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

  // 잠재력은 성장 속도에 영향을 주지 않고, 최대 OVR만 제한한다 (GAME_RULES 3.3)
  const expectedGain = (special ? TRAINING.specialGain : TRAINING.gain) * efficiency(draft.player, attribute);
  draft.player = raiseAttribute(draft.player, attribute, randomRound(rng, expectedGain));
  draft.ovr = calculateOvr(draft.player);
  draft.status = { ...draft.status, fatigue: Math.min(100, draft.status.fatigue + TRAINING.fatigue) };
}
