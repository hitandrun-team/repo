// 아이템 목록. 코드 없이 항목을 추가할 수 있다. 종류, 가격, 효과는 임시다 (GAME_RULES 4.3, 12.2 TBD).
// 가격 단위는 만원이다. 상점에는 이 중 몇 개만 무작위로 뜨고, 시즌에 하나만 살 수 있다.
// 화면에는 무엇이 좋아지는지만 적고 수치는 보여 주지 않는다. 비쌀수록 많이 오른다는 것을 플레이하면서 알아 가게 한다 (FE.md 💬G3, 💬G12)

import { LUXURY_MORALE } from "./tuning";
import type { Effect } from "@/engine/model/types";
import type { Attribute, PlayerType } from "@/engine/model/values";

export type ItemContent = {
  code: string;
  name: string;
  description: string;
  price: number;
  // 상점에 뜰 상대 확률. 비쌀수록 드물게 뜬다
  weight: number;
  // 없으면 타자와 투수 모두 쓴다
  playerType?: PlayerType;
  effect: Effect;
};

// 능력치 아이템의 등급. 영구히 오르고, 비쌀수록 효과가 크지만 1당 가격도 오른다
const ATTRIBUTE_GRADES = [
  { code: "basic", price: 1000, amount: 1, weight: 3 },
  { code: "advanced", price: 4000, amount: 2, weight: 2 },
  { code: "elite", price: 15000, amount: 4, weight: 1 },
];

// 능력치마다 두 종류씩 있어서 등급당 2개가 된다
type AttributeFamily = {
  code: string;
  attribute: Attribute;
  playerType?: PlayerType;
  description: string;
  // 기본, 고급, 최고급 이름
  names: [string, string, string];
};

