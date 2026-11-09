import { describe, expect, it } from "vitest";
import { TOURNAMENTS, TOURNAMENT_ROUNDS, tournamentResultLabel } from "@/content/highSchool";
import { PRO_TEAMS, SCHOOLS } from "@/content/teams";
import { DRAFT, ECONOMY, TRAINING } from "@/content/tuning";
import { createCareer, replay, step, stepWithLog, suggestAction, type Action, type GameState, type TournamentRecord } from "@/engine";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import { START_AGE } from "@/engine/model/rules";
import { draftBonus, schoolAwards } from "@/engine/season/highSchool";
import { BATTER, STARTER, playCareer } from "./helpers";

// 추천 선택으로 단계를 넘긴다. stop을 만족하면 멈춘다
function playUntil(state: GameState, stop: (state: GameState) => boolean, log: Action[] = []): GameState {
  let current = state;
  while (!stop(current)) {
    const action = suggestAction(current);
    log.push(action);
    current = step(current, action);
  }
  return current;
}

const drafted = (seed: string, input = BATTER) => playUntil(createCareer(seed, input), (state) => state.phase === "wrap_up");

function tournament(change: Partial<TournamentRecord>): TournamentRecord {
  return { code: "golden_lion", wins: 2, opponents: ["jangchung_hs", "yusin_hs", "bukil_hs"], awards: [], ...change };
}

describe("고3 시즌", () => {
  it("만 17세 고3으로 출신 학교 소속에서 시작하고 아직 계약이 없다", () => {
    const state = createCareer("school-start", BATTER);
    expect(state).toMatchObject({ seasonNo: 0, age: START_AGE - 1, year: ECONOMY.startYear - 1, phase: "preseason", teamCode: BATTER.school });
    expect(state.contracts).toEqual([]);
    expect(state.highSchool).toEqual({ school: BATTER.school, tournaments: [], draft: null });
    expect(state.trainingsLeft).toBe(TRAINING.perHub);
  });

  it("봄 대회 2개를 치르고 여름 훈련으로, 가을 대회 2개를 치르고 드래프트로 간다", () => {
    const spring = step(createCareer("school-flow", BATTER), { type: "advance" });
    expect(spring.phase).toBe("allstar");
    expect(spring.specialTrainingsLeft).toBe(TRAINING.specialAtAllstar);
    expect(spring.highSchool?.tournaments.map((record) => record.code)).toEqual(["golden_lion", "blue_dragon"]);

    const fall = step(spring, { type: "advance" });
    expect(fall.phase).toBe("wrap_up");
    expect(fall.highSchool?.tournaments.map((record) => record.code)).toEqual(TOURNAMENTS.map((content) => content.code));
    expect(fall.highSchool?.draft).not.toBeNull();
    expect(fall.history).toEqual([]);
  });

  it("대회는 질 때까지 치르고, 다섯 판을 다 이기면 우승이다", () => {
    for (let i = 0; i < 30; i++) {
      const state = drafted(`school-bracket-${i}`);
      for (const record of state.highSchool?.tournaments ?? []) {
        const champion = record.wins === TOURNAMENT_ROUNDS.length;
        expect(record.opponents).toHaveLength(champion ? record.wins : record.wins + 1);
        expect(new Set(record.opponents).size).toBe(record.opponents.length);
        expect(record.opponents).not.toContain(BATTER.school);
        for (const school of record.opponents) expect(SCHOOLS.some((item) => item.code === school)).toBe(true);
      }
    }
  });

  it("대회 경기는 진행 팝업에 대회와 라운드, 상대와 함께 남는다", () => {
    const { state, log } = stepWithLog(createCareer("school-log", BATTER), { type: "advance" });
    const records = state.highSchool?.tournaments ?? [];
    expect(log).toHaveLength(records.reduce((sum, record) => sum + record.opponents.length, 0));
    expect(log.map((game) => game.gameNumber)).toEqual(log.map((_, index) => index + 1));
    const first = records[0];
    const firstGames = log.filter((game) => game.tournament?.code === first.code);
    expect(firstGames.map((game) => game.tournament?.opponent)).toEqual(first.opponents);
    expect(firstGames.map((game) => game.tournament?.round)).toEqual(first.opponents.map((_, round) => round));
    expect(firstGames.filter((game) => game.teamWon)).toHaveLength(first.wins);
  });

  it("대회 결과 이름은 이긴 경기 수로 정한다", () => {
    expect(["32강", "16강", "8강", "4강", "준우승", "우승"].map((_, wins) => tournamentResultLabel(wins))).toEqual([
      "32강",
      "16강",
      "8강",
      "4강",
      "준우승",
      "우승",
    ]);
  });

  it("개인상은 기준을 넘으면 받고, 최우수선수상은 우승한 대회에서만 받는다", () => {
    const player = createCareer("school-award", BATTER).player;
    const hot = { ...emptyBattingLine(), games: 5, pa: 22, ab: 20, hits: 11, doubles: 2, hr: 2, bb: 2 };
    expect(schoolAwards(player, tournament({ wins: 5, batting: hot }))).toEqual(["hs_mvp", "hs_batting", "hs_home_run"]);
    expect(schoolAwards(player, tournament({ wins: 4, batting: hot }))).toEqual(["hs_batting", "hs_home_run"]);
    expect(schoolAwards(player, tournament({ batting: { ...emptyBattingLine(), games: 3, pa: 12, ab: 12, hits: 3 } }))).toEqual([]);

    const pitcher = createCareer("school-award-p", STARTER).player;
    const ace = { ...emptyPitchingLine(), games: 3, gs: 3, outs: 54, er: 2, runsAllowed: 2 };
    expect(schoolAwards(pitcher, tournament({ wins: 5, pitching: ace }))).toEqual(["hs_mvp", "hs_pitching"]);
  });
});

