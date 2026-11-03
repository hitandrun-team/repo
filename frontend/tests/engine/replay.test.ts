import { describe, expect, it } from "vitest";
import { EngineError, createGame, replay, step, type Action } from "@/engine";
import { BATTER, STARTER, playCareer, playToWrapUp } from "./helpers";

describe("결정성: 시드 + 선택 기록 → 같은 결과", () => {
  it("선택 기록만으로 커리어 전체를 똑같이 다시 만든다", () => {
    const log: Action[] = [];
    const played = playCareer(createGame("replay-career", STARTER), 41, log);
    expect(replay("replay-career", STARTER, log)).toEqual(played);
  });

  it("세이브(JSON)로 저장했다가 이어 해도 끊김 없이 같은 결과가 나온다", () => {
    const actions: Action[] = [];
    const halfway = playToWrapUp(createGame("resume", BATTER), actions);
    const continued = playToWrapUp(step(halfway, { type: "advance" }));

    const loaded = JSON.parse(JSON.stringify(halfway));
    const resumed = playToWrapUp(step(loaded, { type: "advance" }));
    expect(resumed).toEqual(continued);
  });

  it("step은 받은 상태를 바꾸지 않는다", () => {
    const state = createGame("immutable", BATTER);
    const before = JSON.stringify(state);
    step(state, { type: "advance" });
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("할 수 없는 행동은 막는다", () => {
  it("훈련 횟수를 넘기거나 결산 중에 훈련할 수 없다", () => {
    let state = createGame("rules", BATTER);
    state = step(state, { type: "train", attribute: "contact" });
    state = step(state, { type: "train", attribute: "contact" });
    expect(() => step(state, { type: "train", attribute: "contact" })).toThrow(EngineError);

    const wrapUp = playToWrapUp(state);
    expect(() => step(wrapUp, { type: "train", attribute: "power" })).toThrow(EngineError);
  });

  it("특별 훈련은 올스타 브레이크에서만, 다른 유형의 능력치는 훈련할 수 없다", () => {
    const state = createGame("special", BATTER);
    expect(() => step(state, { type: "special_training", attribute: "contact" })).toThrow(EngineError);
    expect(() => step(state, { type: "train", attribute: "velocity" })).toThrow(EngineError);

    const allstar = step(state, { type: "advance" });
    expect(allstar.phase).toBe("allstar");
    expect(() => step(allstar, { type: "special_training", attribute: "contact" })).not.toThrow();
  });

  it("은퇴한 커리어는 더 진행할 수 없다", () => {
    const retired = playCareer(createGame("over", BATTER), 40);
    expect(() => step(retired, { type: "advance" })).toThrow(EngineError);
  });
});