const ATTRIBUTE_FAMILIES: AttributeFamily[] = [
  {
    code: "custom_bat",
    attribute: "contact",
    playerType: "batter",
    description: "손에 맞는 배트로 공을 맞혀서 컨택이 좋아진다.",
    names: ["연습용 배트", "맞춤 배트", "명장의 수제 배트"],
  },
  {
    code: "batting_glove",
    attribute: "contact",
    playerType: "batter",
    description: "손 감각이 살아나서 컨택이 좋아진다.",
    names: ["배팅 장갑", "가죽 배팅 장갑", "장인의 배팅 장갑"],
  },
  {
    code: "barbell",
    attribute: "power",
    playerType: "batter",
    description: "근력을 길러서 파워가 좋아진다.",
    names: ["아령 세트", "고중량 바벨", "챔피언 바벨"],
  },
  {
    code: "protein",
    attribute: "power",
    playerType: "batter",
    description: "근육이 붙어서 파워가 좋아진다.",
    names: ["단백질 보충제", "근력 보충제 세트", "프로 전용 보충제"],
  },
  {
    code: "vision_goggles",
    attribute: "plate_discipline",
    playerType: "batter",
    description: "공을 끝까지 보는 눈을 길러서 선구안이 좋아진다.",
    names: ["시력 훈련 안경", "선구안 고글", "트래킹 고글"],
  },
  {
    code: "zone_pad",
    attribute: "plate_discipline",
    playerType: "batter",
    description: "스트라이크 존을 몸에 익혀서 선구안이 좋아진다.",
    names: ["투구 궤적 카드", "존 분석 패드", "스마트 존 분석기"],
  },
  {
    code: "light_spikes",
    attribute: "speed",
    playerType: "batter",
    description: "첫발이 가벼워져서 스피드가 좋아진다.",
    names: ["훈련용 스파이크", "경량 스파이크", "카본 스파이크"],
  },
  {
    code: "stopwatch",
    attribute: "speed",
    playerType: "batter",
    description: "기록을 재며 달려서 스피드가 좋아진다.",
    names: ["스톱워치", "주루 계측기", "레이저 계측기"],
  },
  {
    code: "custom_glove",
    attribute: "defense",
    playerType: "batter",
    description: "포구가 안정돼서 수비가 좋아진다.",
    names: ["연습용 글러브", "맞춤 글러브", "명장의 수제 글러브"],
  },
  {
    code: "fungo_balls",
    attribute: "defense",
    playerType: "batter",
    description: "공을 수없이 받아서 수비가 좋아진다.",
    names: ["펑고 공 바구니", "펑고 머신", "전용 수비 훈련 세트"],
  },
  {
    code: "radar_gun",
    attribute: "velocity",
    playerType: "pitcher",
    description: "매 공의 속도를 재며 던져서 구속이 좋아진다.",
    names: ["휴대용 스피드건", "구속 측정기", "초고속 측정 장비"],
  },
  {
    code: "weighted_ball",
    attribute: "velocity",
    playerType: "pitcher",
    description: "무거운 공으로 팔 스피드를 키워서 구속이 좋아진다.",
    names: ["웨이티드 볼", "프로 웨이티드 볼", "챔피언 웨이티드 볼"],
  },
  {
    code: "target_net",
    attribute: "control",
    playerType: "pitcher",
    description: "표적을 맞히며 던져서 제구가 좋아진다.",
    names: ["표적 네트", "제구 타깃 세트", "스마트 표적"],
  },
  {
    code: "tubing_band",
    attribute: "control",
    playerType: "pitcher",
    description: "투구 폼이 일정해져서 제구가 좋아진다.",
    names: ["튜빙 밴드", "프로 튜빙 밴드", "전용 튜빙 세트"],
  },
  {
    code: "spin_ball",
    attribute: "stuff",
    playerType: "pitcher",
    description: "공의 회전을 살려서 구위가 좋아진다.",
    names: ["회전 연습구", "스핀 측정구", "스마트 회전구"],
  },
  {
    code: "hand_gripper",
    attribute: "stuff",
    playerType: "pitcher",
    description: "손가락 힘을 길러서 구위가 좋아진다.",
    names: ["악력기", "고강도 악력기", "티타늄 악력기"],
  },
  {
    code: "grip_ball",
    attribute: "breaking_ball",
    playerType: "pitcher",
    description: "실밥을 채는 법을 익혀서 변화구가 좋아진다.",
    names: ["그립 연습구", "변화구 그립 레슨", "전설의 그립 레슨"],
  },
  {
    code: "pitch_notebook",
    attribute: "breaking_ball",
    playerType: "pitcher",
    description: "구종 연구를 기록해서 변화구가 좋아진다.",
    names: ["구종 노트", "구종 연구서", "비전의 구종서"],
  },
  {
    code: "scouting_tablet",
    attribute: "game_management",
    playerType: "pitcher",
    description: "상대 타자의 약점을 공부해서 경기 운영이 좋아진다.",
    names: ["전력 분석 노트", "전력 분석 태블릿", "전담 분석 시스템"],
  },
  {
    code: "video_monitor",
    attribute: "game_management",
    playerType: "pitcher",
    description: "경기 영상을 돌려 봐서 경기 운영이 좋아진다.",
    names: ["경기 영상 구독", "타자 영상 분석", "전담 영상 분석관"],
  },
  {
    code: "foam_roller",
    attribute: "durability",
    description: "매일 몸을 풀어서 내구성이 좋아진다.",
    names: ["폼 롤러", "마사지 건", "전신 회복기"],
  },
  {
    code: "knee_brace",
    attribute: "durability",
    description: "관절을 보호해서 내구성이 좋아진다.",
    names: ["무릎 보호대", "맞춤 보호대", "장기 몸 관리 프로그램"],
  },
];

function attributeItems(family: AttributeFamily): ItemContent[] {
  return ATTRIBUTE_GRADES.map((grade, index) => ({
    code: `${family.code}_${grade.code}`,
    name: family.names[index],
    description: family.description,
    price: grade.price,
    weight: grade.weight,
    playerType: family.playerType,
    effect: { attributes: { [family.attribute]: grade.amount } },
  }));
}

