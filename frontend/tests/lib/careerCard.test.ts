import { describe, expect, it } from "vitest";
import type { SeasonRecord } from "@/engine";
import { cardTier, summarizeCareer, topAwards } from "@/lib/careerCard";

function season(change: Partial<SeasonRecord>): SeasonRecord {
  return {
    seasonNo: 1,
    year: 2026,
    age: 18,
    teamCode: "seoul_twins",
    level: "first_team",
    ovrEnd: 70,
    team: { wins: 72, losses: 72 },
    postseason: false,
    champion: false,
    bracket: [],
    rank: 5,
    salary: 3000,
    injuries: [],
    gamesMissed: 0,
    awards: [],
    items: [],
    ...change,
  };
}

describe("커리어 카드", () => {
  it("구단은 처음 뛴 순서대로 한 번씩 센다", () => {
    const history = [
      season({ year: 2026, teamCode: "seoul_twins" }),
      season({ year: 2027, teamCode: "tokyo_giants", champion: true }),
      season({ year: 2028, teamCode: "seoul_twins", ovrEnd: 91, awards: ["home_run_king"] }),
    ];
    const summary = summarizeCareer(history);
    expect(summary.teams).toEqual(["seoul_twins", "tokyo_giants"]);
    expect(summary).toMatchObject({ firstYear: 2026, lastYear: 2028, seasons: 3, bestOvr: 91, awards: 1, champions: 1 });
  });

  it("최고 OVR과 수상·우승으로 등급을 매긴다", () => {
    const base = { firstYear: 2026, lastYear: 2040, teams: [], seasons: 5, awards: 0, champions: 0, bestOvr: 70 };
    expect(cardTier({ ...base, bestOvr: 96 })).toBe("legend");
    expect(cardTier({ ...base, awards: 15, champions: 2 })).toBe("legend");
    expect(cardTier({ ...base, bestOvr: 89 })).toBe("allstar");
    expect(cardTier({ ...base, awards: 6 })).toBe("allstar");
    expect(cardTier({ ...base, seasons: 12 })).toBe("veteran");
    expect(cardTier(base)).toBe("pro");
  });

  it("많이 받은 상부터 이름으로 묶어 보여 준다", () => {
    const history = [
      season({ awards: ["home_run_king", "best_nine_batter"] }),
      season({ awards: ["home_run_king"] }),
      season({ awards: ["rbi_king", "home_run_king", "best_nine_batter"] }),
    ];
    expect(topAwards(history, 2)).toEqual(["홈런왕 3회", "베스트 나인 2회"]);
  });
});
