// 선수 외형 목록. 그림과 이름만 바뀌고 능력치나 경기 결과에는 영향을 주지 않는다.
// 팀 색은 가상 구단용이라 실제 구단의 색 조합이나 로고를 쓰지 않는다.

import type { BatterGear, Look, PitcherGear } from "@/engine/model/types";
import type { Delivery } from "@/engine/model/values";

// 색은 어두운 쪽부터 밝은 쪽 순서다
export type Ramp = [string, string, string];

export const SKIN_TONES: { label: string; ramp: Ramp }[] = [
  { label: "밝은 톤", ramp: ["#d9a784", "#f2cda9", "#fbe3c8"] },
  { label: "살구 톤", ramp: ["#dd9a68", "#f8cda6", "#ffe6cc"] },
  { label: "중간 톤", ramp: ["#b47f55", "#d9a678", "#ebc096"] },
  { label: "구릿빛", ramp: ["#8f6039", "#b98454", "#d1a070"] },
  { label: "어두운 톤", ramp: ["#5f3d25", "#84593a", "#a27350"] },
];

export const HAIR_STYLES = [{ label: "단정한 머리" }, { label: "빡빡이" }, { label: "웨이브" }, { label: "장발" }];

export const HAIR_COLORS: { label: string; ramp: Ramp }[] = [
  { label: "검정", ramp: ["#17151b", "#2a262f", "#454049"] },
  { label: "짙은 갈색", ramp: ["#24140d", "#472a1b", "#83563a"] },
  { label: "밤색", ramp: ["#4a2815", "#7a4724", "#a0683a"] },
  { label: "금발", ramp: ["#8a6426", "#c49a45", "#e6c777"] },
  { label: "붉은 갈색", ramp: ["#5a1f14", "#8c3a22", "#b8603a"] },
  { label: "애쉬 브라운", ramp: ["#3f3a38", "#6a615c", "#948a82"] },
  { label: "회색", ramp: ["#55565c", "#85878f", "#b4b6bd"] },
  { label: "은발", ramp: ["#8e9098", "#c2c4cc", "#eceef2"] },
];

// 얼굴은 차분한 눈 하나로 통일했다. 예전 세이브의 face 값(0·1)을 그대로 읽을 수 있도록 개수는 남기고,
// 그림은 값과 상관없이 차분한 눈으로 그린다 (lib/character/avatar.ts)
export const FACES = [{ label: "차분한 눈" }, { label: "차분한 눈" }];

// 어깨와 팔다리 두께에 더하는 값
export const BODIES: { label: string; width: number }[] = [
  { label: "날렵한 체형", width: -1 },
  { label: "보통 체형", width: 0 },
  { label: "건장한 체형", width: 2 },
];

export type UniformContent = { label: string; jersey: Ramp; pants: Ramp; trim: Ramp; cap: Ramp; mark: string };

export const UNIFORMS: UniformContent[] = [
  {
    label: "크림 홈",
    jersey: ["#d3b98e", "#f1e0bf", "#fdf6e6"],
    pants: ["#d3b98e", "#f1e0bf", "#fdf6e6"],
    trim: ["#0e3b3e", "#175659", "#2b7675"],
    cap: ["#10474b", "#1b6a6e", "#37898e"],
    mark: "#f8ecd2",
  },
  {
    label: "청록 얼터",
    jersey: ["#10474b", "#1b6a6e", "#37898e"],
    pants: ["#d3b98e", "#f1e0bf", "#fdf6e6"],
    trim: ["#d3b98e", "#f1e0bf", "#fdf6e6"],
    cap: ["#10474b", "#1b6a6e", "#37898e"],
    mark: "#f8ecd2",
  },
  {
    label: "회색 원정",
    jersey: ["#8b8f96", "#b7bbc0", "#d6d9dc"],
    pants: ["#8b8f96", "#b7bbc0", "#d6d9dc"],
    trim: ["#1b2740", "#2c3d61", "#44598a"],
    cap: ["#1b2740", "#2c3d61", "#44598a"],
    mark: "#e7e9ec",
  },
  {
    label: "남색 스페셜",
    jersey: ["#141c33", "#26324f", "#3b4a72"],
    pants: ["#a9a290", "#d0c9b6", "#e7e1d0"],
    trim: ["#7a521f", "#b07a3a", "#d2a261"],
    cap: ["#141c33", "#26324f", "#3b4a72"],
    mark: "#d2a261",
  },
];

export const GLOVES: { label: string; ramp: Ramp }[] = [
  { label: "내추럴 가죽", ramp: ["#6e3f18", "#ad7134", "#e0af72"] },
  { label: "브라운 가죽", ramp: ["#3f2413", "#6d3f20", "#935a32"] },
  { label: "블랙 가죽", ramp: ["#17171c", "#2c2c34", "#4a4a55"] },
];

export const BATS: { label: string; ramp: Ramp }[] = [
  { label: "내추럴 우드", ramp: ["#b57a42", "#e0b078", "#f7d9ae"] },
  { label: "다크 우드", ramp: ["#3f2413", "#6d3f20", "#935a32"] },
  { label: "블랙 배트", ramp: ["#17171c", "#2f2f38", "#55555f"] },
];

export const DELIVERY_LABELS: Record<Delivery, string> = {
  overhand: "오버핸드",
  three_quarter: "스리쿼터",
  sidearm: "사이드암",
  underhand: "언더핸드",
};

export const DEFAULT_LOOK: Look = { skin: 1, hair: 0, hairColor: 1, face: 0, body: 1, uniform: 0, number: 7 };
export const DEFAULT_BATTER_GEAR: BatterGear = { bat: 0 };
export const DEFAULT_PITCHER_GEAR: PitcherGear = { delivery: "overhand", glove: 0 };
export const DEFAULT_GEAR = { batter: DEFAULT_BATTER_GEAR, pitcher: DEFAULT_PITCHER_GEAR };

// 숫자로 고르는 칸마다 고를 수 있는 개수. 입력 검사와 세이브 검사가 함께 쓴다
export const LOOK_OPTION_COUNTS: Record<Exclude<keyof Look, "number">, number> = {
  skin: SKIN_TONES.length,
  hair: HAIR_STYLES.length,
  hairColor: HAIR_COLORS.length,
  face: FACES.length,
  body: BODIES.length,
  uniform: UNIFORMS.length,
};
