// 시즌 중 이벤트 목록. 조건, 선택지, 성공 확률, 결과를 데이터로 적어서 코드 없이 추가할 수 있다 (FE.md 8장).
// 종류, 조건, 확률, 효과는 모두 임시다 (GAME_RULES 6 TBD). 자동 진행은 첫 번째 선택지를 고른다.

import type { Effect } from "@/engine/model/types";
import type { Level, PlayerType, StatusKey } from "@/engine/model/values";

export type EventCondition = {
  level?: Level;
  playerType?: PlayerType;
  minAge?: number;
  maxAge?: number;
  // 이 상태 값이 min 이상, max 이하일 때만 일어난다
  status?: Partial<Record<StatusKey, { min?: number; max?: number }>>;
};

export type EventOutcome = { text: string; effect: Effect };

export type EventOption = {
  label: string;
  // 성공 확률. 없으면 항상 success가 나온다
  chance?: number;
  // 이 상태 값 또는 주 능력치("focus")가 높을수록 성공 확률이 오른다
  skill?: StatusKey | "focus";
  success: EventOutcome;
  failure?: EventOutcome;
};

export type EventContent = {
  code: string;
  title: string;
  text: string;
  when: EventCondition;
  weight: number;
  options: EventOption[];
};

export const EVENTS: EventContent[] = [
  {
    code: "night_practice",
    title: "코치의 야간 훈련 제안",
    text: "경기가 끝나고 코치가 조용히 불렀다. 오늘 밤 따로 훈련해 보자고 한다.",
    when: { maxAge: 30 },
    weight: 3,
    options: [
      {
        label: "남아서 훈련한다",
        chance: 0.65,
        skill: "condition",
        success: { text: "감을 잡았다", effect: { focus: 2, status: { fatigue: 8 } } },
        failure: { text: "몸만 무거워졌다", effect: { status: { fatigue: 12, condition: -4 } } },
      },
      {
        label: "오늘은 쉰다",
        success: { text: "푹 쉬고 다음 경기를 준비했다", effect: { status: { fatigue: -6 } } },
      },
    ],
  },
  {
    code: "veteran_advice",
    title: "베테랑의 조언",
    text: "팀 선배가 슬쩍 다가와 습관 하나를 고쳐 보라고 한다.",
    when: { maxAge: 26, level: "first_team" },
    weight: 2,
    options: [
      {
        label: "조언대로 바꿔 본다",
        chance: 0.6,
        skill: "morale",
        success: { text: "한결 편해졌다", effect: { focus: 1, status: { morale: 6 } } },
        failure: { text: "오히려 밸런스가 흔들렸다", effect: { status: { condition: -6 } } },
      },
      {
        label: "내 방식을 지킨다",
        success: { text: "흔들리지 않기로 했다", effect: { status: { morale: 2 } } },
      },
    ],
  },
  {
    code: "fan_signing",
    title: "팬 사인회 요청",
    text: "구단 홍보팀이 쉬는 날 팬 사인회에 나와 달라고 부탁한다.",
    when: {},
    weight: 3,
    options: [
      {
        label: "기꺼이 나간다",
        success: { text: "팬들의 응원에 힘이 났다", effect: { status: { popularity: 4, morale: 5, fatigue: 3 } } },
      },
      {
        label: "정중히 사양한다",
        success: { text: "휴식을 택했다", effect: { status: { fatigue: -4, popularity: -1 } } },
      },
    ],
  },
  {
    code: "tv_offer",
    title: "예능 출연 제안",
    text: "방송국에서 출연 제안이 왔다. 출연료가 꽤 괜찮지만 일정이 빡빡하다.",
    when: { level: "first_team", status: { popularity: { min: 25 } } },
    weight: 2,
    options: [
      {
        label: "출연한다",
        chance: 0.7,
        skill: "popularity",
        success: { text: "재치 있는 입담으로 화제가 됐다", effect: { money: 1500, status: { popularity: 6, fatigue: 5 } } },
        failure: { text: "말실수로 구설에 올랐다", effect: { money: 500, status: { popularity: -4, morale: -5 } } },
      },
      {
        label: "야구에 집중한다",
        success: { text: "시즌에 집중하기로 했다", effect: { status: { morale: 3 } } },
      },
    ],
  },
  {
    code: "playing_hurt",
    title: "몸이 무겁다",
    text: "피로가 쌓여 몸이 천근만근이다. 트레이너가 하루 쉬라고 권한다.",
    when: { status: { fatigue: { min: 25 } } },
    weight: 4,
    options: [
      {
        label: "트레이너 말을 듣는다",
        success: { text: "하루 쉬고 몸을 추슬렀다", effect: { status: { fatigue: -15, morale: -2 } } },
      },
      {
        label: "참고 뛴다",
        chance: 0.5,
        skill: "condition",
        success: { text: "투혼으로 동료들에게 인정받았다", effect: { status: { morale: 8, popularity: 3, fatigue: 4 } } },
        failure: { text: "몸 상태만 더 나빠졌다", effect: { status: { fatigue: 12, condition: -8 } } },
      },
    ],
  },
  {
    code: "slump_talk",
    title: "감독의 면담",
    text: "요즘 표정이 어둡다며 감독이 방으로 불렀다.",
    when: { status: { morale: { max: 50 } } },
    weight: 4,
    options: [
      {
        label: "고민을 털어놓는다",
        chance: 0.75,
        skill: "morale",
        success: { text: "마음이 가벼워졌다", effect: { status: { morale: 12 } } },
        failure: { text: "말이 잘 나오지 않았다", effect: { status: { morale: 2 } } },
      },
      {
        label: "괜찮다고 답한다",
        success: { text: "혼자 이겨 내기로 했다", effect: { status: { morale: 3 } } },
      },
    ],
  },
  {
    code: "scout_visit",
    title: "1군 코치의 방문",
    text: "1군 코치가 퓨처스 경기를 보러 왔다. 오늘은 눈도장을 찍을 기회다.",
    when: { level: "futures" },
    weight: 4,
    options: [
      {
        label: "내 야구를 보여 준다",
        chance: 0.55,
        skill: "focus",
        success: { text: "좋은 평가를 받았다", effect: { focus: 2, status: { morale: 8 } } },
        failure: { text: "긴장해서 실력을 못 보여 줬다", effect: { status: { morale: -4 } } },
      },
      {
        label: "평소대로 한다",
        success: { text: "차분히 하던 대로 했다", effect: { status: { condition: 3 } } },
      },
    ],
  },
  {
    code: "mentor_rookie",
    title: "후배의 부탁",
    text: "신인 후배가 쉬는 시간에 기술을 봐 달라고 찾아왔다.",
    when: { minAge: 30 },
    weight: 3,
    options: [
      {
        label: "시간을 내어 봐 준다",
        success: { text: "후배가 고마워했다", effect: { status: { morale: 6, popularity: 2, fatigue: 3 } } },
      },
      {
        label: "내 몸부터 챙긴다",
        success: { text: "개인 루틴을 지켰다", effect: { status: { fatigue: -5 } } },
      },
    ],
  },
  {
    code: "aging_routine",
    title: "새로운 몸 관리법",
    text: "트레이너가 나이에 맞는 몸 관리 루틴을 제안한다. 비용이 조금 든다.",
    when: { minAge: 32 },
    weight: 3,
    options: [
      {
        label: "루틴을 바꾼다",
        chance: 0.7,
        success: { text: "몸이 한결 가벼워졌다", effect: { money: -500, attributes: { durability: 4 }, status: { condition: 5 } } },
        failure: { text: "몸에 잘 맞지 않았다", effect: { money: -500 } },
      },
      {
        label: "하던 대로 한다",
        success: { text: "익숙한 방식을 지켰다", effect: {} },
      },
    ],
  },
  {
    code: "reporter_question",
    title: "곤란한 질문",
    text: "경기 뒤 인터뷰에서 기자가 팀 분위기를 두고 날카로운 질문을 던졌다.",
    when: { level: "first_team" },
    weight: 2,
    options: [
      {
        label: "솔직하게 답한다",
        chance: 0.6,
        skill: "morale",
        success: { text: "진솔한 답변이 호평을 받았다", effect: { status: { popularity: 5 } } },
        failure: { text: "발언이 기사 제목이 됐다", effect: { status: { popularity: -3, morale: -5 } } },
      },
      {
        label: "웃으며 넘긴다",
        success: { text: "무난하게 넘어갔다", effect: {} },
      },
    ],
  },
  {
    code: "extra_bullpen",
    title: "불펜 추가 투구",
    text: "투수 코치가 구종 하나를 더 다듬어 보자며 불펜으로 불렀다.",
    when: { playerType: "pitcher", maxAge: 32 },
    weight: 3,
    options: [
      {
        label: "공을 더 던진다",
        chance: 0.6,
        skill: "stamina",
        success: { text: "새 감각을 찾았다", effect: { attributes: { breaking_ball: 2 }, status: { fatigue: 7 } } },
        failure: { text: "어깨만 뻐근해졌다", effect: { status: { fatigue: 12 } } },
      },
      {
        label: "다음으로 미룬다",
        success: { text: "등판에 대비해 어깨를 아꼈다", effect: { status: { fatigue: -4 } } },
      },
    ],
  },
  {
    code: "extra_batting",
    title: "특타 자청",
    text: "오늘 타격감이 영 시원찮다. 경기 전 일찍 나와 공을 더 칠까 고민된다.",
    when: { playerType: "batter", maxAge: 32 },
    weight: 3,
    options: [
      {
        label: "일찍 나와 친다",
        chance: 0.6,
        skill: "condition",
        success: { text: "타이밍을 되찾았다", effect: { attributes: { contact: 2 }, status: { fatigue: 7 } } },
        failure: { text: "손바닥만 까졌다", effect: { status: { fatigue: 10, condition: -3 } } },
      },
      {
        label: "영상으로 대신한다",
        success: { text: "영상을 보며 문제를 찾았다", effect: { status: { morale: 2 } } },
      },
    ],
  },
  // 젊을 때 드물게 나오는 큰 이벤트. 최대 OVR 자체가 오른다
  {
    code: "hidden_talent",
    title: "숨은 재능의 발견",
    text: "전담 코치가 훈련 영상을 돌려 보더니 눈을 크게 떴다. 아직 드러나지 않은 재능이 있다고 한다.",
    when: { minAge: 20, maxAge: 23 },
    weight: 0.15,
    options: [
      {
        label: "몸을 처음부터 다시 만든다",
        chance: 0.7,
        skill: "morale",
        success: { text: "한계가 한 단계 넓어졌다", effect: { potential: 3, status: { fatigue: 10 } } },
        failure: { text: "몸이 아직 따라오지 못했다", effect: { status: { fatigue: 12, condition: -5 } } },
      },
      {
        label: "하던 대로 시즌에 집중한다",
        success: { text: "흔들리지 않고 시즌에 집중했다", effect: { status: { morale: 4 } } },
      },
    ],
  },
];

export function findEvent(code: string): EventContent | undefined {
  return EVENTS.find((event) => event.code === code);
}
