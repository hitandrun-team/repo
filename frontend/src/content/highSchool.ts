// 고3 시즌. 프로에 들어가기 전 전국 고교 대회를 치르고, 그 성적으로 신인 드래프트에서 뽑힌다.
// 대회 이름은 실제 대회 이름이고, 대진과 결과는 게임이 만든다. 규칙 수치는 tuning.ts의 HIGH_SCHOOL, DRAFT에 있다.
import { schoolCountry } from "./teams";
import type { Phase } from "@/engine/model/values";

export type TournamentContent = {
  code: string;
  name: string;
  // 봄 대회는 겨울 훈련 뒤, 가을 대회는 여름 훈련 뒤에 치른다
  half: "first_half" | "second_half";
};

export const TOURNAMENTS: TournamentContent[] = [
  { code: "golden_lion", name: "황금사자기", half: "first_half" },
  { code: "blue_dragon", name: "청룡기", half: "first_half" },
  { code: "presidential", name: "대통령배", half: "second_half" },
  { code: "phoenix", name: "봉황대기", half: "second_half" },
];
export const JAPAN_TOURNAMENTS: TournamentContent[] = [
  {code:"senbatsu",name:"봄 센바쓰 고시엔",half:"first_half"},
  {code:"summer_koshien",name:"여름 고시엔",half:"second_half"},
];
export const ALL_TOURNAMENTS = [...TOURNAMENTS,...JAPAN_TOURNAMENTS];
export function tournamentsForSchool(school: string): TournamentContent[] {
  return schoolCountry(school) === "JP" ? JAPAN_TOURNAMENTS : TOURNAMENTS;
}

// 32강부터 결승까지 다섯 판을 모두 이기면 우승이다
export const TOURNAMENT_ROUNDS = ["32강", "16강", "8강", "준결승", "결승"] as const;

export function findTournament(code: string): TournamentContent | undefined {
  return ALL_TOURNAMENTS.find((tournament) => tournament.code === code);
}

// 이긴 경기 수로 대회 성적을 적는다. 다섯 번 이기면 우승, 결승에서 지면 준우승
export function tournamentResultLabel(wins: number): string {
  if (wins >= TOURNAMENT_ROUNDS.length) return "우승";
  if (wins === TOURNAMENT_ROUNDS.length - 1) return "준우승";
  return ["32강", "16강", "8강", "4강"][wins];
}

export type SchoolAwardContent = { code: string; name: string };

// 대회마다 주는 개인상. 기준은 tuning.ts의 HIGH_SCHOOL.awards
export const SCHOOL_AWARDS: SchoolAwardContent[] = [
  { code: "hs_mvp", name: "최우수선수상" },
  { code: "hs_batting", name: "타격상" },
  { code: "hs_home_run", name: "홈런상" },
  { code: "hs_pitching", name: "우수투수상" },
];

export function findSchoolAward(code: string): SchoolAwardContent | undefined {
  return SCHOOL_AWARDS.find((award) => award.code === code);
}

// 고3 시즌 화면에서 쓰는 단계 이름 (프로의 스프링캠프·전반기·올스타 브레이크·후반기·결산 자리)
export const SCHOOL_PHASE_LABELS = {
  preseason: "겨울 훈련",
  first_half: "봄 대회",
  allstar: "여름 훈련",
  second_half: "가을 대회",
  postseason: "가을 대회",
  wrap_up: "신인 드래프트",
} as const;
export function schoolPhaseLabel(phase: Phase, school: string): string {
  if(schoolCountry(school)==="JP") return ({preseason:"겨울 훈련",first_half:"봄 고시엔",allstar:"여름 준비",second_half:"여름 고시엔",postseason:"여름 고시엔",wrap_up:"일본 신인 드래프트"})[phase];
  return SCHOOL_PHASE_LABELS[phase];
}
