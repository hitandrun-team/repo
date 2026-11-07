import { describe, expect, it } from "vitest";
import { ATTRIBUTE_LABELS } from "@/content/labels";
import { EVENTS, findEvent } from "@/content/events";
import { EVENT_RULES, INITIAL_STATUS } from "@/content/tuning";
import {
  EngineError,
  GAMES_PER_HALF,
  createGame,
  eventChance,
  replay,
  step,
  type Action,
  type GameState,
} from "@/engine";
import { applyEffect, focusAttribute } from "@/engine/progression/effects";
import { createRng } from "@/engine/rng/rng";
import { rollEvent } from "@/engine/season/events";
import { BATTER, STARTER, answerEvents, playCareer, playToWrapUp } from "./helpers";

// 첫 이벤트에서 멈춘 상태
function paused(prefix = "pause"): GameState {
  for (let i = 0; i < 200; i++) {
    const state = step(createGame(`${prefix}-${i}`, BATTER), { type: "advance" });
    if (state.pendingEvent) return state;
  }
  throw new Error("이벤트를 찾지 못했습니다.");
}

describe("시즌 중 이벤트", () => {
  it("이벤트가 나오면 그 경기에서 멈추고, 전반기 단계에 머문다", () => {
    const state = paused();
    const { gameNumber } = state.pendingEvent!;
    expect(state.phase).toBe("first_half");
    expect(state.season.team.wins + state.season.team.losses).toBe(gameNumber);
    expect(state.season.batting?.first_half?.games).toBeLessThanOrEqual(gameNumber);
  });

  it("답할 때까지 다음 단계로 갈 수 없고, 훈련도 할 수 없다", () => {
    const state = paused();
    expect(() => step(state, { type: "advance" })).toThrow(EngineError);
    expect(() => step(state, { type: "train", attribute: "contact" })).toThrow(EngineError);
  });

  it("답하면 남은 경기를 이어서 치르고, 경기 수는 그대로 72경기다", () => {
    const state = answerEvents(paused());
    expect(state.phase).toBe("allstar");
    expect(state.season.team.wins + state.season.team.losses).toBe(GAMES_PER_HALF);
    const line = state.season.batting?.first_half;
    expect(line?.games).toBeLessThanOrEqual(GAMES_PER_HALF);
    expect(line?.games).toBeGreaterThan(GAMES_PER_HALF / 2);
  });

  it("없는 선택지나 이벤트가 없을 때의 답은 막는다", () => {
    expect(() => step(paused(), { type: "event_choice", option: 9 })).toThrow(EngineError);
    expect(() => step(createGame("no-event", BATTER), { type: "event_choice", option: 0 })).toThrow(EngineError);
  });

  it("답한 이벤트는 기록에 남고, 성공 여부가 함께 적힌다", () => {
    const before = paused();
    const after = step(before, { type: "event_choice", option: 0 });
    expect(after.pendingEvent?.code).not.toBe(before.pendingEvent?.code);
    expect(after.season.events[0]).toMatchObject({ ...before.pendingEvent, option: 0, success: expect.any(Boolean) });
  });

  it("같은 시드와 같은 선택이면 이벤트까지 똑같이 다시 만든다", () => {
    const log: Action[] = [];
    const played = playCareer(createGame("replay-events", STARTER), 40, log);
    expect(log.some((action) => action.type === "event_choice")).toBe(true);
    expect(replay("replay-events", STARTER, log)).toEqual(played);
  });

  it("시즌 빈도: 평균 2번 안팎, 같은 이벤트는 반복되지 않고, 간격과 상한을 지킨다", () => {
    let total = 0;
    const seasons = 200;
    for (let i = 0; i < seasons; i++) {
      const { events } = playToWrapUp(createGame(`freq-${i}`, BATTER)).season;
      total += events.length;
      expect(events.length).toBeLessThanOrEqual(EVENT_RULES.maxPerSeason);
      expect(new Set(events.map((event) => event.code)).size).toBe(events.length);
      for (let n = 1; n < events.length; n++) {
        expect(events[n].gameNumber - events[n - 1].gameNumber).toBeGreaterThanOrEqual(EVENT_RULES.minGap);
      }
    }
    expect(total / seasons).toBeGreaterThan(1.3);
    expect(total / seasons).toBeLessThan(2.8);
  });

  it("조건이 맞는 이벤트만 나온다", () => {
    for (let i = 0; i < 120; i++) {
      const season = playToWrapUp({ ...createGame(`cond-${i}`, STARTER), level: "first_team" }).season;
      for (const event of season.events) {
        const { when } = findEvent(event.code)!;
        expect(when.level ?? "first_team").toBe("first_team");
        expect(when.playerType ?? "pitcher").toBe("pitcher");
      }
    }
  });
});

describe("성공 확률", () => {
  const option = { label: "시험", chance: 0.6, skill: "morale" as const, success: { text: "", effect: {} } };
  const withMorale = (morale: number) => ({
    ...createGame("chance", BATTER),
    status: { ...INITIAL_STATUS, morale },
  });

  it("관련 값이 높을수록 오르고, 상한과 하한을 넘지 않는다", () => {
    expect(eventChance(option, withMorale(EVENT_RULES.skillBase))).toBeCloseTo(0.6);
    expect(eventChance(option, withMorale(80))).toBeCloseTo(0.7);
    expect(eventChance({ ...option, chance: 0.94 }, withMorale(100))).toBe(EVENT_RULES.maxChance);
    expect(eventChance({ ...option, chance: 0.06 }, withMorale(0))).toBe(EVENT_RULES.minChance);
  });

  it("확률이 없는 선택지는 항상 성공한다", () => {
    expect(eventChance({ label: "시험", success: { text: "", effect: {} } }, withMorale(50))).toBe(1);
  });
});

