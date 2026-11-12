import { describe, expect, it } from "vitest";
import { createCareer, createGame, type SeasonRecord } from "@/engine";
import { CARD_TIER_LABELS, cardTier, careerCardData, summarizeCareer, topAwards } from "@/lib/careerCard";
import { formatSalary } from "@/lib/stats";
import { BATTER, RELIEVER, STARTER, playCareer } from "../engine/helpers";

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

describe("카드에 들어가는 내용 (화면과 저장 이미지가 함께 쓴다)", () => {
  it("프로 시즌이 없으면 카드가 없다", () => {
    expect(careerCardData(createGame("card-empty", BATTER))).toBeNull();
  });

  it("이름, 등급, 해, 구단, 기록 6칸, 배지 4개, 통산 연봉이 들어간다", () => {
    const retired = playCareer(createCareer("card-data", BATTER), 38);
    const data = careerCardData(retired);
    if (!data) throw new Error("카드가 없다");
    const summary = summarizeCareer(retired.history);
    expect(data.name).toBe(retired.player.name);
    expect(CARD_TIER_LABELS[data.tier]).toBeTruthy();
    expect(data.years).toBe(`${summary.firstYear}–${summary.lastYear}`);
    expect(data.role).toContain(`등번호 ${retired.player.look.number}`);
    // 출신 학교가 맨 앞이고, 뛴 구단이 겹치지 않게 이어진다
    expect(data.teams).toEqual([retired.player.school, ...summary.teams]);
    expect(data.stats).toHaveLength(6);
    expect(data.stats[0][0]).toBe("경기");
    expect(data.badges).toEqual([`${summary.seasons}시즌`, `최고 OVR ${summary.bestOvr}`, `우승 ${summary.champions}회`, `수상 ${summary.awards}회`]);
    expect(data.earnings).toBe(`통산 연봉 ${formatSalary(retired.history.reduce((sum, season) => sum + season.salary, 0))}`);
  });

  it("투수는 보직에 맞는 기록 칸을 쓴다", () => {
    const labels = (input: typeof STARTER) => careerCardData(playCareer(createGame("card-pitcher", input), 36))?.stats.map(([label]) => label);
    expect(labels(STARTER)).toEqual(["경기", "승", "평균자책점", "탈삼진", "이닝", "WHIP"]);
    expect(labels(RELIEVER)).toEqual(["경기", "세이브", "홀드", "평균자책점", "탈삼진", "이닝"]);
  });
});
