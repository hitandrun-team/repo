import { describe, expect, it } from "vitest";
import { LEAGUE_OVR } from "@/content/tuning";
import { FATIGUE_PENALTY_FROM, createGame, type CreationInput, type GameState } from "@/engine";
import { BATTER, RELIEVER, STARTER, advance, fixedFirstTeamPlayer, healthySeason } from "./helpers";

const LEAGUE = LEAGUE_OVR.first_team;

// 훈련 없이 한 시즌을 치른다
function playSeason(state: GameState): GameState {
  return advance(advance(state));
}

function teamWinRate(input: CreationInput, value: number, seasons = 200): number {
  let wins = 0;
  let games = 0;
  for (let i = 0; i < seasons; i++) {
    const { team } = playSeason(fixedFirstTeamPlayer(input, `win-${value}-${i}`, value)).history[0];
    wins += team.wins;
    games += team.wins + team.losses;
  }
  return wins / games;
}

function averageFatigue(seasonEnd: (seed: string) => GameState, seasons = 100): number {
  let sum = 0;
  for (let i = 0; i < seasons; i++) sum += seasonEnd(`fatigue-${i}`).status.fatigue;
  return sum / seasons;
}

describe("팀 성적 균형", () => {
  it("리그 평균 선수의 팀은 승률 5할 안팎이다", () => {
    for (const input of [BATTER, STARTER, RELIEVER]) {
      const rate = teamWinRate(input, LEAGUE);
      expect(rate).toBeGreaterThan(0.485);
      expect(rate).toBeLessThan(0.525);
    }
  });

  it("잘하는 타자의 팀이 더 이기지만, 혼자 팀을 좌우하지는 않는다", () => {
    // 차이가 0.024 안팎으로 작아서 표본을 넉넉히 둔다
    const weak = teamWinRate(BATTER, LEAGUE - 10, 500);
    const star = teamWinRate(BATTER, LEAGUE + 30, 500);
    expect(star - weak).toBeGreaterThan(0.015);
    expect(star).toBeLessThan(0.56);
  });
});

describe("피로 균형 (GAME_RULES 3.6)", () => {
  it("다치지 않은 타자는 훈련을 다 쓰면 시즌 막판에 경기력 저하 기준을 넘는다", () => {
    const fatigue = averageFatigue((seed) => healthySeason(BATTER, seed));
    expect(fatigue).toBeGreaterThan(FATIGUE_PENALTY_FROM);
    expect(fatigue).toBeLessThan(60);
  });

  it("훈련을 쉬면 타자는 기준을 넘지 않는다", () => {
    const fatigue = averageFatigue((seed) => playSeason(createGame(seed, BATTER)));
    expect(fatigue).toBeGreaterThan(0);
    expect(fatigue).toBeLessThan(FATIGUE_PENALTY_FROM);
  });
});
