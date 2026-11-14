import { describe, expect, it } from "vitest";
import { KBO_FUTURES_TEAMS, LEAGUE_TEAMS } from "@/content/teams";
import { POSTSEASON } from "@/content/tuning";
import {
  GAMES_PER_HALF,
  createGame,
  gamesBehind,
  rankStatus,
  sortStandings,
  stepWithLog,
  winPct,
  type Standing,
} from "@/engine";
import { createRng } from "@/engine/rng/rng";
import { rankOf, simulatedStandings } from "@/engine/season/standings";

const rankOfTeam = rankOf;
import { BATTER, advance, playToWrapUp } from "./helpers";

function row(teamCode: string, wins: number, losses: number): Standing {
  return { teamCode, wins, losses, strength: 0 };
}

const table = [row("a", 90, 54), row("b", 85, 59), row("c", 80, 64), row("d", 75, 69), row("e", 72, 72), row("f", 70, 74)];

describe("리그 순위표", () => {
  it("시즌이 끝나면 모든 구단이 144경기를 치르고, 전체 승과 패의 수가 같다", () => {
    const { season } = playToWrapUp(createGame("league", BATTER));
    for (const team of season.standings) expect(team.wins + team.losses).toBe(GAMES_PER_HALF * 2);

    const wins = season.standings.reduce((sum, team) => sum + team.wins, 0);
    const losses = season.standings.reduce((sum, team) => sum + team.losses, 0);
    expect(wins).toBe(losses);
    expect(season.standings).toHaveLength(KBO_FUTURES_TEAMS.length);
  });

  it("내 구단 줄은 시뮬레이션한 팀 성적과 같다", () => {
    const state = advance(createGame("league-mine", BATTER));
    expect(state.season.standings.find((team) => team.teamCode === state.teamCode)).toMatchObject(state.season.team);
  });

  it("경기 차를 계산한다", () => {
    expect(gamesBehind(row("a", 80, 64), row("b", 75, 68))).toBe(4.5);
    expect(winPct(row("a", 0, 0))).toBe(0);
  });

  it("승률순으로 정렬하고, 승률이 같으면 같은 순위다", () => {
    expect(sortStandings([...table].reverse()).map((team) => team.teamCode)).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(rankOf([row("a", 10, 5), row("b", 10, 5), row("c", 5, 10)], "b")).toBe(1);
  });

  it("1위는 2위와, 가을야구권은 1위와, 그 밖은 마지막 진출 순위와 비교한다", () => {
    expect(rankStatus(table, "a", "first_team")).toEqual({ rank: 1, target: 2, gap: 5 });
    expect(rankStatus(table, "c", "first_team")).toEqual({ rank: 3, target: 1, gap: 10 });
    expect(rankStatus(table, "f", "first_team")).toEqual({ rank: 6, target: POSTSEASON.teams, gap: 2 });
  });

  it("퓨처스는 가을야구가 없어서 1위와 비교한다", () => {
    expect(rankStatus(table, "f", "futures")).toEqual({ rank: 6, target: 1, gap: 20 });
  });

  it("1군이 순위 안에 들면 포스트시즌에 나가고, 시즌 기록에 순위가 남는다", () => {
    let seen = { in: false, out: false };
    for (let i = 0; i < 80 && !(seen.in && seen.out); i++) {
      const state = { ...createGame(`ps-${i}`, BATTER), level: "first_team" as const };
      const record = playToWrapUp(state).history[0];
      expect(record.rank).toBeGreaterThanOrEqual(1);
      expect(record.postseason).toBe((record.rank ?? 99) <= POSTSEASON.teams);
      seen = record.postseason ? { ...seen, in: true } : { ...seen, out: true };
    }
    expect(seen).toEqual({ in: true, out: true });
  });

  it("경기별 기록에 그 시점의 순위가 들어 있다", () => {
    const { state, log } = stepWithLog(createGame("log-rank", BATTER), { type: "advance" });
    expect(log[log.length - 1].rank).toEqual(rankStatus(state.season.standings, state.teamCode, state.level));
  });
});

describe("구단 실력", () => {
  it("리그마다 실력의 합이 0이다", () => {
    for (const teams of Object.values(LEAGUE_TEAMS)) {
      expect(Math.abs(teams.reduce((sum, team) => sum + (team.rating ?? 0), 0))).toBeLessThan(1e-9);
    }
  });

  it("실력이 높은 구단이 평균적으로 순위가 높다", () => {
    const ranks = new Map<string, number[]>();
    for (let i = 0; i < 60; i++) {
      const table = simulatedStandings(createRng(i + 1), "KBO");
      for (const row of table) ranks.set(row.teamCode, [...(ranks.get(row.teamCode) ?? []), rankOfTeam(table, row.teamCode)]);
    }
    const average = (code: string) => (ranks.get(code) ?? []).reduce((a, b) => a + b, 0) / 60;
    expect(average("seoul_twins")).toBeLessThan(average("gocheok_heroes") - 3);
  });

  it("이 선수의 구단도 전력이 강하면 더 많이 이긴다", () => {
    const winRate = (teamCode: string) => {
      let wins = 0;
      let games = 0;
      for (let i = 0; i < 40; i++) {
        const base = createGame(`edge-${i}`, BATTER);
        const state = { ...base, teamCode, contracts: [{ ...base.contracts[0], teamCode }] };
        const { team } = advance(advance(state)).history[0];
        wins += team.wins;
        games += team.wins + team.losses;
      }
      return wins / games;
    };
    expect(winRate("seoul_twins")).toBeGreaterThan(winRate("gocheok_heroes") + 0.05);
  });
});
