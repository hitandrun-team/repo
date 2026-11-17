// 랭킹: 은퇴한 선수를 세 부문으로 줄 세운다 (FE.md 💬G25, 💬E30).
// - 메이저리그 MVP: 미국 리그 1군에서 받은 시즌 MVP 횟수
// - 최고 OVR: 커리어에서 가장 높았던 OVR
// - 은퇴 가치: 커리어 화면의 은퇴 가치와 같은 계산 (lib/careerMoney.ts, 💬G24)
// 점수는 세이브 속 게임 상태만으로 정해진다. 서버 전체 랭킹도 같은 점수를 쓰도록 이 계산을 기준으로 삼는다

import { leagueOf } from "@/content/teams";
import type { GameState } from "@/engine";
import { careerMoney } from "./careerMoney";
import { formatSalary } from "./stats";

export const RANKING_CATEGORIES = ["mlb_mvp", "best_ovr", "career_value"] as const;
export type RankingCategory = (typeof RANKING_CATEGORIES)[number];

// short는 순위표 한 줄 안에서 다른 부문을 함께 적을 때 쓰는 짧은 이름
export const RANKING_INFO: Record<RankingCategory, { label: string; short: string; description: string }> = {
  mlb_mvp: {
    label: "메이저리그 MVP",
    short: "MLB MVP",
    description: "미국 리그 1군에서 받은 시즌 MVP(타자)·사이영상(투수) 횟수예요. 한 번 이상 받은 선수만 올라요.",
  },
  best_ovr: {
    label: "최고 OVR",
    short: "최고 OVR",
    description: "커리어에서 가장 높았던 OVR이에요.",
  },
  career_value: {
    label: "은퇴 가치",
    short: "은퇴 가치",
    description: "최고 몸값 ×3, 통산 수입의 절반, 수상·우승·통산 기록을 돈으로 바꿔 더한 값이에요. 커리어 화면과 같은 계산이에요.",
  },
};

export type RankingScores = Record<RankingCategory, number>;

// cy_young은 MLB 투수의 MVP 역할이므로 함께 집계한다
const MVP_AWARDS = new Set(["mvp_batter", "mvp_pitcher", "cy_young"]);

// 미국 리그 1군 시즌에 받은 MVP만 센다 (한국·일본·대만 MVP와 퓨처스는 빼고)
export function mlbMvpCount(game: GameState): number {
  return game.history.filter(
    (season) => season.level === "first_team" && leagueOf(season.teamCode) === "MLB" && season.awards.some((code) => MVP_AWARDS.has(code)),
  ).length;
}

export function rankingScores(game: GameState): RankingScores {
  return {
    mlb_mvp: mlbMvpCount(game),
    // 커리어 카드의 최고 OVR과 같다 (시즌이 끝났을 때의 OVR 중 가장 높은 값)
    best_ovr: game.history.reduce((best, season) => Math.max(best, season.ovrEnd), 0),
    career_value: careerMoney(game).value,
  };
}

// compact면 은퇴 가치를 "252.2억 원"처럼 줄인다 (좁은 순위표용). 아니면 커리어 화면과 같은 "252억 1,900만 원"
export function formatScore(category: RankingCategory, value: number, compact = false): string {
  if (category === "mlb_mvp") return `${value}회`;
  if (category === "career_value") {
    if (!compact || value < 10_000) return formatSalary(value);
    return `${(Math.round(value / 1000) / 10).toLocaleString("ko-KR")}억 원`;
  }
  return String(value);
}

// 줄 세울 선수 한 명. id는 화면에서 줄을 구분하는 값이다 (서버 커리어 번호나 시드)
export type RankingEntry = {
  id: string;
  name: string;
  scores: RankingScores;
};

// 점수가 같으면 다른 두 부문을 차례로 비교하고, 그래도 같으면 같은 순위를 준다 (1, 1, 3위처럼).
// 메이저리그 MVP는 한 번도 받지 못한 선수를 빼고 센다
export function rankEntries<T extends RankingEntry>(entries: T[], category: RankingCategory): { rank: number; entry: T }[] {
  const others = RANKING_CATEGORIES.filter((code) => code !== category);
  const order = [category, ...others];
  const compare = (a: T, b: T) => {
    for (const code of order) {
      const diff = b.scores[code] - a.scores[code];
      if (diff !== 0) return diff;
    }
    return 0;
  };
  const sorted = entries
    .filter((entry) => category !== "mlb_mvp" || entry.scores.mlb_mvp > 0)
    .sort((a, b) => compare(a, b) || a.name.localeCompare(b.name, "ko") || a.id.localeCompare(b.id));
  return sorted.map((entry, index) => {
    let first = index;
    while (first > 0 && compare(sorted[first - 1], entry) === 0) first--;
    return { rank: first + 1, entry };
  });
}
