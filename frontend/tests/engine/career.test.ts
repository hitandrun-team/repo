import { describe, expect, it } from "vitest";
import { FORCED_RETIREMENT_AGE, RETIREMENT_RECOMMEND_AGE, START_AGE, createGame, step } from "@/engine";
import { BATTER, RELIEVER, nextAction, playCareer } from "./helpers";

describe("커리어 전체와 은퇴 (GAME_RULES 2.4)", () => {
  it("은퇴 권고를 계속 거절하면 만 45세가 되기 전 시즌 결산에서 강제 은퇴한다", () => {
    const retired = playCareer(createGame("forced", BATTER));
    expect(retired.careerStatus).toBe("retired");
    expect(retired.retireReason).toBe("forced_age");
    expect(retired.age).toBe(FORCED_RETIREMENT_AGE - 1);
    // 시작 나이부터 44세까지 뛰고 45세가 되기 전에 은퇴한다
    expect(retired.history).toHaveLength(FORCED_RETIREMENT_AGE - START_AGE);
    expect(retired.history.map((season) => season.seasonNo)).toEqual(
      Array.from({ length: retired.history.length }, (_, i) => i + 1),
    );
  });

  it("은퇴 권고는 만 40세부터 결산 때마다 나온다", () => {
    let state = createGame("recommend", RELIEVER);
    const recommendedAges = new Set<number>();
    while (state.careerStatus === "active") {
      if (state.pendingDecision === "retirement") recommendedAges.add(state.age);
      state = step(state, nextAction(state));
    }
    expect([...recommendedAges].sort()).toEqual([40, 41, 42, 43]);
    expect(Math.min(...recommendedAges)).toBe(RETIREMENT_RECOMMEND_AGE);
  });

  it("은퇴 권고를 받아들이면 자진 은퇴로 끝난다", () => {
    const retired = playCareer(createGame("voluntary", BATTER), 40);
    expect(retired.retireReason).toBe("voluntary");
    expect(retired.age).toBe(40);
  });

  it("OVR은 커리어 내내 잠재력이 정한 최대 OVR을 넘지 않는다 (GAME_RULES 3.3)", () => {
    for (let i = 0; i < 10; i++) {
      let state = createGame(`cap-${i}`, BATTER);
      while (state.careerStatus === "active") {
        expect(state.ovr).toBeLessThanOrEqual(state.player.potentialCap);
        state = step(state, nextAction(state));
      }
    }
  });

  it("훈련하면 성장해서 1군에 올라가고, 나이가 들면 노쇠한다", () => {
    const retired = playCareer(createGame("arc", BATTER));
    const peak = Math.max(...retired.history.map((season) => season.ovrEnd));
    expect(retired.history[0].level).toBe("futures");
    expect(retired.history.some((season) => season.level === "first_team")).toBe(true);
    expect(retired.history[retired.history.length - 1].ovrEnd).toBeLessThan(peak);
  });
});
