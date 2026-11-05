import { describe, expect, it } from "vitest";
import { ITEMS, findItem } from "@/content/items";
import { ATTRIBUTE_LABELS } from "@/content/labels";
import { TRAINING } from "@/content/tuning";
import { EngineError, canBuyItem, createGame, getAttribute, replay, step, type Action, type GameState } from "@/engine";
import { BATTER, STARTER, advance, playToWrapUp } from "./helpers";

function rich(input = BATTER, seed = "rich"): GameState {
  return { ...createGame(seed, input), money: 100_000 };
}

describe("아이템 상점", () => {
  it("사면 돈이 줄고, 상태 효과가 바로 적용된다", () => {
    const state = rich();
    const next = step(state, { type: "buy_item", item: "vitamin_pack" });
    expect(next.money).toBe(state.money - findItem("vitamin_pack")!.price);
    expect(next.status.condition).toBe(state.status.condition + 8);
    expect(next.season.items).toEqual(["vitamin_pack"]);
  });

  it("능력치 아이템은 성장에 쓰이고 OVR도 다시 계산한다", () => {
    let raised = 0;
    for (let i = 0; i < 30; i++) {
      const state = rich(BATTER, `gear-${i}`);
      const next = step(state, { type: "buy_item", item: "custom_bat" });
      raised += getAttribute(next.player, "contact") - getAttribute(state.player, "contact");
    }
    expect(raised).toBeGreaterThan(30);
  });

  it("개인 트레이너는 훈련을 한 번 더 할 수 있게 한다", () => {
    const next = step(rich(), { type: "buy_item", item: "personal_trainer" });
    expect(next.trainingsLeft).toBe(TRAINING.perHub + 1);
  });

  it("같은 아이템은 시즌에 한 번만 살 수 있고, 다음 시즌에는 다시 살 수 있다", () => {
    const bought = step(rich(), { type: "buy_item", item: "vitamin_pack" });
    expect(() => step(bought, { type: "buy_item", item: "vitamin_pack" })).toThrow(EngineError);

    const wrapUp = playToWrapUp(bought);
    expect(wrapUp.history[0].items).toEqual(["vitamin_pack"]);
    const next = advance(wrapUp);
    expect(next.season.items).toEqual([]);
    expect(() => step(next, { type: "buy_item", item: "vitamin_pack" })).not.toThrow();
  });

  it("자금이 모자라면 살 수 없다. 첫 시즌 자금은 0이다", () => {
    const state = createGame("poor", BATTER);
    expect(state.money).toBe(0);
    expect(() => step(state, { type: "buy_item", item: "vitamin_pack" })).toThrow(EngineError);
    expect(canBuyItem(state, findItem("vitamin_pack")!)).toBe("자금이 부족합니다.");
  });

  it("스프링캠프에서 못 샀으면 올스타 브레이크에서 살 수 있다", () => {
    const allstar = { ...advance(rich()), money: 100_000 };
    const next = step(allstar, { type: "buy_item", item: "vitamin_pack" });
    expect(next.season.items).toEqual(["vitamin_pack"]);
    expect(next.money).toBe(100_000 - findItem("vitamin_pack")!.price);
  });

  it("스프링캠프에서 산 아이템은 올스타 브레이크에서 또 살 수 없다", () => {
    const bought = step(rich(), { type: "buy_item", item: "vitamin_pack" });
    const allstar = { ...advance(bought), money: 100_000 };
    expect(canBuyItem(allstar, findItem("vitamin_pack")!)).toBe("이번 시즌에 이미 산 아이템입니다.");
    expect(() => step(allstar, { type: "buy_item", item: "vitamin_pack" })).toThrow(EngineError);
  });

  it("올스타 브레이크에서 산 개인 트레이너는 훈련을 한 번 더 할 수 있게 한다", () => {
    const allstar = { ...advance(rich()), money: 100_000 };
    expect(step(allstar, { type: "buy_item", item: "personal_trainer" }).trainingsLeft).toBe(TRAINING.perHub + 1);
  });

  it("시즌 결산에서는 살 수 없다", () => {
    const wrapUp = { ...playToWrapUp(rich()), money: 100_000 };
    expect(() => step(wrapUp, { type: "buy_item", item: "vitamin_pack" })).toThrow(EngineError);
  });

  it("다른 유형의 아이템이나 없는 아이템은 살 수 없다", () => {
    expect(() => step(rich(), { type: "buy_item", item: "velocity_program" })).toThrow(EngineError);
    expect(() => step(rich(STARTER), { type: "buy_item", item: "custom_bat" })).toThrow(EngineError);
    expect(() => step(rich(), { type: "buy_item", item: "no_such_item" })).toThrow(EngineError);
  });

  it("아이템을 사면서 진행한 커리어도 선택 기록으로 다시 만든다", () => {
    const log: Action[] = [];
    let state = playToWrapUp(createGame("replay-shop", BATTER), log);
    state = advance(state, log);
    const buy: Action = { type: "buy_item", item: "sports_massage" };
    log.push(buy);
    state = step(state, buy);
    expect(replay("replay-shop", BATTER, log)).toEqual(state);
  });
});

describe("아이템 데이터", () => {
  it("코드가 겹치지 않고, 가격이 양수이며, 효과가 비어 있지 않다", () => {
    expect(new Set(ITEMS.map((item) => item.code)).size).toBe(ITEMS.length);
    for (const item of ITEMS) {
      expect(item.price).toBeGreaterThan(0);
      expect(Object.keys(item.effect).length).toBeGreaterThan(0);
      for (const attribute of Object.keys(item.effect.attributes ?? {})) {
        expect(ATTRIBUTE_LABELS).toHaveProperty(attribute);
      }
    }
  });
});
