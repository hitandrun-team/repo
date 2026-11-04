import { describe, expect, it } from "vitest";
import { GAMES_PER_HALF, createGame, step, stepWithLog, sumBattingLines, sumPitchingLines } from "@/engine";
import type { GameState } from "@/engine";
import { BATTER, STARTER } from "./helpers";

// 다음 허브까지 진행하고 그동안 치른 경기를 모두 모은다. 이벤트에는 첫 번째 선택지로 답한다
function playHalf(start: GameState) {
  let { state, log } = stepWithLog(start, { type: "advance" });
  while (state.pendingEvent) {
    const next = stepWithLog(state, { type: "event_choice", option: 0 });
    state = next.state;
    log = [...log, ...next.log];
  }
  return { state, log };
}

describe("경기별 기록 (진행 화면용)", () => {
  it("step과 결과가 같다", () => {
    const state = createGame("log-same", BATTER);
    const action = { type: "advance" } as const;
    expect(stepWithLog(state, action).state).toEqual(step(state, action));
  });

  it("훈련처럼 경기가 없는 행동은 기록이 비어 있다", () => {
    expect(stepWithLog(createGame("log-empty", BATTER), { type: "train", attribute: "contact" }).log).toEqual([]);
  });

  it("경기마다 한 줄씩 있고, 더하면 구간 기록과 같다", () => {
    const { state, log } = playHalf(createGame("log-sum", BATTER));
    expect(log).toHaveLength(GAMES_PER_HALF);
    expect(log.map((game) => game.gameNumber)).toEqual(Array.from({ length: GAMES_PER_HALF }, (_, i) => i + 1));
    expect(sumBattingLines(log.map((game) => game.batting))).toEqual(state.season.batting?.first_half);
    expect(log.filter((game) => game.teamWon)).toHaveLength(state.season.team.wins);
  });

  it("투수는 나온 경기에만 기록이 있고, 더하면 구간 기록과 같다", () => {
    const { state, log } = playHalf(createGame("log-pitcher", STARTER));
    expect(log.filter((game) => game.pitching).length).toBeLessThan(GAMES_PER_HALF / 2);
    expect(sumPitchingLines(log.map((game) => game.pitching))).toEqual(state.season.pitching?.first_half);
  });

  it("결장한 경기는 기록이 없다", () => {
    for (let i = 0; i < 100; i++) {
      const { log } = playHalf(createGame(`log-injury-${i}`, BATTER));
      for (const game of log.filter((entry) => entry.missed)) expect(game.batting).toBeUndefined();
    }
  });

  it("경기별 기록은 게임 상태에 들어가지 않는다", () => {
    const { state } = stepWithLog(createGame("log-state", BATTER), { type: "advance" });
    expect(JSON.stringify(state)).not.toContain("teamWon");
  });
});
