import { describe, expect, it } from "vitest";
import { EngineError, FORCED_RETIREMENT_AGE, RETIREMENT_RECOMMEND_AGE, START_AGE, canRetire, createCareer, createGame, replay, step, type Action } from "@/engine";
import { createSave, parseSave } from "@/storage/saveFile";
import { BATTER, RELIEVER, nextAction, playCareer, playToWrapUp } from "./helpers";

describe("커리어 전체와 은퇴 (GAME_RULES 2.4)", () => {
  it("만 40세 시즌 결산에서 선수 생활을 끝낸다", () => {
    const retired = playCareer(createGame("forced", BATTER));
    expect(retired.careerStatus).toBe("retired");
    expect(retired.retireReason).toBe("forced_age");
    expect(retired.age).toBe(FORCED_RETIREMENT_AGE);
    // 만 40세 시즌 기록까지 보존한다
    expect(retired.history).toHaveLength(FORCED_RETIREMENT_AGE - START_AGE + 1);
    expect(retired.history.map((season) => season.seasonNo)).toEqual(
      Array.from({ length: retired.history.length }, (_, i) => i + 1),
    );
  });

  it("만 40세 결산에서는 은퇴만 선택할 수 있다", () => {
    let state = createGame("recommend", RELIEVER);
    const recommendedAges = new Set<number>();
    while (state.careerStatus === "active") {
      if (state.pendingDecision === "retirement") recommendedAges.add(state.age);
      state = step(state, nextAction(state));
    }
    expect([...recommendedAges].sort()).toEqual([40]);
    expect(Math.min(...recommendedAges)).toBe(RETIREMENT_RECOMMEND_AGE);
  });

  it("만 40세에는 거절할 수 없고 의무 은퇴로 끝난다", () => {
    const retired = playCareer(createGame("voluntary", BATTER), 40);
    expect(retired.retireReason).toBe("forced_age");
    expect(retired.age).toBe(40);
  });

  it("프로 5시즌을 마친 결산부터 권고 없이 자진 은퇴할 수 있다", () => {
    const log: Action[] = [];
    let wrapUp = playToWrapUp(createGame("retire-now", BATTER), log);
    while (wrapUp.history.length < 5) {
      expect(canRetire(wrapUp)).toBe(false);
      expect(() => step(wrapUp, { type: "retire" })).toThrow(EngineError);
      const action = nextAction(wrapUp);
      log.push(action);
      wrapUp = playToWrapUp(step(wrapUp, action), log);
    }
    expect(wrapUp.pendingDecision).not.toBe("retirement");
    expect(canRetire(wrapUp)).toBe(true);

    const retired = step(wrapUp, { type: "retire" });
    expect(retired.careerStatus).toBe("retired");
    expect(retired.retireReason).toBe("voluntary");
    expect(retired.age).toBe(wrapUp.age);
    expect(retired.history).toHaveLength(5);
    // 이적 제안이 와 있었어도 답하지 않고 그만둘 수 있다
    expect(retired.pendingDecision).toBeNull();
    expect(retired.transferOffers).toEqual([]);

    // 선택 기록에 남아서 다시 계산해도 같고, 세이브 형식 검사도 통과한다
    const actions: Action[] = [...log, { type: "retire" }];
    expect(replay("retire-now", BATTER, actions)).toEqual(retired);
    expect(parseSave(JSON.stringify(createSave(BATTER, actions, retired))).ok).toBe(true);
  });

  it("시즌 도중이나 고3 때는 자진 은퇴할 수 없다", () => {
    const preseason = createGame("retire-early", BATTER);
    expect(canRetire(preseason)).toBe(false);
    expect(() => step(preseason, { type: "retire" })).toThrow(EngineError);

    // 프로 2시즌째 스프링캠프: 지난 시즌 기록은 있지만 결산이 아니다
    const wrapUp = playToWrapUp(preseason);
    const answered = wrapUp.pendingDecision === "transfer" ? step(wrapUp, { type: "transfer_decision", offer: null }) : wrapUp;
    const second = step(answered, { type: "advance" });
    expect(second.phase).toBe("preseason");
    expect(canRetire(second)).toBe(false);

    const school = playToWrapUp(createCareer("retire-school", BATTER));
    expect(canRetire(school)).toBe(false);
    expect(() => step(school, { type: "retire" })).toThrow(EngineError);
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
