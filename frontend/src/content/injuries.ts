// 부상 목록. 코드 없이 항목을 추가할 수 있다. 심각도별 결장 기간은 tuning.ts의 INJURY에 있다.

import type { PlayerType } from "@/engine/model/values";

export type InjurySeverity = "minor" | "moderate" | "major";

export type InjuryContent = {
  code: string;
  name: string;
};

export const INJURIES: Record<PlayerType, Record<InjurySeverity, InjuryContent[]>> = {
  batter: {
    minor: [
      { code: "wrist_soreness", name: "손목 통증" },
      { code: "ankle_sprain", name: "발목 염좌" },
      { code: "back_soreness", name: "허리 통증" },
    ],
    moderate: [
      { code: "hamstring_strain", name: "햄스트링 부상" },
      { code: "oblique_strain", name: "옆구리 근육 부상" },
    ],
    major: [
      { code: "wrist_fracture", name: "손목 골절" },
      { code: "knee_ligament", name: "무릎 인대 부상" },
    ],
  },
  pitcher: {
    minor: [
      { code: "finger_blister", name: "손가락 물집" },
      { code: "back_soreness", name: "허리 통증" },
      { code: "shoulder_stiffness", name: "어깨 뭉침" },
    ],
    moderate: [
      { code: "oblique_strain", name: "옆구리 근육 부상" },
      { code: "elbow_inflammation", name: "팔꿈치 염증" },
    ],
    major: [
      { code: "rotator_cuff", name: "어깨 회전근개 부상" },
      { code: "elbow_ligament", name: "팔꿈치 인대 부상" },
    ],
  },
};

// 시즌 막판에 다쳐 몇 경기만 빠졌다면 사실상 시즌 아웃이 아니다. 이만큼 이상 빠졌을 때만 "시즌 아웃"이라고 쓴다
const SEASON_OUT_MIN_GAMES = 10;

export function isSeasonOut(injury: { games: number; seasonEnding?: boolean }): boolean {
  return Boolean(injury.seasonEnding) && injury.games >= SEASON_OUT_MIN_GAMES;
}

export function findInjuryName(code: string): string {
  for (const bySeverity of Object.values(INJURIES)) {
    for (const list of Object.values(bySeverity)) {
      const found = list.find((injury) => injury.code === code);
      if (found) return found.name;
    }
  }
  return "부상";
}
