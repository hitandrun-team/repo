import { findPostCareer } from "@/content/postCareer";
import { POST_CAREER_RULES } from "@/content/tuning";
import { EngineError } from "../errors";
import type { GameState } from "../model/types";

// 은퇴 후 진로 (💬G39). 은퇴한 뒤 한 번 고르고, 고르면 바꾸지 않는다. 건너뛰었으면 나중에 고를 수 있다.
// 에필로그 문장은 저장하지 않고 시드와 진로 코드로 매번 같은 문장을 다시 뽑는다 (lib/epilogue.ts)
export function postCareerEligible(state: GameState): boolean {
  return state.careerStatus === "retired" && state.age >= POST_CAREER_RULES.minAge && state.age <= POST_CAREER_RULES.maxAge;
}

export function canChoosePath(state: GameState): boolean {
  return postCareerEligible(state) && !state.postCareer;
}

export function choosePath(draft: GameState, code: string): void {
  if (!findPostCareer(code)) throw new EngineError("없는 진로입니다.");
  if (!canChoosePath(draft)) throw new EngineError("은퇴 후 진로는 만 37~40세에 은퇴한 뒤 한 번만 고를 수 있어요.");
  draft.postCareer = code;
}