describe("신인 드래프트", () => {
  it("순위와 라운드, 구단, 계약금이 서로 맞고 하위 팀부터 뽑는다", () => {
    for (let i = 0; i < 40; i++) {
      const pick = drafted(`draft-${i}`).highSchool?.draft;
      if (!pick) throw new Error("드래프트 결과가 없다");
      expect(pick.overall).toBeGreaterThanOrEqual(1);
      expect(pick.overall).toBeLessThanOrEqual(DRAFT.rounds * PRO_TEAMS.length);
      expect(pick.round).toBe(Math.ceil(pick.overall / PRO_TEAMS.length));
      expect(pick.pick).toBe(((pick.overall - 1) % PRO_TEAMS.length) + 1);
      expect(PRO_TEAMS.some((team) => team.code === pick.teamCode)).toBe(true);
      expect(pick.rank).toBe(PRO_TEAMS.length - pick.pick + 1);
      expect(pick.bonus).toBe(draftBonus(pick.overall));
    }
  });

  it("앞 순위일수록 계약금이 많다", () => {
    const bonuses = [1, 2, 10, 11, 25, 40, 100].map(draftBonus);
    expect([...bonuses].sort((a, b) => b - a)).toEqual(bonuses);
    expect(draftBonus(1)).toBeGreaterThan(draftBonus(110));
  });

  it("능력이 좋은 고3일수록 앞 순위에 뽑힌다", () => {
    const average = (value: number) => {
      let sum = 0;
      for (let i = 0; i < 40; i++) {
        const start = createCareer(`draft-skill-${i}`, BATTER);
        const attributes = Object.fromEntries(Object.keys(start.player.attributes).map((key) => [key, value]));
        const boosted = { ...start, ovr: value, player: { ...start.player, attributes } as GameState["player"] };
        sum += playUntil(boosted, (state) => state.phase === "wrap_up").highSchool?.draft?.overall ?? 0;
      }
      return sum / 40;
    };
    expect(average(60)).toBeLessThan(average(44));
  });

  it("드래프트 뒤 진행하면 뽑힌 구단의 프로 1시즌이 계약금과 함께 시작한다", () => {
    for (let i = 0; i < 20; i++) {
      const state = drafted(`draft-pro-${i}`);
      const pick = state.highSchool?.draft;
      if (!pick) throw new Error("드래프트 결과가 없다");
      const pro = step(state, { type: "advance" });
      expect(pro).toMatchObject({ seasonNo: 1, age: START_AGE, year: ECONOMY.startYear, phase: "preseason", teamCode: pick.teamCode });
      expect(pro.money).toBe(state.money + pick.bonus);
      expect(pro.contracts).toEqual([expect.objectContaining({ type: "rookie", teamCode: pick.teamCode, startSeason: 1 })]);
      if (pick.overall <= DRAFT.firstTeamPicks) expect(pro.level).toBe("first_team");
      expect(pro.highSchool?.draft).toEqual(pick);
    }
  });

  it("고3 시즌부터 시작한 커리어도 시드와 선택 기록으로 똑같이 다시 계산하고, 은퇴까지 간다", () => {
    const log: Action[] = [];
    const start = createCareer("school-replay", STARTER);
    const firstPro = playUntil(start, (state) => state.seasonNo === 2, log);
    expect(replay("school-replay", STARTER, log, true)).toEqual(firstPro);
    const retired = playCareer(firstPro, 36);
    expect(retired.careerStatus).toBe("retired");
    expect(retired.history[0].seasonNo).toBe(1);
  });
});