// 컨디션과 피로 회복은 그 시즌이 끝날 때까지 간다. 회복의 수치는 경기당 피로 회복량에 더한다
const SEASON_ITEMS: ItemContent[] = [
  {
    code: "vitamin_pack",
    name: "종합 비타민",
    description: "영양을 챙겨서 시즌 내내 컨디션이 좋아진다.",
    price: 800,
    weight: 5,
    effect: { season: { condition: 5 } },
  },
  {
    code: "meal_plan",
    name: "맞춤 식단",
    description: "식단을 관리해서 시즌 내내 컨디션이 좋아진다.",
    price: 3000,
    weight: 4,
    effect: { season: { condition: 10 } },
  },
  {
    code: "personal_nutritionist",
    name: "전담 영양사",
    description: "전담 영양사가 챙겨 줘서 시즌 내내 컨디션이 좋아진다.",
    price: 10000,
    weight: 3,
    effect: { season: { condition: 15 } },
  },
  {
    code: "sports_massage",
    name: "스포츠 마사지",
    description: "근육을 풀어서 시즌 내내 피로가 빨리 풀린다.",
    price: 800,
    weight: 5,
    effect: { season: { recovery: 0.1 } },
  },
  {
    code: "ice_bath",
    name: "아이스 배스",
    description: "찬물로 회복을 앞당겨서 시즌 내내 피로가 빨리 풀린다.",
    price: 3000,
    weight: 4,
    effect: { season: { recovery: 0.2 } },
  },
  {
    code: "personal_therapist",
    name: "전담 물리치료사",
    description: "전담 치료사가 돌봐 줘서 시즌 내내 피로가 빨리 풀린다.",
    price: 10000,
    weight: 3,
    effect: { season: { recovery: 0.3 } },
  },
  {
    code: "personal_trainer",
    name: "개인 트레이너",
    description: "지금 단계에서 훈련을 한 번 더 할 수 있다.",
    price: 4000,
    weight: 4,
    effect: { trainings: 1 },
  },
];

// 사기를 올리는 아이템은 대부분 사치품이다. 그 시즌이 끝날 때까지 기분이 좋다
const MORALE_ITEMS: ItemContent[] = [
  {
    code: "mental_coaching",
    name: "멘탈 코칭",
    description: "마음을 다잡아서 시즌 내내 사기가 오른다.",
    price: 800,
    weight: 5,
    effect: { season: { morale: 5 } },
  },
  {
    code: "designer_suit",
    name: "명품 정장",
    description: "구장에 들어설 때마다 어깨가 펴져서 시즌 내내 사기가 오른다.",
    price: 2000,
    weight: 4,
    effect: { season: { morale: 8 } },
  },
  {
    code: "luxury_watch",
    name: "명품 시계",
    description: "손목을 볼 때마다 기분이 좋아서 시즌 내내 사기가 오른다.",
    price: 5000,
    weight: 4,
    effect: { season: { morale: 12 } },
  },
  {
    code: "sports_car",
    name: "스포츠카",
    description: "구장 가는 길이 즐거워서 시즌 내내 사기가 오른다.",
    price: 15000,
    weight: 3,
    effect: { season: { morale: LUXURY_MORALE.sportsCar } },
  },
  {
    code: "yacht",
    name: "요트",
    description: "쉬는 날이 기다려져서 시즌 내내 사기가 오른다.",
    price: 50000,
    weight: 2,
    effect: { season: { morale: LUXURY_MORALE.yacht } },
  },
  {
    code: "private_villa",
    name: "개인 별장",
    description: "성공을 실감해서 시즌 내내 사기가 오른다.",
    price: 100000,
    weight: 2,
    effect: { season: { morale: LUXURY_MORALE.villa } },
  },
];

export const ITEMS: ItemContent[] = [...ATTRIBUTE_FAMILIES.flatMap(attributeItems), ...SEASON_ITEMS, ...MORALE_ITEMS];

export function findItem(code: string): ItemContent | undefined {
  return ITEMS.find((item) => item.code === code);
}
