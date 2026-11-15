import { militaryDecisionDue } from "./season/military";
import { MILITARY } from "@/content/tuning";
import { BATTER_FOCUS, PITCHER_FOCUS } from "@/content/tuning";
import type { Action, GameState, TrainingTarget } from "./model/types";
import { FORCED_RETIREMENT_AGE } from "./model/rules";
import { attributeKeys, getAttribute } from "./player/attributes";
import { developmentLimit } from "./progression/growth";

// 사용자 대신 고르는 기본 선택. "자동 진행" 버튼과 테스트에서 쓴다.
// 주·보조 능력치를 기준선까지 키우고, 그다음 내구성을 뺀 가장 낮은 능력치를 키운다.
export function suggestTraining(state: GameState): TrainingTarget {
  const player = state.player;
  const focus: TrainingTarget[] =
    player.playerType === "batter" ? BATTER_FOCUS[player.archetype] : PITCHER_FOCUS[player.archetype];
  const limit = developmentLimit(state.age, player.potentialCap);
  const belowLimit = focus.find((attribute) => getAttribute(player, attribute) < limit);
  if (belowLimit) return belowLimit;
  return [...attributeKeys(player)]
    .filter((attribute) => attribute !== "durability")
    .sort((a, b) => getAttribute(player, a) - getAttribute(player, b))[0];
}

// 남은 훈련을 다 쓰고 다음 단계로 간다. 이벤트에는 첫 번째 선택지로 답하고, 아이템은 사지 않고 이적 제안은 거절한다. 은퇴 권고에는 retireAt 나이 이상이면 은퇴, 아니면 계속.
export function suggestAction(state: GameState, retireAt?: number): Action {
  if (militaryDecisionDue(state)) return state.military?.planned || state.age + 1 < MILITARY.deadline ? { type: "defer_military" } : { type: "enlist" };
  if (state.season.national?.status === "played" && state.season.national.reviewed === false) return { type: "national_acknowledge" };
  if (state.season.national?.status === "pending") return { type: "national_decision", participate: true };
  if (state.pendingEvent) return { type: "event_choice", option: 0 };
  if (state.pendingDecision === "transfer") return { type: "transfer_decision", offer: null };
  if (state.pendingDecision === "retirement") {
    return { type: "retirement_decision", retire: state.age >= FORCED_RETIREMENT_AGE || (retireAt !== undefined && state.age >= retireAt) };
  }
  if (state.specialTrainingsLeft > 0) return { type: "special_training", attribute: suggestTraining(state) };
  if (state.trainingsLeft > 0) return { type: "train", attribute: suggestTraining(state) };
  return { type: "advance" };
}
