import { describe, expect, it } from "vitest";
import { AWARDS, findAward } from "@/content/awards";
import { createGame, type GameState, type SeasonRecord } from "@/engine";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import { computeAwards } from "@/engine/season/awards";
import { BATTER, RELIEVER, STARTER, playCareer, playToWrapUp } from "./helpers";

function record(change: Partial<SeasonRecord>): SeasonRecord {
  return {
    seasonNo: 1,
    year: 2026,
    age: 25,
    teamCode: "seoul_comets",
    level: "first_team",
    ovrEnd: 80,
    team: { wins: 80, losses: 64 },
    postseason: false,
    champion: false,
    bracket: [],
    rank: 3,
    salary: 10_000,
    injuries: [],
    gamesMissed: 0,
    awards: [],
    items: [],
    ...change,
  };
}

const veteran = (input = BATTER): GameState => ({
  ...createGame("award", input),
  history: [record({})],
});

function awardCodes(season: SeasonRecord, state = veteran()): string[] {
  return computeAwards(season, state).map((award) => award.code);
}

const greatBatter = { ...emptyBattingLine(), pa: 600, ab: 500, hits: 180, doubles: 30, hr: 35, rbi: 110, bb: 80, sb: 5 };

describe("수상", () => {
  it("기준을 넘은 타자 타이틀을 준다", () => {
    const codes = awardCodes(record({ batting: { first_half: greatBatter } }));
    expect(codes).toContain("home_run_king");
    expect(codes).toContain("rbi_king");
    expect(codes).toContain("best_nine_batter");
    expect(codes).not.toContain("stolen_base_king");
  });

  it("전반기와 후반기를 더해서 판단한다", () => {
    const half = { ...emptyBattingLine(), pa: 300, ab: 270, hits: 80, hr: 16 };
    expect(awardCodes(record({ batting: { first_half: half, second_half: half } }))).toContain("home_run_king");
  });

  it("규정 타석을 못 채우면 타격왕이 아니다", () => {
    const short = { ...emptyBattingLine(), pa: 200, ab: 180, hits: 80 };
    expect(awardCodes(record({ batting: { first_half: short } }))).not.toContain("batting_title");
  });

  it("MVP는 팀이 가을야구권일 때만 받는다", () => {
    const monster = { ...greatBatter, hits: 200, hr: 45, doubles: 40 };
    expect(awardCodes(record({ rank: 3, batting: { first_half: monster } }))).toContain("mvp_batter");
    expect(awardCodes(record({ rank: 6, batting: { first_half: monster } }))).not.toContain("mvp_batter");
  });

  it("투수 타이틀은 투수에게만 준다", () => {
    const ace = { ...emptyPitchingLine(), outs: 600, er: 40, wins: 23, so: 230, games: 30, gs: 30 };
    const codes = awardCodes(record({ pitching: { first_half: ace } }), veteran(STARTER));
    expect(codes).toEqual(expect.arrayContaining(["era_title", "most_wins", "strikeout_king", "mvp_pitcher"]));
    expect(codes.every((code) => findAward(code)?.role === "pitcher")).toBe(true);
  });

  it("신인왕은 1군에서 뛴 첫 시즌에만 받는다", () => {
    const line = { ...emptyBattingLine(), pa: 450, ab: 400, hits: 120 };
    const rookie = { ...createGame("rookie", BATTER), history: [record({ level: "futures" })] };
    expect(awardCodes(record({ batting: { first_half: line } }), rookie)).toContain("rookie_batter");
    expect(awardCodes(record({ batting: { first_half: line } }), veteran())).not.toContain("rookie_batter");
  });

  it("포스트시즌 MVP는 포스트시즌 기록으로만 판단한다", () => {
    const hot = { ...emptyBattingLine(), pa: 20, ab: 18, hits: 10, hr: 3, bb: 2 };
    expect(awardCodes(record({ postseason: true, batting: { postseason: hot } }))).toContain("postseason_mvp_batter");
    expect(awardCodes(record({ postseason: false, batting: { first_half: hot } }))).not.toContain("postseason_mvp_batter");
  });

  it("퓨처스 선수는 퓨처스 상만 받는다", () => {
    const line = { ...emptyBattingLine(), pa: 500, ab: 450, hits: 150, hr: 35, rbi: 110 };
    expect(awardCodes(record({ level: "futures", batting: { first_half: line } }))).toEqual(["futures_batting_title"]);
  });

  it("상을 받으면 시즌 기록에 남는다", () => {
    for (let i = 0; i < 40; i++) {
      const state = playCareer(createGame(`award-career-${i}`, BATTER), 40);
      const season = state.history.find((item) => item.awards.length > 0);
      if (!season) continue;
      const prize = season.awards.reduce((sum, code) => sum + (findAward(code)?.effect.money ?? 0), 0);
      expect(prize).toBeGreaterThan(0);
      return;
    }
    throw new Error("상을 받은 시즌을 찾지 못했습니다.");
  });

  it("상금만큼 자금이 는다", () => {
    for (let i = 0; i < 200; i++) {
      const start = { ...createGame(`prize-${i}`, BATTER), level: "first_team" as const };
      const state = playToWrapUp(start);
      const [season] = state.history;
      if (season.awards.length === 0) continue;
      const prize = season.awards.reduce((sum, code) => sum + (findAward(code)?.effect.money ?? 0), 0);
      // 시즌 중 이벤트로 500만 원까지 쓸 수 있다
      expect(state.money).toBeGreaterThanOrEqual(season.salary + prize - 500);
      return;
    }
    throw new Error("상을 받은 시즌을 찾지 못했습니다.");
  });

  it("커리어 내내 상이 너무 많거나 적지 않다", () => {
    for (const input of [BATTER, STARTER, RELIEVER]) {
      let awards = 0;
      let seasons = 0;
      for (let i = 0; i < 20; i++) {
        const { history } = playCareer(createGame(`award-rate-${input.position}-${i}`, input), 40);
        const first = history.filter((season) => season.level === "first_team");
        seasons += first.length;
        awards += first.reduce((sum, season) => sum + season.awards.length, 0);
      }
      expect(awards / seasons).toBeGreaterThan(0.1);
      expect(awards / seasons).toBeLessThan(1.5);
    }
  });

});

describe("수상 데이터", () => {
  it("코드가 겹치지 않고 조건이 비어 있지 않다", () => {
    expect(new Set(AWARDS.map((award) => award.code)).size).toBe(AWARDS.length);
    for (const award of AWARDS) {
      expect(award.conditions.length).toBeGreaterThan(0);
      for (const group of award.conditions) expect(group.length).toBeGreaterThan(0);
    }
  });
});
