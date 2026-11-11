import { describe, expect, it } from "vitest";
import { PRO_TEAMS, USA_TEAMS } from "@/content/teams";
import { createCareer, type GameState } from "@/engine";
import { summarizeCareer } from "@/lib/careerCard";
import { careerMoney } from "@/lib/careerMoney";
import { RANKING_CATEGORIES, formatScore, mlbMvpCount, rankEntries, rankingScores, type RankingEntry } from "@/lib/rankings";
import { BATTER, playCareer } from "../engine/helpers";

const retired = playCareer(createCareer("ranking-test", BATTER), 37);

// 시즌 몇 개를 골라 소속과 수상만 바꾼 커리어
function withSeasons(game: GameState, changes: { index: number; teamCode: string; level: "first_team" | "futures"; awards: string[] }[]): GameState {
  const history = game.history.map((season) => ({ ...season, awards: season.awards.filter((code) => !code.startsWith("mvp_")) }));
  for (const change of changes) history[change.index] = { ...history[change.index], ...change };
  return { ...game, history };
}

const mlb = USA_TEAMS[0].code;
const kbo = PRO_TEAMS[0].code;

describe("메이저리그 MVP", () => {
  it("미국 리그 1군 시즌의 MVP만 센다", () => {
    const game = withSeasons(retired, [
      { index: 0, teamCode: kbo, level: "first_team", awards: ["mvp_batter"] },
      { index: 1, teamCode: mlb, level: "first_team", awards: ["mvp_batter"] },
      { index: 2, teamCode: mlb, level: "first_team", awards: ["mvp_pitcher", "best_nine_pitcher"] },
      { index: 3, teamCode: mlb, level: "futures", awards: ["mvp_batter"] },
      { index: 4, teamCode: mlb, level: "first_team", awards: ["home_run_king"] },
    ]);
    expect(mlbMvpCount(game)).toBe(2);
  });
});

describe("랭킹 점수", () => {
  it("최고 OVR은 커리어 카드와, 은퇴 가치는 커리어 화면과 같은 값이다", () => {
    const scores = rankingScores(retired);
    expect(scores.best_ovr).toBe(summarizeCareer(retired.history).bestOvr);
    expect(scores.career_value).toBe(careerMoney(retired).value);
    expect(Object.keys(scores).sort()).toEqual([...RANKING_CATEGORIES].sort());
  });

  it("부문마다 단위를 붙여 보여 준다", () => {
    expect(formatScore("mlb_mvp", 3)).toBe("3회");
    expect(formatScore("best_ovr", 92)).toBe("92");
    expect(formatScore("career_value", 2_476_900)).toBe("247억 6,900만 원");
    expect(formatScore("career_value", 2_476_900, true)).toBe("247.7억 원");
    expect(formatScore("career_value", 2_520_000, true)).toBe("252억 원");
    expect(formatScore("career_value", 8_500, true)).toBe("8,500만 원");
  });
});

describe("줄 세우기", () => {
  const entry = (id: string, mlb_mvp: number, best_ovr: number, career_value: number): RankingEntry => ({
    id,
    name: `선수${id}`,
    scores: { mlb_mvp, best_ovr, career_value },
  });
  const a = entry("a", 2, 90, 100);
  const b = entry("b", 0, 95, 300);
  const c = entry("c", 2, 92, 50);
  const d = entry("d", 0, 95, 300);

  it("고른 부문이 높은 순서이고, 같으면 다른 부문으로 가린다", () => {
    expect(rankEntries([a, b, c, d], "best_ovr").map(({ entry: e }) => e.id)).toEqual(["b", "d", "c", "a"]);
    expect(rankEntries([a, b, c, d], "career_value").map(({ entry: e }) => e.id)).toEqual(["b", "d", "a", "c"]);
  });

  it("세 부문이 모두 같으면 같은 순위를 주고, 다음 순위는 그만큼 건너뛴다", () => {
    expect(rankEntries([a, b, c, d], "best_ovr").map(({ rank }) => rank)).toEqual([1, 1, 3, 4]);
  });

  it("메이저리그 MVP는 한 번도 받지 못한 선수를 빼고 센다", () => {
    const ranked = rankEntries([a, b, c, d], "mlb_mvp");
    expect(ranked.map(({ entry: e }) => e.id)).toEqual(["c", "a"]);
    expect(ranked.map(({ rank }) => rank)).toEqual([1, 2]);
  });

  it("받은 목록은 건드리지 않는다", () => {
    const list = [a, b, c];
    rankEntries(list, "best_ovr");
    expect(list).toEqual([a, b, c]);
  });
});
