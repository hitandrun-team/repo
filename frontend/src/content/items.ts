// 아이템 목록. 코드 없이 종류를 추가할 수 있다. 종류, 가격, 효과는 임시다 (GAME_RULES 4.3, 12.2 TBD).
// 가격 단위는 만원이다. 시즌에 하나만 살 수 있고, 비쌀수록 효과가 크다. 사는 곳은 스프링캠프와 올스타 브레이크다 (FE.md 💬G3, 💬G12)

import type { Effect } from "@/engine/model/types";
import type { Attribute, PlayerType } from "@/engine/model/values";

export type ItemContent = {
  code: string;
  name: string;
  price: number;
  // 없으면 타자와 투수 모두 쓴다
  playerType?: PlayerType;
  effect: Effect;
};

// 같은 아이템의 등급 묶음. 화면은 이 단위로 한 줄씩 보여 준다
export type ItemLine = {
  code: string;
  name: string;
  description: string;
  category: "attribute" | "status" | "training";
  playerType?: PlayerType;
  items: ItemContent[];
};

type Tier = { code: string; label: string; price: number; amount: number };

// 능력치 아이템은 영구히 오른다. 비쌀수록 효과가 크지만 1당 가격도 오른다
const ATTRIBUTE_TIERS: Tier[] = [
  { code: "basic", label: "기본", price: 1000, amount: 1 },
  { code: "advanced", label: "고급", price: 4000, amount: 2 },
  { code: "elite", label: "최고급", price: 15000, amount: 4 },
];

// 컨디션·사기 아이템은 그 시즌이 끝날 때까지 간다
const STATUS_TIERS: Tier[] = [
  { code: "basic", label: "기본", price: 800, amount: 5 },
  { code: "advanced", label: "고급", price: 3000, amount: 10 },
  { code: "elite", label: "최고급", price: 10000, amount: 15 },
];

// 회복 아이템의 amount는 경기당 피로 회복량에 더한다
const RECOVERY_TIERS: Tier[] = [
  { code: "basic", label: "기본", price: 800, amount: 0.1 },
  { code: "advanced", label: "고급", price: 3000, amount: 0.2 },
  { code: "elite", label: "최고급", price: 10000, amount: 0.3 },
];

type LineInput = Pick<ItemLine, "code" | "name" | "description" | "category" | "playerType">;

function tiered(line: LineInput, tiers: Tier[], effectOf: (amount: number) => Effect): ItemLine {
  return {
    ...line,
    items: tiers.map((tier) => ({
      code: `${line.code}_${tier.code}`,
      name: `${line.name} (${tier.label})`,
      price: tier.price,
      playerType: line.playerType,
      effect: effectOf(tier.amount),
    })),
  };
}

function attributeLine(
  code: string,
  name: string,
  description: string,
  attribute: Attribute,
  playerType?: PlayerType,
): ItemLine {
  const line: LineInput = { code, name, description, category: "attribute", playerType };
  return tiered(line, ATTRIBUTE_TIERS, (amount) => ({ attributes: { [attribute]: amount } }));
}

export const ITEM_LINES: ItemLine[] = [
  attributeLine("custom_bat", "맞춤 배트", "손에 맞는 배트로 타격 감각을 다듬는다.", "contact", "batter"),
  attributeLine("weight_program", "웨이트 프로그램", "타구에 힘을 싣는 근력을 기른다.", "power", "batter"),
  attributeLine("vision_training", "시력 훈련 장비", "공을 끝까지 보는 눈을 기른다.", "plate_discipline", "batter"),
  attributeLine("light_spikes", "경량 스파이크", "첫발이 가벼워진다.", "speed", "batter"),
  attributeLine("custom_glove", "맞춤 글러브", "포구가 안정된다.", "defense", "batter"),
  attributeLine("velocity_program", "구속 향상 프로그램", "하체 힘을 공끝으로 옮기는 법을 배운다.", "velocity", "pitcher"),
  attributeLine("pitch_tracking", "투구 분석 장비", "릴리스 포인트를 일정하게 잡는다.", "control", "pitcher"),
  attributeLine("spin_training", "회전수 훈련", "공의 움직임을 묵직하게 만든다.", "stuff", "pitcher"),
  attributeLine("grip_lesson", "변화구 그립 레슨", "구종의 꺾임을 날카롭게 다듬는다.", "breaking_ball", "pitcher"),
  attributeLine("video_analysis", "타자 영상 분석", "상대 타자의 약점을 미리 공부한다.", "game_management", "pitcher"),
  attributeLine("body_care", "장기 몸 관리", "오래 뛸 수 있는 몸을 만든다.", "durability"),
  tiered(
    {
      code: "condition_care",
      name: "전담 영양사",
      description: "식단을 관리해서 몸 상태를 높게 유지한다.",
      category: "status",
    },
    STATUS_TIERS,
    (amount) => ({ season: { condition: amount } }),
  ),
  tiered(
    {
      code: "mental_coaching",
      name: "멘탈 코칭",
      description: "슬럼프가 와도 쉽게 흔들리지 않는다.",
      category: "status",
    },
    STATUS_TIERS,
    (amount) => ({ season: { morale: amount } }),
  ),
  tiered(
    {
      code: "recovery_program",
      name: "회복 프로그램",
      description: "경기 뒤 피로가 빨리 풀려서 부상과 휴식이 줄어든다.",
      category: "status",
    },
    RECOVERY_TIERS,
    (amount) => ({ season: { recovery: amount } }),
  ),
  {
    code: "personal_trainer",
    name: "개인 트레이너",
    description: "지금 단계에서 훈련을 한 번 더 할 수 있다.",
    category: "training",
    items: [{ code: "personal_trainer", name: "개인 트레이너", price: 5000, effect: { trainings: 1 } }],
  },
];

export const ITEMS: ItemContent[] = ITEM_LINES.flatMap((line) => line.items);

export function findItem(code: string): ItemContent | undefined {
  return ITEMS.find((item) => item.code === code);
}
