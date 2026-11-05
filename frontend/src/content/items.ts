// 아이템 목록. 코드 없이 항목을 추가할 수 있다. 종류, 가격, 효과는 임시다 (GAME_RULES 4.3, 12.2 TBD).
// 가격 단위는 만원이다. 스프링캠프와 올스타 브레이크에서 살 수 있고, 같은 아이템은 시즌마다 한 번만 살 수 있다 (FE.md 💬G3)

import type { Effect } from "@/engine/model/types";
import type { PlayerType } from "@/engine/model/values";

export type ItemContent = {
  code: string;
  name: string;
  description: string;
  price: number;
  // 없으면 타자와 투수 모두 쓴다
  playerType?: PlayerType;
  effect: Effect;
};

export const ITEMS: ItemContent[] = [
  {
    code: "vitamin_pack",
    name: "종합 비타민",
    description: "시즌 초반 몸 상태를 끌어올린다.",
    price: 500,
    effect: { status: { condition: 8 } },
  },
  {
    code: "sports_massage",
    name: "스포츠 마사지",
    description: "훈련으로 쌓인 피로를 풀어 준다.",
    price: 800,
    effect: { status: { fatigue: -10 } },
  },
  {
    code: "mental_coaching",
    name: "멘탈 코칭",
    description: "개막을 앞두고 마음을 다잡는다.",
    price: 1200,
    effect: { status: { morale: 10 } },
  },
  {
    code: "fan_meeting",
    name: "팬 미팅",
    description: "팬들과 직접 만나 이름을 알린다.",
    price: 1500,
    effect: { status: { popularity: 6 } },
  },
  {
    code: "custom_bat",
    name: "맞춤 배트",
    description: "손에 맞는 배트로 타격 감각을 다듬는다.",
    price: 4000,
    playerType: "batter",
    effect: { attributes: { contact: 2 } },
  },
  {
    code: "weight_program",
    name: "웨이트 프로그램",
    description: "타구에 힘을 싣는 근력을 기른다.",
    price: 4000,
    playerType: "batter",
    effect: { attributes: { power: 2 } },
  },
  {
    code: "vision_training",
    name: "시력 훈련 장비",
    description: "공을 끝까지 보는 눈을 기른다.",
    price: 3500,
    playerType: "batter",
    effect: { attributes: { plate_discipline: 2 } },
  },
  {
    code: "light_spikes",
    name: "경량 스파이크",
    description: "첫발이 가벼워진다.",
    price: 3000,
    playerType: "batter",
    effect: { attributes: { speed: 2 } },
  },
  {
    code: "custom_glove",
    name: "맞춤 글러브",
    description: "포구가 안정된다.",
    price: 3000,
    playerType: "batter",
    effect: { attributes: { defense: 2 } },
  },
  {
    code: "velocity_program",
    name: "구속 향상 프로그램",
    description: "하체 힘을 공끝으로 옮기는 법을 배운다.",
    price: 4500,
    playerType: "pitcher",
    effect: { attributes: { velocity: 2 } },
  },
  {
    code: "pitch_tracking",
    name: "투구 분석 장비",
    description: "릴리스 포인트를 일정하게 잡는다.",
    price: 4000,
    playerType: "pitcher",
    effect: { attributes: { control: 2 } },
  },
  {
    code: "grip_lesson",
    name: "변화구 그립 레슨",
    description: "구종의 꺾임을 날카롭게 다듬는다.",
    price: 4000,
    playerType: "pitcher",
    effect: { attributes: { breaking_ball: 2 } },
  },
  {
    code: "spin_training",
    name: "회전수 훈련",
    description: "공의 움직임을 묵직하게 만든다.",
    price: 4000,
    playerType: "pitcher",
    effect: { attributes: { stuff: 2 } },
  },
  {
    code: "video_analysis",
    name: "타자 영상 분석",
    description: "상대 타자의 약점을 미리 공부한다.",
    price: 3000,
    playerType: "pitcher",
    effect: { attributes: { game_management: 2 } },
  },
  {
    code: "body_care",
    name: "장기 몸 관리",
    description: "오래 뛸 수 있는 몸을 만든다.",
    price: 6000,
    effect: { attributes: { durability: 5 } },
  },
  {
    code: "personal_trainer",
    name: "개인 트레이너",
    description: "지금 단계에서 훈련을 한 번 더 할 수 있다.",
    price: 8000,
    effect: { trainings: 1 },
  },
];

export function findItem(code: string): ItemContent | undefined {
  return ITEMS.find((item) => item.code === code);
}