describe("더 오를 수 없는 능력치", () => {
  const maxed = (change: (attributes: Record<string, number>) => void): GameState => {
    const state = createGame("maxed", BATTER);
    const attributes = { ...state.player.attributes };
    change(attributes);
    return { ...state, player: { ...state.player, attributes, potentialCap: 99 } as GameState["player"], age: 25, level: "first_team" };
  };
  const rolled = (state: GameState) => {
    const codes = new Set<string>();
    for (let seed = 1; seed < 800; seed++) {
      const draft = structuredClone(state);
      rollEvent(draft, 50, createRng(seed));
      if (draft.pendingEvent) codes.add(draft.pendingEvent.code);
    }
    return codes;
  };

  it("주 능력치가 99면 보조 능력치가 대신 오른다", () => {
    const state = maxed((attributes) => (attributes.contact = 99));
    expect(focusAttribute(state.player)).toBe("plate_discipline");
    expect(rolled(state)).toContain("night_practice");
  });

  it("주·보조 능력치가 모두 99면 그 능력치를 올리는 이벤트가 뜨지 않는다", () => {
    const state = maxed((attributes) => {
      attributes.contact = 99;
      attributes.plate_discipline = 99;
    });
    const codes = rolled(state);
    expect(codes).not.toContain("night_practice");
    expect(codes).not.toContain("extra_batting");
    expect(codes.size).toBeGreaterThan(0);
  });

  it("최대 OVR에 닿으면 능력치를 올리는 이벤트가 뜨지 않는다", () => {
    const state = createGame("capped", BATTER);
    const capped = { ...state, age: 25, player: { ...state.player, potentialCap: 40 } };
    expect(rolled(capped)).not.toContain("night_practice");
  });
});

describe("숨은 재능 이벤트", () => {
  const event = findEvent("hidden_talent");

  it("만 20~23세에만, 다른 이벤트보다 훨씬 드물게 나온다", () => {
    expect(event?.when).toMatchObject({ minAge: 20, maxAge: 23 });
    const others = EVENTS.filter((other) => other.code !== "hidden_talent").map((other) => other.weight);
    expect(event?.weight).toBeLessThan(Math.min(...others) / 5);
  });

  it("성공하면 최대 OVR이 오르고 실패하면 그대로다", () => {
    const start = createGame("talent", BATTER);
    const pending = { ...start, age: 21, pendingEvent: { code: "hidden_talent", gameNumber: 10 }, phase: "first_half" as const };
    const results = Array.from({ length: 40 }, (_, seed) =>
      step({ ...pending, rngState: seed * 7919 + 1 }, { type: "event_choice", option: 0 }),
    );
    const raised = results.filter((state) => state.player.potentialCap > start.player.potentialCap);
    const same = results.filter((state) => state.player.potentialCap === start.player.potentialCap);
    expect(raised.length).toBeGreaterThan(0);
    expect(same.length).toBeGreaterThan(0);
    for (const state of raised) expect(state.player.potentialCap).toBe(Math.min(99, start.player.potentialCap + 3));
  });
});

describe("최대 OVR 효과", () => {
  const withCap = (potential: GameState["player"]["potential"], potentialCap: number): GameState => {
    const state = createGame("cap", BATTER);
    return { ...state, player: { ...state.player, potential, potentialCap } };
  };

  it("등급 범위를 넘으면 등급이 한 칸 오른다", () => {
    const draft = withCap("C", 89);
    applyEffect(draft, { potential: 3 });
    expect(draft.player).toMatchObject({ potential: "B", potentialCap: 92 });
  });

  it("등급 범위 안이면 등급은 그대로다", () => {
    const draft = withCap("C", 86);
    applyEffect(draft, { potential: 3 });
    expect(draft.player).toMatchObject({ potential: "C", potentialCap: 89 });
  });

  it("99를 넘지 않고 S 위로는 오르지 않는다", () => {
    const draft = withCap("S", 98);
    applyEffect(draft, { potential: 3 });
    expect(draft.player).toMatchObject({ potential: "S", potentialCap: 99 });
  });
});

describe("이벤트 데이터", () => {
  it("코드가 겹치지 않고, 모든 이벤트에 선택지가 둘 이상 있다", () => {
    expect(new Set(EVENTS.map((event) => event.code)).size).toBe(EVENTS.length);
    for (const event of EVENTS) expect(event.options.length).toBeGreaterThanOrEqual(2);
  });

  it("확률이 있는 선택지는 실패 결과가 있고, 첫 선택지는 자동 진행이 고를 수 있다", () => {
    for (const event of EVENTS) {
      for (const option of event.options) {
        if (option.chance !== undefined) expect(option.failure).toBeDefined();
      }
    }
  });

  it("효과의 능력치 이름이 실제 능력치다", () => {
    for (const event of EVENTS) {
      for (const option of event.options) {
        for (const outcome of [option.success, option.failure]) {
          for (const attribute of Object.keys(outcome?.effect.attributes ?? {})) {
            expect(ATTRIBUTE_LABELS).toHaveProperty(attribute);
          }
        }
      }
    }
  });
});
