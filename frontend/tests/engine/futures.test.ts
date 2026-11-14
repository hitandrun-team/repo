import { describe, expect, it } from "vitest";
import { ALL_PRO_TEAMS, FUTURES_GROUPS, FUTURES_ONLY_TEAMS, KBO_FUTURES_TEAMS, LEAGUE_TEAMS } from "@/content/teams";
import { createGame, isFuturesStandings, rankGroup, step } from "@/engine";
import { newStandings, rankOf } from "@/engine/season/standings";
import { createRng } from "@/engine/rng/rng";
import { createSave, parseSave } from "@/storage/saveFile";
import { BATTER, playToWrapUp } from "./helpers";

describe("12팀 퓨처스 편성", () => {
  it("사진의 북부·남부 각 6팀이며 상무·울산은 1군·FA 명단에서 분리된다", () => {
    expect(FUTURES_GROUPS.north).toEqual(["daejeon_eagles", "jamsil_bears", "seoul_twins", "incheon_landers", "gocheok_heroes", "sangmu_phoenix"]);
    expect(FUTURES_GROUPS.south).toEqual(["daegu_lions", "busan_giants", "suwon_wiz", "gwangju_tigers", "changwon_dinos", "ulsan_whales"]);
    expect(new Set(Object.values(FUTURES_GROUPS).flat()).size).toBe(12);
    expect(ALL_PRO_TEAMS).toHaveLength(42);
    expect(LEAGUE_TEAMS.KBO).toHaveLength(10);
    for (const team of FUTURES_ONLY_TEAMS) expect(ALL_PRO_TEAMS.some((other) => other.code === team.code)).toBe(false);
  });

  it("퓨처스만 새 편성을 쓰고 소속 조 안에서 순위와 승차를 계산한다", () => {
    const standings = newStandings(createRng(7), "KBO", "futures");
    expect(isFuturesStandings(standings)).toBe(true);
    expect(rankGroup(standings, "seoul_twins")).toHaveLength(6);
    for (const row of standings) { row.wins = FUTURES_GROUPS.south.includes(row.teamCode) ? 100 : 10; row.losses = 144 - row.wins; }
    expect(rankOf(standings, "seoul_twins")).toBe(1);
    expect(newStandings(createRng(7), "KBO", "first_team")).toHaveLength(10);
    expect(newStandings(createRng(7), "NPB", "futures")).toHaveLength(14);
    expect(isFuturesStandings(newStandings(createRng(7), "NPB", "futures"))).toBe(false);
  });

  it("12팀이 모두 144경기를 치르고 내 팀 기록과 전체 승패가 맞는다", () => {
    const game = playToWrapUp(createGame("futures-144", BATTER));
    expect(game.level).toBe("futures");
    expect(game.season.standings).toHaveLength(KBO_FUTURES_TEAMS.length);
    for (const row of game.season.standings) expect(row.wins + row.losses).toBe(144);
    expect(game.season.standings.reduce((sum, row) => sum + row.wins - row.losses, 0)).toBe(0);
    expect(game.season.standings.find((row) => row.teamCode === game.teamCode)).toMatchObject(game.season.team);
    expect(game.history[0].rank).toBeLessThanOrEqual(6);
    expect(game.history[0].postseason).toBe(false);
    expect(parseSave(JSON.stringify(createSave(BATTER, [], game))).ok).toBe(true);
    const invalid = structuredClone(game);
    invalid.season.standings[0].teamCode = "unknown_club";
    expect(parseSave(JSON.stringify(createSave(BATTER, [], invalid))).ok).toBe(false);
  });

  it("기존 10팀 시즌은 승패를 보존하고 다음 시즌부터 새 편성을 쓴다", () => {
    const game = playToWrapUp(createGame("futures-old", BATTER));
    game.pendingDecision = null; game.transferOffers = [];
    game.season.standings = newStandings(createRng(9), "KBO");
    for (const row of game.season.standings) { row.wins = 72; row.losses = 72; }
    const raw = { ...createSave(BATTER, [], game), saveVersion: 16 };
    const parsed = parseSave(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.save.state.season.standings).toEqual(game.season.standings);
    expect(parsed.save.state.season.standings).toHaveLength(10);
    const next = step(parsed.save.state, { type: "advance" });
    expect(next.level).toBe("futures");
    expect(next.season.standings).toHaveLength(12);
  });
});
