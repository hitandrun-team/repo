import { describe, expect, it } from "vitest";
import { AWARDS, AWARD_LEAGUE_SCALE, findAward } from "@/content/awards";
import { leagueOvr } from "@/content/tuning";
import { simulateBattingGame } from "@/engine/match/batting";
import { addBattingLines } from "@/engine/model/lines";
import { BATTER_ATTRIBUTES } from "@/engine/model/values";
import { createRng } from "@/engine/rng/rng";
import { avg, ops } from "@/lib/stats";
import { createGame, type GameState, type SeasonRecord } from "@/engine";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import { awardRaces, computeAwards } from "@/engine/season/awards";
import { AWARD_RANK } from "@/content/awards";
import { BATTER, RELIEVER, STARTER, playCareer, playToWrapUp } from "./helpers";

function record(change: Partial<SeasonRecord>): SeasonRecord {
  return {
    seasonNo: 1,
    year: 2026,
    age: 25,
    teamCode: "seoul_twins",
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

const greatBatter = { ...emptyBattingLine(), pa: 600, ab: 500, hits: 180, doubles: 30, hr: 45, rbi: 120, bb: 80, sb: 5 };
// 경쟁자가 아무리 잘해도 이기는 기록 (경쟁자는 평균에서 표준편차 3.5배 안쪽)
const monsterBatter = { ...emptyBattingLine(), pa: 650, ab: 540, hits: 240, doubles: 40, hr: 70, rbi: 170, bb: 100, sb: 5 };

function raceOf(season: SeasonRecord, code: string, state = veteran()) {
  return awardRaces(season, state).find((race) => race.award.code === code);
}

describe("수상", () => {
  it("타이틀은 그 시즌 1위 경쟁자보다 기록이 좋으면 받는다", () => {
    const codes = awardCodes(record({ batting: { first_half: monsterBatter } }));
    expect(codes).toEqual(expect.arrayContaining(["batting_title", "most_hits", "home_run_king", "rbi_king", "golden_glove_kbo_batter"]));
    expect(codes).not.toContain("stolen_base_king");
  });

  it("경쟁자 기록과 비교한 결과가 상과 같다", () => {
    for (let seasonNo = 1; seasonNo <= 30; seasonNo++) {
      const season = record({ seasonNo, batting: { first_half: greatBatter } });
      const race = raceOf(season, "home_run_king");
      expect(race?.mine).toBe(45);
      expect(race?.won).toBe(45 >= (race?.rival ?? Infinity));
      expect(awardCodes(season).includes("home_run_king")).toBe(race?.won);
    }
  });

  it("놓친 타이틀은 1위와의 차이가 클수록 순위가 내려가고, 받으면 1위, 출전 기준에 못 미치면 순위가 없다", () => {
    const hitter = (hr: number) => record({ batting: { first_half: { ...greatBatter, hr } } });
    const rival = raceOf(hitter(45), "home_run_king")?.rival ?? 0;
    expect(raceOf(hitter(rival + 5), "home_run_king")?.rank).toBe(1);
    // 한 개 차이면 2위, 차이가 벌어지면 순위가 내려간다 (한 번도 올라가지 않는다)
    expect(raceOf(hitter(rival - 1), "home_run_king")?.rank).toBe(2);
    const ranks = [1, 4, 8, 12, 20, 30].map((gap) => raceOf(hitter(Math.max(1, rival - gap)), "home_run_king")?.rank ?? 0);
    for (let i = 1; i < ranks.length; i++) expect(ranks[i]).toBeGreaterThanOrEqual(ranks[i - 1]);
    expect(ranks[ranks.length - 1]).toBeGreaterThan(AWARD_RANK.limit);
    expect(new Set(ranks).size).toBeGreaterThan(3);

    // 평균자책점은 낮을수록 좋다: 1위보다 높을수록 순위가 내려간다
    const ace = (runs: number) => record({ pitching: { first_half: { ...emptyPitchingLine(), games: 30, gs: 30, outs: 540, er: runs, runsAllowed: runs, so: 150 } } });
    const close = raceOf(ace(50), "era_title", veteran(STARTER));
    const far = raceOf(ace(90), "era_title", veteran(STARTER));
    expect(close?.rank).not.toBeNull();
    expect(far?.rank ?? 0).toBeGreaterThan(close?.rank ?? 99);

    // 타석이 모자라면 기록이 좋아도 순위가 없다
    const short = record({ batting: { first_half: { ...greatBatter, pa: 100, ab: 90 } } });
    expect(raceOf(short, "batting_title")?.rank).toBeNull();
  });

  it("경쟁자 기록은 시드와 시즌으로 정해지고 해마다 달라진다", () => {
    const rivals = Array.from({ length: 20 }, (_, i) => raceOf(record({ seasonNo: i + 1, batting: { first_half: greatBatter } }), "home_run_king")?.rival);
    const again = Array.from({ length: 20 }, (_, i) => raceOf(record({ seasonNo: i + 1, batting: { first_half: greatBatter } }), "home_run_king")?.rival);
    expect(again).toEqual(rivals);
    expect(new Set(rivals).size).toBeGreaterThan(3);
    for (const rival of rivals) expect(rival).toBeGreaterThan(20);
  });

  it("팀이 9위여도 타이틀은 받고, 리그 MVP만 못 받는다", () => {
    const codes = awardCodes(record({ rank: 9, batting: { first_half: monsterBatter } }));
    expect(codes).toContain("home_run_king");
    expect(codes).not.toContain("mvp_batter");
  });

  it("전반기와 후반기를 더해서 판단한다", () => {
    const half = { ...emptyBattingLine(), pa: 300, ab: 270, hits: 80, hr: 35 };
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

  it("MLB는 리그 수준이 높은 만큼 기준과 경쟁자 기록이 낮다", () => {
    const star = { ...emptyBattingLine(), pa: 600, ab: 520, hits: 190, doubles: 35, triples: 3, hr: 38, rbi: 100, bb: 70 };
    const kboSeason = record({ batting: { first_half: star } });
    const mlbSeason = record({ teamCode: "bronx_yankees", rank: 2, batting: { first_half: star } });
    expect(awardCodes(kboSeason)).not.toContain("mvp_batter");
    expect(awardCodes(mlbSeason)).toContain("mvp_batter");
    for (const code of ["home_run_king", "batting_title"]) {
      expect(raceOf(mlbSeason, code)?.rival).toBeLessThan(raceOf(kboSeason, code)?.rival ?? 0);
    }
    const ace = { ...emptyPitchingLine(), outs: 600, er: 40, wins: 20, so: 200, games: 30, gs: 30 };
    const kboEra = raceOf(record({ pitching: { first_half: ace } }), "era_title", veteran(STARTER))?.rival ?? 0;
    const mlbEra = raceOf(record({ teamCode: "bronx_yankees", pitching: { first_half: ace } }), "era_title", veteran(STARTER))?.rival ?? 0;
    expect(mlbEra).toBeGreaterThan(kboEra);
  });

  it("같은 기록이라도 리그마다 받는 상의 이름과 종류가 다르다", () => {
    const glove = { ...greatBatter, games: 144, chances: 650, errors: 5, greatPlays: 50 };
    const kbo = awardCodes(record({ batting: { first_half: glove } }));
    const mlb = awardCodes(record({ teamCode: "bronx_yankees", rank: 2, batting: { first_half: glove } }));
    expect(kbo).toEqual(expect.arrayContaining(["golden_glove_kbo_batter", "defense_award_kbo"]));
    expect(mlb).toEqual(expect.arrayContaining(["silver_slugger", "gold_glove"]));
    expect([...kbo, ...mlb]).not.toContain("best_nine_batter");
  });

  it("규정 이닝을 채운 평균자책점 0.00도 평균자책점상을 받는다", () => {
    const perfect = { ...emptyPitchingLine(), games: 30, gs: 30, outs: 600, er: 0, wins: 15, so: 180 };
    expect(raceOf(record({ pitching: { first_half: perfect } }), "era_title", veteran(STARTER))?.won).toBe(true);
  });

  it("수비 좋은 유격수는 OPS가 기준에 못 미쳐도 WAR로 MVP를 받는다", () => {
    const glove = { ...emptyBattingLine(), games: 144, pa: 620, ab: 540, hits: 175, doubles: 35, hr: 30, rbi: 100, bb: 75, chances: 650, errors: 8, greatPlays: 45 };
    expect(ops(glove)).toBeLessThan(1.18);
    const atPosition = (position: "SS" | "1B") => {
      const state = veteran();
      return { ...state, player: { ...state.player, position } } as GameState;
    };
    expect(awardCodes(record({ batting: { first_half: glove } }), atPosition("SS"))).toContain("mvp_batter");
    const noGlove = { ...glove, errors: 8, greatPlays: 8 };
    expect(awardCodes(record({ batting: { first_half: noGlove } }), atPosition("1B"))).not.toContain("mvp_batter");
  });

  it("MLB는 지구 3위 안이어야 가을야구권이라 MVP를 받는다", () => {
    const monster = { ...greatBatter, hits: 200, hr: 45, doubles: 40 };
    expect(awardCodes(record({ teamCode: "bronx_yankees", rank: 3, batting: { first_half: monster } }))).toContain("mvp_batter");
    expect(awardCodes(record({ teamCode: "bronx_yankees", rank: 4, batting: { first_half: monster } }))).not.toContain("mvp_batter");
  });

  it("리그별 기준 배율은 OVR 99 타자의 리그별 기록 비율과 맞는다", () => {
    const rng = createRng(99);
    const attrs = Object.fromEntries(BATTER_ATTRIBUTES.map((key) => [key, 99])) as never;
    const seasonAverage = (league: "KBO" | "NPB" | "MLB") => {
      const sums = { avg: 0, ops: 0, hr: 0 };
      const seasons = 300;
      for (let i = 0; i < seasons; i++) {
        let line = emptyBattingLine();
        for (let game = 0; game < 144; game++) line = addBattingLines(line, simulateBattingGame(rng, attrs, leagueOvr(league, "first_team"), "SS").line);
        sums.avg += avg(line) ?? 0;
        sums.ops += ops(line) ?? 0;
        sums.hr += line.hr;
      }
      return { avg: sums.avg / seasons, ops: sums.ops / seasons, hr: sums.hr / seasons };
    };
    const kbo = seasonAverage("KBO");
    for (const league of ["NPB", "MLB"] as const) {
      const other = seasonAverage(league);
      for (const stat of ["avg", "ops", "hr"] as const) {
        expect(Math.abs(other[stat] / kbo[stat] - (AWARD_LEAGUE_SCALE[league][stat] ?? 1))).toBeLessThan(0.03);
      }
    }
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

  // 커리어 60개를 끝까지 돌리는 검사라서, 다른 테스트와 함께 돌면 기본 제한 5초를 넘길 수 있다. 시간만 넉넉히 준다
  it("커리어 내내 상이 너무 많거나 적지 않다", { timeout: 20_000 }, () => {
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
  it("코드가 겹치지 않고, 경쟁이 없는 상은 조건이 비어 있지 않다", () => {
    expect(new Set(AWARDS.map((award) => award.code)).size).toBe(AWARDS.length);
    for (const award of AWARDS) {
      expect(award.conditions.length).toBeGreaterThan(0);
      if (award.race) continue;
      for (const group of award.conditions) expect(group.length).toBeGreaterThan(0);
    }
  });
});
