import { describe, expect, it } from "vitest";
import { createGame, type BattingLine, type GameLogEntry, type GameState, type PitchingLine } from "@/engine";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import { battingTones, buildEventHighlights, buildHighlights, pitchingTones, rankTone } from "@/lib/highlights";
import { BATTER, STARTER } from "../engine/helpers";

function game(gameNumber: number, change: Partial<GameLogEntry> = {}): GameLogEntry {
  const rank = { rank: 3, target: 1, gap: 2 };
  const status = { condition: 70, morale: 60, popularity: 10, stamina: 100, fatigue: 0 };
  return { gameNumber, split: "first_half", teamWon: true, missed: false, injury: null, status, rank, ...change };
}

function batting(line: Partial<BattingLine>): BattingLine {
  return { ...emptyBattingLine(), games: 1, ...line };
}

function pitching(line: Partial<PitchingLine>): PitchingLine {
  return { ...emptyPitchingLine(), games: 1, ...line };
}

const batter = createGame("highlights", BATTER);

function texts(log: GameLogEntry[], before: GameState = batter): string[] {
  return buildHighlights(log, before).map((highlight) => highlight.text);
}

describe("경기 사건 문구", () => {
  it("홈런은 시즌 누적으로 센다", () => {
    const log = [game(1, { batting: batting({ hits: 1, hr: 1 }) }), game(2, { batting: batting({ hits: 2, hr: 2 }) })];
    expect(texts(log)).toEqual(["시즌 1호 홈런", "한 경기 2홈런, 시즌 3호"]);
  });

  it("후반기는 전반기 기록에 이어서 센다", () => {
    const first = batting({ games: 72, hits: 70, hr: 9 });
    const before = { ...batter, season: { ...batter.season, batting: { first_half: first } } };
    expect(texts([game(73, { split: "second_half", batting: batting({ hits: 1, hr: 1 }) })], before)).toEqual(["시즌 10호 홈런"]);
  });

  it("3안타와 4타점 경기를 잡아낸다", () => {
    expect(texts([game(1, { batting: batting({ hits: 3, rbi: 4 }) })])).toEqual(["3안타 맹타", "4타점 활약"]);
  });

  it("연속 안타는 10경기부터, 안타가 끊기면 다시 센다", () => {
    const log = Array.from({ length: 10 }, (_, i) => game(i + 1, { teamWon: i % 2 === 0, batting: batting({ hits: 1 }) }));
    expect(texts(log)).toEqual(["10경기 연속 안타"]);
    log[4] = game(5, { teamWon: true, batting: batting({ hits: 0 }) });
    expect(texts(log)).toEqual([]);
  });

  it("팀 연승과 연패는 5경기마다 보여 준다", () => {
    const wins = Array.from({ length: 5 }, (_, i) => game(i + 1));
    const losses = Array.from({ length: 5 }, (_, i) => game(i + 6, { teamWon: false }));
    expect(texts([...wins, ...losses])).toEqual(["팀 5연승", "팀 5연패"]);
  });

  it("부상은 위험 표시로, 복귀도 알려 준다", () => {
    const injury = { code: "ankle_sprain", gameNumber: 1, games: 3 };
    const log = [game(1, { injury }), game(2, { missed: true }), game(3)];
    const result = buildHighlights(log, batter);
    expect(result[0]).toEqual({ gameNumber: 1, text: "발목 염좌 · 3경기 결장", tone: "danger" });
    expect(result[1].text).toBe("부상에서 복귀");
  });

  it("투수의 승리, 세이브, 호투, 탈삼진을 잡아낸다", () => {
    const starter = createGame("highlights-p", STARTER);
    const log = [
      game(1, { pitching: pitching({ gs: 1, wins: 1, outs: 21, so: 11 }) }),
      game(2, { pitching: pitching({ saves: 1, outs: 3, runsAllowed: 1 }) }),
    ];
    expect(texts(log, starter)).toEqual(["시즌 1승", "7이닝 무실점 호투", "탈삼진 11개", "시즌 1세이브"]);
  });

  it("시즌 초반이 지나고 1위에 오르면 한 번만 알려 준다", () => {
    const first = { rank: 1, target: 2, gap: 1 };
    const log = [game(10, { rank: first }), game(20, { rank: first }), game(21, { rank: first })];
    expect(texts(log).filter((text) => text.includes("1위"))).toEqual(["리그 1위 등극"]);
  });

  it("전반기가 이벤트로 끊겨도 시즌 누적을 이어서 센다", () => {
    const partial = batting({ games: 40, hits: 40, hr: 5 });
    const before = { ...batter, phase: "first_half" as const, season: { ...batter.season, batting: { first_half: partial } } };
    expect(texts([game(41, { batting: batting({ hits: 1, hr: 1 }) })], before)).toEqual(["시즌 6호 홈런"]);
  });

  it("시리즈 결과는 그 경기의 다른 기록보다 뒤에 온다", () => {
    const series = { stage: "playoff" as const, opponent: "daegu_lions", wins: 3, losses: 1, finished: true };
    const log = [game(150, { split: "postseason", series, batting: batting({ hits: 3 }) })];
    const list = texts(log);
    expect(list[list.length - 1]).toBe("플레이오프 통과");
    expect(list.indexOf("3안타 맹타")).toBeLessThan(list.length - 1);
  });

  it("마지막 시리즈를 이기면 우승, 지면 탈락을 알린다", () => {
    const finished = (wins: number, losses: number, stage: "final" | "wild_card") => [
      game(150, { split: "postseason", series: { stage, opponent: "daegu_lions", wins, losses, finished: true } }),
    ];
    expect(texts(finished(4, 2, "final"))).toContain("우승!");
    expect(texts(finished(0, 2, "wild_card"))).toContain("와일드카드에서 탈락");
  });

  it("포스트시즌이 시작되면 알려 주고 홈런을 따로 센다", () => {
    const log = [game(145, { split: "postseason", batting: batting({ hits: 1, hr: 1 }) })];
    expect(texts(log)).toEqual(["포스트시즌 시작", "포스트시즌 1호 홈런"]);
  });
});

