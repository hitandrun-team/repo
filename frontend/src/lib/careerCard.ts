import { findAward } from "@/content/awards";
import type { SeasonRecord } from "@/engine";

// 은퇴한 선수의 커리어 카드. 등급은 카드 테두리 색을 정한다 (레전드는 금, 올스타는 은, 베테랑은 동, 프로는 청록)
export type CardTier = "legend" | "allstar" | "veteran" | "pro";

export const CARD_TIER_LABELS: Record<CardTier, string> = {
  legend: "레전드",
  allstar: "올스타",
  veteran: "베테랑",
  pro: "프로",
};

export type CareerSummary = {
  firstYear: number;
  lastYear: number;
  seasons: number;
  bestOvr: number;
  awards: number;
  champions: number;
  // 뛴 구단을 처음 뛴 순서대로, 겹치지 않게
  teams: string[];
};

export function summarizeCareer(history: SeasonRecord[]): CareerSummary {
  return {
    firstYear: history[0].year,
    lastYear: history[history.length - 1].year,
    seasons: history.length,
    bestOvr: Math.max(...history.map((season) => season.ovrEnd)),
    awards: history.reduce((sum, season) => sum + season.awards.length, 0),
    champions: history.filter((season) => season.champion).length,
    teams: [...new Set(history.map((season) => season.teamCode))],
  };
}

// 최고 OVR과 수상·우승으로 등급을 매긴다
export function cardTier({ bestOvr, awards, champions, seasons }: CareerSummary): CardTier {
  if (bestOvr >= 95 || (awards >= 15 && champions >= 2)) return "legend";
  if (bestOvr >= 88 || awards >= 6) return "allstar";
  if (seasons >= 10) return "veteran";
  return "pro";
}

// 많이 받은 상부터 몇 개. 같은 이름의 상(투수·타자 베스트 나인 등)은 하나로 센다
export function topAwards(history: SeasonRecord[], count = 3): string[] {
  const tally = new Map<string, number>();
  for (const code of history.flatMap((season) => season.awards)) {
    const name = findAward(code)?.name ?? code;
    tally.set(name, (tally.get(name) ?? 0) + 1);
  }
  return [...tally]
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([name, times]) => `${name} ${times}회`);
}
