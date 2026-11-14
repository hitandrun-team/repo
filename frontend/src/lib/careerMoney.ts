// 몸값 흐름과 은퇴 가치. 커리어 화면의 "몸값" 칸이 쓴다.
// 몸값은 시즌 연봉이다. 은퇴 가치는 최고 몸값, 통산 수입, 업적(수상·우승·통산 기록 이정표)을 돈으로 바꿔 더한 값이다 (FE.md 💬G24)

import { findAward } from "@/content/awards";
import type { GameState } from "@/engine";
import { careerJourney } from "./careerJourney";

// 은퇴 가치 계산 비율. 단위는 만원
export const CAREER_VALUE = {
  // 최고 몸값의 몇 배를 쳐 줄지
  peakSalary: 3,
  // 통산 수입(연봉 + 상금 + 계약금)의 몇 배를 쳐 줄지
  income: 0.5,
  // 상 하나, 우승 한 번, 통산 기록 이정표 하나의 값
  award: 20_000,
  championship: 50_000,
  record: 30_000,
};

export type SalaryPoint = { year: number; salary: number; teamCode: string };

export type CareerMoney = {
  // 시즌마다 연봉 (몸값 흐름)
  points: SalaryPoint[];
  peak: SalaryPoint | null;
  salaryTotal: number;
  prizeTotal: number;
  incentiveTotal: number;
  signingBonus: number;
  income: number;
  // 은퇴 가치와 그 내역
  value: number;
  parts: { label: string; amount: number }[];
};

// 통산 기록 이정표만 센다 (데뷔·이적·은퇴 같은 발자취는 빼고 "통산 200홈런" 같은 것만)
function recordMarks(game: GameState): number {
  return careerJourney(game)
    .flatMap((stint) => stint.milestones)
    .filter((milestone) => milestone.kind === "record" && milestone.text.startsWith("통산 "))
    .reduce((sum, milestone) => sum + milestone.years.length, 0);
}

export function careerMoney(game: GameState): CareerMoney {
  const points = game.history.map((season) => ({ year: season.year, salary: season.salary, teamCode: season.teamCode }));
  const peak = points.reduce<SalaryPoint | null>((best, point) => (!best || point.salary > best.salary ? point : best), null);
  const salaryTotal = points.reduce((sum, point) => sum + point.salary, 0);
  const awardCodes = game.history.flatMap((season) => season.awards);
  const prizeTotal = awardCodes.reduce((sum, code) => sum + (findAward(code)?.effect.money ?? 0), 0);
  const signingBonus = game.highSchool?.draft?.bonus ?? 0;
  // 시즌 목표를 이뤄 받은 구단주 인센티브 (💬G38)
  const incentiveTotal = game.history.reduce((sum, season) => sum + (season.goalPaid ?? 0), 0);
  const income = salaryTotal + prizeTotal + signingBonus + incentiveTotal;

  const championships = game.history.filter((season) => season.champion).length;
  const marks = recordMarks(game);
  const parts = [
    { label: "최고 몸값 ×3", amount: Math.round((peak?.salary ?? 0) * CAREER_VALUE.peakSalary) },
    { label: "통산 수입의 절반", amount: Math.round(income * CAREER_VALUE.income) },
    { label: `수상 ${awardCodes.length}회`, amount: awardCodes.length * CAREER_VALUE.award },
    { label: `우승 ${championships}회`, amount: championships * CAREER_VALUE.championship },
    { label: `통산 기록 ${marks}개`, amount: marks * CAREER_VALUE.record },
  ];
  return {
    points,
    peak,
    salaryTotal,
    prizeTotal,
    incentiveTotal,
    signingBonus,
    income,
    value: parts.reduce((sum, part) => sum + part.amount, 0),
    parts,
  };
}