describe("이벤트 결과", () => {
  const before = batter;
  const answered = (success: boolean): GameState => ({
    ...batter,
    season: {
      ...batter.season,
      events: [{ code: "night_practice", gameNumber: 30, option: 0, success }],
    },
  });

  it("성공은 강조색으로, 실패는 경고색으로 보여 주고 효과를 함께 적는다", () => {
    expect(buildEventHighlights(answered(true), before)[0]).toMatchObject({
      gameNumber: 30,
      tone: "special",
      text: expect.stringContaining("감을 잡았다"),
    });
    const failed = buildEventHighlights(answered(false), before)[0];
    expect(failed.tone).toBe("danger");
    expect(failed.text).toContain("피로도 +12");
  });

  it("이번 진행 전에 답한 이벤트는 다시 보여 주지 않는다", () => {
    expect(buildEventHighlights(answered(true), answered(true))).toEqual([]);
  });
});

describe("기록과 순위 강조", () => {
  it("기준을 넘은 기록만 강조하고, 수상 기준을 넘으면 더 강하게 보여 준다", () => {
    const tones = battingTones(batting({ ab: 400, hits: 120, hr: 45, rbi: 50 }));
    expect(tones["타율"]).toBe("accent");
    expect(tones["홈런"]).toBe("special");
    expect(tones["타점"]).toBeUndefined();
  });

  it("표본이 작을 때는 비율 기록을 강조하지 않는다", () => {
    expect(battingTones(batting({ ab: 10, hits: 8 }))["타율"]).toBeUndefined();
    expect(pitchingTones(pitching({ outs: 9, er: 0 }))["평균자책점"]).toBeUndefined();
  });

  it("평균자책점은 낮을수록 강조한다", () => {
    expect(pitchingTones(pitching({ outs: 300, er: 20 }))["평균자책점"]).toBe("special");
    expect(pitchingTones(pitching({ outs: 300, er: 30 }))["평균자책점"]).toBe("accent");
    expect(pitchingTones(pitching({ outs: 300, er: 60 }))["평균자책점"]).toBeUndefined();
  });

  it("1위와 가을야구권을 구분하고, 퓨처스에는 가을야구권이 없다", () => {
    expect(rankTone(1, "first_team")).toBe("special");
    expect(rankTone(5, "first_team")).toBe("accent");
    expect(rankTone(6, "first_team")).toBeUndefined();
    expect(rankTone(3, "futures")).toBeUndefined();
  });
});
