import { describe, expect, it } from "vitest";
import { createGame, type BattingLine, type GameLogEntry, type GameState, type PitchingLine } from "@/engine";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import { buildHighlights } from "@/lib/highlights";
import { BATTER, STARTER } from "../engine/helpers";

function game(gameNumber: number, change: Partial<GameLogEntry> = {}): GameLogEntry {
  return { gameNumber, split: "first_half", teamWon: true, missed: false, injury: null, ...change };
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

  it("포스트시즌이 시작되면 알려 주고 홈런을 따로 센다", () => {
    const log = [game(145, { split: "postseason", batting: batting({ hits: 1, hr: 1 }) })];
    expect(texts(log)).toEqual(["포스트시즌 시작", "포스트시즌 1호 홈런"]);
  });
});
