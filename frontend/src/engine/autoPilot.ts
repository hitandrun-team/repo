import { BATTER_FOCUS, PITCHER_FOCUS } from "@/content/tuning";
import type { Action, GameState, TrainingTarget } from "./model/types";
import { attributeKeys, getAttribute } from "./player/attributes";

// 사용자 대신 고르는 기본 선택. "자동 진행" 버튼과 테스트에서 쓴다.
// 주 능력치를 먼저 키우고, 90을 넘으면 가장 낮은 능력치를 키운다.
export function suggestTraining(state: GameState): TrainingTarget {
  const player = state.player;
  const primary =
    player.playerType === "batter" ? BATTER_FOCUS[player.archetype][0] : PITCHER_FOCUS[player.archetype][0];
  if (getAttribute(player, primary) < 90) return primary;
  return [...attributeKeys(player)].sort((a, b) => getAttribute(player, a) - getAttribute(player, b))[0];
}

// 남은 훈련을 다 쓰고 다음 단계로 간다. 은퇴 권고에는 retireAt 나이 이상이면 은퇴, 아니면 계속.
export function suggestAction(state: GameState, retireAt?: number): Action {
  if (state.pendingDecision === "retirement") {
    return { type: "retirement_decision", retire: retireAt !== undefined && state.age >= retireAt };
  }
  if (state.specialTrainingsLeft > 0) return { type: "special_training", attribute: suggestTraining(state) };
  if (state.trainingsLeft > 0) return { type: "train", attribute: suggestTraining(state) };
  return { type: "advance" };
}
