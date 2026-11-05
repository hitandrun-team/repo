import { describe, expect, it } from "vitest";
import { ITEMS, ITEM_LINES, findItem, type ItemContent } from "@/content/items";
import { ATTRIBUTE_LABELS } from "@/content/labels";
import { ITEMS_PER_SEASON, TRAINING } from "@/content/tuning";
import { EngineError, canBuyItem, createGame, getAttribute, replay, step, type Action, type GameState } from "@/engine";
import { rawOvr } from "@/engine/player/attributes";
import { seasonBoost } from "@/engine/progression/shop";
import { BATTER, STARTER, advance, fixedFirstTeamPlayer, playToWrapUp } from "./helpers";

const MONEY = 100_000;

function rich(input = BATTER, seed = "rich"): GameState {
  return { ...createGame(seed, input), money: MONEY };
}

function buy(state: GameState, item: string): GameState {
  return step(state, { type: "buy_item", item });
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

// 전반기를 치른 뒤의 상태 값 평균. 피로는 올스타 브레이크에 25 풀려서 0이 되지 않게 높은 값에서 시작한다
function afterFirstHalf(item: string | null, key: "condition" | "morale" | "fatigue"): number {
  return average(
    Array.from({ length: 40 }, (_, i) => {
      const base = rich(BATTER, `boost-${i}`);
      const start = { ...base, status: { ...base.status, fatigue: 60 } };
      return advance(item ? buy(start, item) : start).status[key];
    }),
  );
}

describe("아이템 상점", () => {
  it("사면 돈이 줄고, 적힌 만큼 능력치가 오른다", () => {
    const state = rich();
    const next = buy(state, "custom_bat_advanced");
    expect(next.money).toBe(MONEY - findItem("custom_bat_advanced")!.price);
    expect(getAttribute(next.player, "contact")).toBe(getAttribute(state.player, "contact") + 2);
    expect(next.season.items).toEqual(["custom_bat_advanced"]);
  });

  it("비싼 등급일수록 많이 오른다", () => {
    const state = rich();
    const gain = (item: string) => getAttribute(buy(state, item).player, "power") - getAttribute(state.player, "power");
    expect(gain("weight_program_basic")).toBeLessThan(gain("weight_program_advanced"));
    expect(gain("weight_program_advanced")).toBeLessThan(gain("weight_program_elite"));
  });

  it("개인 트레이너는 훈련을 한 번 더 할 수 있게 한다", () => {
    expect(buy(rich(), "personal_trainer").trainingsLeft).toBe(TRAINING.perHub + 1);
    const allstar = { ...advance(rich()), money: MONEY };
    expect(buy(allstar, "personal_trainer").trainingsLeft).toBe(TRAINING.perHub + 1);
  });

  it("시즌에 하나만 살 수 있고, 다음 시즌에는 다시 살 수 있다", () => {
    const bought = buy(rich(), "custom_bat_basic");
    expect(ITEMS_PER_SEASON).toBe(1);
    expect(canBuyItem(bought, findItem("custom_glove_basic")!)).toBe("이번 시즌에는 이미 아이템을 샀습니다.");
    expect(() => buy(bought, "custom_glove_basic")).toThrow(EngineError);

    const wrapUp = playToWrapUp(bought);
    expect(wrapUp.history[0].items).toEqual(["custom_bat_basic"]);
    const next = advance(wrapUp);
    expect(next.season.items).toEqual([]);
    expect(() => buy({ ...next, money: MONEY }, "custom_glove_basic")).not.toThrow();
  });

  it("스프링캠프에서 안 샀으면 올스타 브레이크에서 살 수 있다", () => {
    const allstar = { ...advance(rich()), money: MONEY };
    expect(buy(allstar, "custom_bat_basic").season.items).toEqual(["custom_bat_basic"]);
  });

  it("스프링캠프에서 샀으면 올스타 브레이크에서는 다른 아이템도 살 수 없다", () => {
    const allstar = { ...advance(buy(rich(), "custom_bat_basic")), money: MONEY };
    expect(() => buy(allstar, "custom_glove_basic")).toThrow(EngineError);
  });

  it("시즌 결산에서는 살 수 없다", () => {
    expect(() => buy({ ...playToWrapUp(rich()), money: MONEY }, "custom_bat_basic")).toThrow(EngineError);
  });

  it("자금이 모자라면 살 수 없다. 첫 시즌 자금은 0이다", () => {
    const state = createGame("poor", BATTER);
    expect(state.money).toBe(0);
    expect(() => buy(state, "custom_bat_basic")).toThrow(EngineError);
    expect(canBuyItem(state, findItem("custom_bat_basic")!)).toBe("자금이 부족합니다.");
  });

  it("다른 유형의 아이템이나 없는 아이템은 살 수 없다", () => {
    expect(() => buy(rich(), "velocity_program_basic")).toThrow(EngineError);
    expect(() => buy(rich(STARTER), "custom_bat_basic")).toThrow(EngineError);
    expect(() => buy(rich(), "no_such_item")).toThrow(EngineError);
  });

  it("잠재력 한계에 닿으면 능력치 아이템은 살 수 없고, 다른 아이템은 살 수 있다", () => {
    const base = fixedFirstTeamPlayer(BATTER, "at-cap", 80);
    const player = { ...base.player, potentialCap: rawOvr(base.player) };
    const state = { ...base, player, money: MONEY };
    expect(canBuyItem(state, findItem("custom_bat_elite")!)).toBe("잠재력 한계에 닿아서 더 오르지 않습니다.");
    expect(canBuyItem(state, findItem("condition_care_elite")!)).toBeNull();
  });

  it("아이템을 사면서 진행한 커리어도 선택 기록으로 다시 만든다", () => {
    const log: Action[] = [];
    let state = playToWrapUp(createGame("replay-shop", BATTER), log);
    state = advance(state, log);
    const action: Action = { type: "buy_item", item: "custom_bat_basic" };
    log.push(action);
    state = step(state, action);
    expect(replay("replay-shop", BATTER, log)).toEqual(state);
  });
});

describe("시즌 내내 가는 효과", () => {
  it("전담 영양사는 산 순간 컨디션이 오르고, 시즌 내내 높게 유지된다", () => {
    const state = rich();
    expect(buy(state, "condition_care_advanced").status.condition).toBe(state.status.condition + 10);
    expect(afterFirstHalf("condition_care_elite", "condition") - afterFirstHalf(null, "condition")).toBeGreaterThan(5);
  });

  it("멘탈 코칭은 사기를 높게 유지한다", () => {
    expect(afterFirstHalf("mental_coaching_elite", "morale") - afterFirstHalf(null, "morale")).toBeGreaterThan(5);
  });

  it("회복 프로그램은 피로를 줄인다", () => {
    expect(afterFirstHalf("recovery_program_elite", "fatigue")).toBeLessThan(afterFirstHalf(null, "fatigue"));
  });

  it("시즌이 끝나면 효과가 사라진다", () => {
    const next = advance(playToWrapUp(buy(rich(), "condition_care_elite")));
    expect(seasonBoost(next.season.items)).toEqual({ condition: 0, morale: 0, recovery: 0 });
  });

  it("없어진 아이템 코드는 효과가 없다", () => {
    expect(seasonBoost(["vitamin_pack"])).toEqual({ condition: 0, morale: 0, recovery: 0 });
  });
});

describe("아이템 데이터", () => {
  // 등급을 비교할 효과 크기
  function size({ effect }: ItemContent): number {
    return Object.values({ ...effect.attributes, ...effect.season }).reduce((sum, value) => sum + value, 0);
  }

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

  it("같은 아이템은 비쌀수록 효과가 크고, 1당 가격도 오른다", () => {
    for (const line of ITEM_LINES) {
      for (let i = 1; i < line.items.length; i++) {
        const [cheap, expensive] = [line.items[i - 1], line.items[i]];
        expect(expensive.price).toBeGreaterThan(cheap.price);
        expect(size(expensive)).toBeGreaterThan(size(cheap));
        expect(expensive.price / size(expensive)).toBeGreaterThan(cheap.price / size(cheap));
      }
    }
  });

  it("타자와 투수 모두 능력치마다 살 수 있는 아이템이 있다", () => {
    for (const input of [BATTER, STARTER]) {
      const { player } = createGame("line-check", input);
      const covered = ITEM_LINES.filter((line) => !line.playerType || line.playerType === player.playerType).flatMap(
        (line) => Object.keys(line.items[0].effect.attributes ?? {}),
      );
      expect(new Set(covered)).toEqual(new Set(Object.keys(player.attributes)));
    }
  });
});
