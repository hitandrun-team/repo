import { describe, expect, it } from "vitest";
import { LEAGUE_OVR, REST } from "@/content/tuning";
import { GAMES_PER_HALF, createGame, step, stepWithLog, type CreationInput, type GameState } from "@/engine";
import { restChance } from "@/engine/season/rest";
import { BATTER, RELIEVER, STARTER, advance, fixedFirstTeamPlayer, healthySeason, playToWrapUp, postseasonGames } from "./helpers";

const CATCHER: CreationInput = { ...BATTER, position: "C" };
const regular = (input = BATTER) => fixedFirstTeamPlayer(input, "rest", 80);

function withDurability(state: GameState, durability: number): GameState {
  const attributes = { ...state.player.attributes, durability };
  return { ...state, player: { ...state.player, attributes } as GameState["player"] };
}

describe("타자의 휴식 확률", () => {
  it("투수는 로테이션과 등판 확률로 쉬어서 따로 쉬지 않는다", () => {
    expect(restChance(createGame("rest-sp", STARTER))).toBe(0);
    expect(restChance(createGame("rest-rp", RELIEVER))).toBe(0);
  });

  it("포수는 다른 포지션보다 자주 쉰다", () => {
    expect(restChance(regular(CATCHER))).toBeCloseTo(restChance(regular()) + REST.catcherChance);
  });

  it("내구성이 낮을수록 자주 쉰다", () => {
    expect(restChance(withDurability(regular(), 50))).toBeGreaterThan(restChance(withDurability(regular(), 80)));
  });

  it("피로가 쌓이면 쉬는 날이 는다", () => {
    const state = regular();
    const tired = { ...state, status: { ...state.status, fatigue: REST.fatigueFrom + 20 } };
    expect(restChance(tired)).toBeGreaterThan(restChance(state));
  });

  it("주전 실력에 못 미치면 벤치에서 시작하는 날이 는다", () => {
    const state = regular();
    const backup = { ...state, ovr: LEAGUE_OVR.first_team };
    expect(restChance(backup)).toBeCloseTo(restChance(state) + REST.regularMargin * REST.perOvrBelowRegular);
  });

  it("상한과 하한을 넘지 않는다", () => {
    const state = withDurability(regular(CATCHER), 20);
    const worst = { ...state, ovr: 30, status: { ...state.status, fatigue: 100 } };
    expect(restChance(worst)).toBe(REST.maxChance);
    expect(restChance(withDurability(regular(), 99))).toBe(REST.minChance);
  });
});

describe("쉬는 날", () => {
  it("쉰 경기는 기록이 없고 결장으로 세지 않으며, 팀 경기는 그대로다", () => {
    const { state, log } = stepWithLog(createGame("rest-log", BATTER), { type: "advance" });
    const rested = log.filter((game) => !game.batting && !game.missed);
    expect(rested.length).toBeGreaterThan(0);
    expect(state.season.gamesMissed).toBe(log.filter((game) => game.missed).length);
    expect(state.season.team.wins + state.season.team.losses).toBeGreaterThanOrEqual(log.length);
  });

  it("다치지 않은 주전은 시즌에 120~143경기쯤 뛴다", () => {
    const games: number[] = [];
    for (let i = 0; i < 40; i++) {
      const start = { ...regular(), seed: `regular-${i}`, rngState: i * 7919 };
      const { batting, gamesMissed } = playToWrapUp(start).history[0];
      if (gamesMissed > 0) continue;
      games.push((batting?.first_half?.games ?? 0) + (batting?.second_half?.games ?? 0));
    }
    const average = games.reduce((sum, value) => sum + value, 0) / games.length;
    expect(average).toBeGreaterThan(125);
    expect(average).toBeLessThan(143);
  });

  it("포스트시즌에는 쉬지 않는다", () => {
    const record = healthySeason(BATTER, "rest-post").history[0];
    if (record.postseason) expect(record.batting?.postseason?.games).toBe(postseasonGames(record));

    // 가을야구에 자주 나가는 강한 구단으로 찾는다
    for (let i = 0; i < 80; i++) {
      const start = { ...regular(), teamCode: "seoul_twins", rngState: i * 104729 };
      const season = advance(advance(start)).history[0];
      if (season.postseason && season.gamesMissed === 0) {
        expect(season.batting?.postseason?.games).toBe(postseasonGames(season));
        return;
      }
    }
    throw new Error("포스트시즌에 나간 시즌을 찾지 못했습니다.");
  });

  it("같은 시드와 선택이면 쉬는 날도 같다", () => {
    const first = step(createGame("rest-same", BATTER), { type: "advance" });
    const second = step(createGame("rest-same", BATTER), { type: "advance" });
    expect(first).toEqual(second);
    expect(first.season.batting?.first_half?.games).toBeLessThanOrEqual(GAMES_PER_HALF);
  });
});
