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

// 새 모양은 뒤에만 더한다. 세이브에는 순서 번호가 들어 있어서 앞의 순서를 바꾸면 예전 선수의 머리가 달라진다
export const HAIR_STYLES = [
  { label: "단정한 머리" },
  { label: "빡빡이" },
  { label: "웨이브" },
  { label: "장발" },
  { label: "포니테일" },
  { label: "스파이크" },
  { label: "곱슬머리" },
  { label: "가르마 펌" },
];

export const HAIR_COLORS: { label: string; ramp: Ramp }[] = [
  { label: "검정", ramp: ["#17151b", "#2a262f", "#454049"] },
  { label: "짙은 갈색", ramp: ["#24140d", "#472a1b", "#83563a"] },
  { label: "밤색", ramp: ["#4a2815", "#7a4724", "#a0683a"] },
  { label: "금발", ramp: ["#8a6426", "#c49a45", "#e6c777"] },
  { label: "붉은 갈색", ramp: ["#5a1f14", "#8c3a22", "#b8603a"] },
  { label: "애쉬 브라운", ramp: ["#3f3a38", "#6a615c", "#948a82"] },
  { label: "회색", ramp: ["#55565c", "#85878f", "#b4b6bd"] },
  { label: "은발", ramp: ["#8e9098", "#c2c4cc", "#eceef2"] },
  { label: "체리 핑크", ramp: ["#a8456b", "#e07a9c", "#f7b3c8"] },
  { label: "민트", ramp: ["#2f7d72", "#5fbfae", "#a8e6d6"] },
  { label: "오션 블루", ramp: ["#1f4f8a", "#3f82c9", "#8bbcec"] },
  { label: "라벤더", ramp: ["#5a4590", "#8f76c9", "#c4b3ea"] },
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
  {
    label: "스카이 블루",
    jersey: ["#7fb0d6", "#b5d8f0", "#e3f2fb"],
    pants: ["#c9cdd3", "#eceef1", "#ffffff"],
    trim: ["#16365f", "#24528c", "#3f74b5"],
    cap: ["#16365f", "#24528c", "#3f74b5"],
    mark: "#ffffff",
  },
  {
    label: "버건디 클래식",
    jersey: ["#5c1626", "#8a2439", "#b34458"],
    pants: ["#d3b98e", "#f1e0bf", "#fdf6e6"],
    trim: ["#c9a24a", "#e6c877", "#f7e3ad"],
    cap: ["#5c1626", "#8a2439", "#b34458"],
    mark: "#f7e3ad",
  },
  {
    label: "블랙 골드",
    jersey: ["#141417", "#26262c", "#44444d"],
    pants: ["#141417", "#26262c", "#44444d"],
    trim: ["#9a6a12", "#e2a628", "#ffe07a"],
    cap: ["#141417", "#26262c", "#44444d"],
    mark: "#ffd45c",
  },
  {
    label: "벚꽃 핑크",
    jersey: ["#e59ab2", "#f7c6d4", "#fde8ee"],
    pants: ["#c9cdd3", "#eceef1", "#ffffff"],
    trim: ["#8a2f52", "#b84a74", "#dc7a9c"],
    cap: ["#8a2f52", "#b84a74", "#dc7a9c"],
    mark: "#fde8ee",
  },
  {
    label: "민트 화이트",
    jersey: ["#c9cdd3", "#eceef1", "#ffffff"],
    pants: ["#c9cdd3", "#eceef1", "#ffffff"],
    trim: ["#1d6b5f", "#2f9a88", "#62c7b3"],
    cap: ["#1d6b5f", "#2f9a88", "#62c7b3"],
    mark: "#ffffff",
  },
  {
    label: "선셋 오렌지",
    jersey: ["#c2541a", "#ea7b2f", "#f9a968"],
    pants: ["#c9cdd3", "#eceef1", "#ffffff"],
    trim: ["#2a1d17", "#473229", "#6b4d40"],
    cap: ["#2a1d17", "#473229", "#6b4d40"],
    mark: "#f9a968",
  },
];

export const GLOVES: { label: string; ramp: Ramp }[] = [
  { label: "내추럴 가죽", ramp: ["#6e3f18", "#ad7134", "#e0af72"] },
  { label: "브라운 가죽", ramp: ["#3f2413", "#6d3f20", "#935a32"] },
  { label: "블랙 가죽", ramp: ["#17171c", "#2c2c34", "#4a4a55"] },
  { label: "레드 가죽", ramp: ["#7a1a1f", "#b8323a", "#e06a6f"] },
  { label: "네이비 가죽", ramp: ["#14244a", "#243f78", "#4467ad"] },
  { label: "화이트 가죽", ramp: ["#b9b2a4", "#e6e0d3", "#fbf8f1"] },
];

export const BATS: { label: string; ramp: Ramp }[] = [
  { label: "내추럴 우드", ramp: ["#b57a42", "#e0b078", "#f7d9ae"] },
  { label: "다크 우드", ramp: ["#3f2413", "#6d3f20", "#935a32"] },
  { label: "블랙 배트", ramp: ["#17171c", "#2f2f38", "#55555f"] },
  { label: "체리 레드", ramp: ["#6e1218", "#a8242c", "#d6565c"] },
  { label: "화이트 애쉬", ramp: ["#c9c0ae", "#ece5d6", "#fffaf0"] },
  { label: "투톤 네이비", ramp: ["#14244a", "#243f78", "#4467ad"] },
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
