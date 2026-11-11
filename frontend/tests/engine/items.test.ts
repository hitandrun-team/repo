import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ITEMS, findItem } from "@/content/items";
import { ATTRIBUTE_LABELS } from "@/content/labels";
import { SHOP, TRAINING } from "@/content/tuning";
import {
  EngineError,
  canBuyItem,
  createGame,
  getAttribute,
  itemPrice,
  priceMultiplier,
  replay,
  shopStock,
  step,
  type Action,
  type Attribute,
  type CreationInput,
  type GameState,
} from "@/engine";
import { rawOvr } from "@/engine/player/attributes";
import { seasonBoost } from "@/engine/progression/shop";
import { BATTER, STARTER, advance, answerEvents, fixedFirstTeamPlayer, playToWrapUp } from "./helpers";

const MONEY = 1_000_000;

function buy(state: GameState, item: string): GameState {
  return step(state, { type: "buy_item", item });
}

function sells(state: GameState, code: string): boolean {
  return shopStock(state).some((item) => item.code === code);
}

// 이 아이템이 상점에 뜬 스프링캠프를 찾는다. 상점은 시드로 정해져서 시드를 바꿔 가며 찾는다
function springWith(code: string, input: CreationInput = BATTER, seed = "spring"): GameState {
  for (let i = 0; i < 5000; i++) {
    const state = { ...createGame(`${seed}-${code}-${i}`, input), money: MONEY };
    if (sells(state, code)) return state;
  }
  throw new Error(`${code}가 뜬 상점을 찾지 못했습니다.`);
}

// 이 아이템이 상점에 뜬 올스타 브레이크를 찾는다
function allstarWith(code: string): GameState {
  for (let i = 0; i < 5000; i++) {
    const state = { ...advance(createGame(`allstar-${code}-${i}`, BATTER)), money: MONEY };
    if (sells(state, code)) return state;
  }
  throw new Error(`${code}가 뜬 상점을 찾지 못했습니다.`);
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

// 전반기를 치른 뒤의 상태 값 평균. 피로는 올스타 브레이크에 25 풀려서 0이 되지 않게 높은 값에서 시작한다
function afterFirstHalf(item: string | null, key: "condition" | "morale" | "fatigue"): number {
  return average(
    Array.from({ length: 40 }, (_, i) => {
      const base = item ? springWith(item, BATTER, `boost-${i}`) : { ...createGame(`boost-${i}`, BATTER), money: MONEY };
      const start = { ...base, status: { ...base.status, fatigue: 60 } };
      return advance(item ? buy(start, item) : start).status[key];
    }),
  );
}

describe("상점에 뜨는 물건", () => {
  it("5~6개만 뜨고, 겹치지 않으며, 가격순이다", () => {
    for (let i = 0; i < 100; i++) {
      const stock = shopStock(createGame(`stock-${i}`, BATTER));
      expect(stock.length).toBeGreaterThanOrEqual(SHOP.minStock);
      expect(stock.length).toBeLessThanOrEqual(SHOP.maxStock);
      expect(new Set(stock.map((item) => item.code)).size).toBe(stock.length);
      expect(stock.map((item) => item.price)).toEqual(stock.map((item) => item.price).sort((a, b) => a - b));
    }
  });

  it("그 선수가 쓸 수 있는 물건만 뜬다", () => {
    for (let i = 0; i < 100; i++) {
      for (const item of shopStock(createGame(`stock-type-${i}`, STARTER))) {
        expect(item.playerType ?? "pitcher").toBe("pitcher");
      }
    }
  });

  it("같은 시즌, 같은 단계면 다시 열어도 그대로이고, 훈련이나 구매로 바뀌지 않는다", () => {
    const state = createGame("stock-same", BATTER);
    const codes = shopStock(state).map((item) => item.code);
    expect(shopStock(JSON.parse(JSON.stringify(state))).map((item) => item.code)).toEqual(codes);
    const trained = step(state, { type: "train", attribute: "contact" });
    expect(shopStock(trained).map((item) => item.code)).toEqual(codes);
  });

  it("올스타 브레이크와 다음 시즌에는 물건이 바뀐다", () => {
    let changed = 0;
    for (let i = 0; i < 20; i++) {
      const spring = createGame(`stock-next-${i}`, BATTER);
      const allstar = advance(spring);
      if (shopStock(spring).map((item) => item.code).join() !== shopStock(allstar).map((item) => item.code).join()) changed++;
    }
    expect(changed).toBeGreaterThan(15);
  });

  it("상점을 보기만 해서는 경기 결과가 바뀌지 않는다", () => {
    const state = createGame("stock-rng", BATTER);
    shopStock(state);
    expect(step(state, { type: "advance" })).toEqual(step(createGame("stock-rng", BATTER), { type: "advance" }));
  });

  it("여러 종류가 섞여서 뜬다", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) for (const item of shopStock(createGame(`stock-all-${i}`, BATTER))) seen.add(item.code);
    expect(seen.size).toBe(ITEMS.filter((item) => item.playerType !== "pitcher").length);
  });

  it("비싼 물건일수록 드물게 뜬다", () => {
    const count = (code: string) => {
      let found = 0;
      for (let i = 0; i < 800; i++) if (sells(createGame(`rare-${i}`, BATTER), code)) found++;
      return found;
    };
    expect(count("custom_bat_basic")).toBeGreaterThan(count("custom_bat_elite"));
  });
});

describe("아이템 구매", () => {
  it("사면 돈이 줄고 능력치가 오른다", () => {
    const state = springWith("custom_bat_advanced");
    const next = buy(state, "custom_bat_advanced");
    expect(next.money).toBe(MONEY - findItem("custom_bat_advanced")!.price);
    expect(getAttribute(next.player, "contact")).toBe(getAttribute(state.player, "contact") + 2);
    expect(next.season.items).toEqual(["custom_bat_advanced"]);
  });

  it("같은 능력치라도 비싼 등급일수록 많이 오른다", () => {
    const gain = (item: string) => {
      const state = springWith(item);
      return getAttribute(buy(state, item).player, "power") - getAttribute(state.player, "power");
    };
    expect(gain("barbell_basic")).toBeLessThan(gain("barbell_advanced"));
    expect(gain("barbell_advanced")).toBeLessThan(gain("barbell_elite"));
  });

  it("상점에 없는 물건은 살 수 없다", () => {
    const state = { ...createGame("not-stocked", BATTER), money: MONEY };
    const missing = ITEMS.find((item) => item.playerType !== "pitcher" && !sells(state, item.code))!;
    expect(canBuyItem(state, missing)).toBe("지금 상점에 없는 아이템입니다.");
    expect(() => buy(state, missing.code)).toThrow(EngineError);
  });

  it("개인 트레이너는 훈련을 한 번 더 할 수 있게 한다", () => {
    expect(buy(springWith("personal_trainer"), "personal_trainer").trainingsLeft).toBe(TRAINING.perHub + 1);
    expect(buy(allstarWith("personal_trainer"), "personal_trainer").trainingsLeft).toBe(TRAINING.perHub + 1);
  });

  it("시즌에 하나만 살 수 있고, 다음 시즌에는 다시 살 수 있다", () => {
    const state = springWith("custom_bat_basic");
    const other = shopStock(state).find((item) => item.code !== "custom_bat_basic")!;
    const bought = buy(state, "custom_bat_basic");
    expect(canBuyItem(bought, other)).toBe("이번 시즌에는 이미 아이템을 샀습니다.");
    expect(() => buy(bought, other.code)).toThrow(EngineError);

    const wrapUp = playToWrapUp(bought);
    expect(wrapUp.history[0].items).toEqual(["custom_bat_basic"]);
    const next = { ...advance(wrapUp), money: MONEY };
    expect(next.season.items).toEqual([]);
    expect(() => buy(next, shopStock(next)[0].code)).not.toThrow();
  });

  it("스프링캠프에서 안 샀으면 올스타 브레이크에서 살 수 있다", () => {
    expect(buy(allstarWith("custom_bat_basic"), "custom_bat_basic").season.items).toEqual(["custom_bat_basic"]);
  });

  it("스프링캠프에서 샀으면 올스타 브레이크에서는 살 수 없다", () => {
    const allstar = { ...answerEvents(advance(buy(springWith("custom_bat_basic"), "custom_bat_basic"))), money: MONEY };
    expect(() => buy(allstar, shopStock(allstar)[0].code)).toThrow(EngineError);
  });

  it("시즌 결산에서는 살 수 없다", () => {
    const wrapUp = { ...playToWrapUp(createGame("wrap-shop", BATTER)), money: MONEY };
    expect(canBuyItem(wrapUp, ITEMS[0])).toBe("아이템은 스프링캠프와 올스타 브레이크에서만 살 수 있습니다.");
  });

  it("자금이 모자라면 살 수 없다. 첫 시즌 자금은 0이다", () => {
    const state = { ...springWith("custom_bat_basic"), money: 0 };
    expect(canBuyItem(state, findItem("custom_bat_basic")!)).toBe("자금이 부족합니다.");
    expect(createGame("poor", BATTER).money).toBe(0);
  });

  it("다른 유형의 아이템이나 없는 아이템은 살 수 없다", () => {
    const state = springWith("custom_bat_basic");
    expect(canBuyItem(state, findItem("radar_gun_basic")!)).toBe("이 선수는 쓸 수 없는 아이템입니다.");
    expect(() => buy(state, "no_such_item")).toThrow(EngineError);
  });

  it("잠재력 한계에 닿으면 능력치 아이템은 살 수 없고, 다른 아이템은 살 수 있다", () => {
    const spring = springWith("custom_bat_elite");
    const base = fixedFirstTeamPlayer(BATTER, spring.seed, 80);
    const player = { ...base.player, potentialCap: rawOvr(base.player) };
    const state = { ...base, player, money: MONEY };
    expect(canBuyItem(state, findItem("custom_bat_elite")!)).toBe("잠재력 한계에 닿아서 더 오르지 않습니다.");
  });

  it("아이템을 사면서 진행한 커리어도 선택 기록으로 다시 만든다", () => {
    const log: Action[] = [];
    let state = playToWrapUp(createGame("replay-shop", BATTER), log);
    state = advance(state, log);
    const item = shopStock(state)[0];
    const action: Action = { type: "buy_item", item: item.code };
    log.push(action);
    if (canBuyItem(state, item) === null) state = step(state, action);
    else log.pop();
    expect(replay("replay-shop", BATTER, log)).toEqual(state);
  });
});

describe("연봉을 따라 오르는 가격 (💬G27)", () => {
  // 지금 계약의 연봉만 바꾼 상태
  function paid(state: GameState, salary: number): GameState {
    const contracts = state.contracts.map((contract, index) => (index === state.contracts.length - 1 ? { ...contract, salary } : contract));
    return { ...state, contracts };
  }
  const base = { ...createGame("price", BATTER), money: MONEY };
  const item = shopStock(base)[0];

  it("연봉이 기준 이하이면 정가이고, 넘으면 연봉보다 느리게 오른다", () => {
    expect(priceMultiplier(paid(base, SHOP.priceBaseSalary))).toBe(1);
    expect(priceMultiplier(paid(base, SHOP.priceBaseSalary / 2))).toBe(1);
    expect(itemPrice(paid(base, 3000), item)).toBe(item.price);
    // 기준의 4배면 2배이고, 아무리 많아도 정가의 3배까지만
    expect(priceMultiplier(paid(base, SHOP.priceBaseSalary * 4))).toBeCloseTo(2);
    expect(priceMultiplier(paid(base, SHOP.priceBaseSalary * 100))).toBe(SHOP.priceMaxMultiplier);
    // 100만 원 단위로 반올림한다
    expect(itemPrice(paid(base, SHOP.priceBaseSalary * 1.234), item) % 100).toBe(0);
  });

  it("연봉이 높을수록 아이템이 연봉에서 차지하는 몫이 줄어든다", () => {
    const elite = ITEMS.filter((item) => item.effect.attributes).sort((a, b) => b.price - a.price)[0];
    const share = (salary: number) => itemPrice(paid(base, salary), elite) / salary;
    // 한국 주전(2억 원) → 일본 스타(6억 7천만 원) → 미국 스타(18억 원)
    expect(share(67_500)).toBeLessThan(share(20_000));
    expect(share(180_000)).toBeLessThan(share(67_500));
    // 미국 스타면 최고급 능력치 아이템도 연봉의 4분의 1 언저리라 넉넉히 산다
    expect(share(180_000)).toBeLessThan(0.3);
  });

  it("살 때는 오른 가격만큼 빠지고, 오른 가격에 못 미치면 살 수 없다", () => {
    const rich = paid(base, SHOP.priceBaseSalary * 10);
    const price = itemPrice(rich, item);
    expect(buy(rich, item.code).money).toBe(MONEY - price);

    const short = { ...rich, money: price - 100 };
    expect(canBuyItem(short, item)).toBe("자금이 부족합니다.");
    // 같은 돈이라도 연봉이 낮으면 정가라서 살 수 있다
    expect(canBuyItem(paid(short, 3000), item)).toBeNull();
  });
});

describe("시즌 내내 가는 효과", () => {
  it("컨디션 아이템은 산 순간 오르고, 시즌 내내 높게 유지된다", () => {
    const state = springWith("meal_plan");
    expect(buy(state, "meal_plan").status.condition).toBe(state.status.condition + 10);
    expect(afterFirstHalf("personal_nutritionist", "condition") - afterFirstHalf(null, "condition")).toBeGreaterThan(5);
  });

  it("사치품은 사기를 높게 유지한다", () => {
    expect(afterFirstHalf("sports_car", "morale") - afterFirstHalf(null, "morale")).toBeGreaterThan(5);
  });

  it("회복 아이템은 피로를 줄인다", () => {
    expect(afterFirstHalf("personal_therapist", "fatigue")).toBeLessThan(afterFirstHalf(null, "fatigue"));
  });

  it("시즌이 끝나면 효과가 사라진다", () => {
    const next = advance(playToWrapUp(buy(springWith("meal_plan"), "meal_plan")));
    expect(seasonBoost(next.season.items)).toEqual({ condition: 0, morale: 0, recovery: 0 });
  });

  it("없어진 아이템 코드는 효과가 없다", () => {
    expect(seasonBoost(["fan_meeting"])).toEqual({ condition: 0, morale: 0, recovery: 0 });
  });
});

describe("아이템 데이터", () => {
  const attributeItems = ITEMS.filter((item) => item.effect.attributes);
  const amountOf = (code: string, key: "condition" | "morale" | "recovery") => findItem(code)!.effect.season![key]!;

  it("코드가 겹치지 않고, 가격과 상점 확률이 양수이며, 효과가 비어 있지 않다", () => {
    expect(new Set(ITEMS.map((item) => item.code)).size).toBe(ITEMS.length);
    for (const item of ITEMS) {
      expect(item.price).toBeGreaterThan(0);
      expect(item.weight).toBeGreaterThan(0);
      expect(Object.keys(item.effect).length).toBeGreaterThan(0);
      for (const attribute of Object.keys(item.effect.attributes ?? {})) {
        expect(ATTRIBUTE_LABELS).toHaveProperty(attribute);
      }
    }
  });

  it("능력치마다 등급별로 2개씩 있다", () => {
    for (const input of [BATTER, STARTER]) {
      const { player } = createGame("line-check", input);
      for (const attribute of Object.keys(player.attributes)) {
        const prices = attributeItems
          .filter((item) => !item.playerType || item.playerType === player.playerType)
          .filter((item) => item.effect.attributes?.[attribute as Attribute])
          .map((item) => item.price);
        expect(prices.sort((a, b) => a - b)).toEqual([1000, 1000, 4000, 4000, 15000, 15000]);
      }
    }
  });

  it("가격이 같은 능력치 아이템은 효과도 같고, 비쌀수록 1당 가격이 오른다", () => {
    const amountByPrice = new Map<number, number>();
    for (const item of attributeItems) {
      const amount = Object.values(item.effect.attributes ?? {})[0];
      expect(amountByPrice.get(item.price) ?? amount).toBe(amount);
      amountByPrice.set(item.price, amount);
    }
    expect(1000 / amountByPrice.get(1000)!).toBeLessThan(4000 / amountByPrice.get(4000)!);
    expect(4000 / amountByPrice.get(4000)!).toBeLessThan(15000 / amountByPrice.get(15000)!);
  });

  it("개인 트레이너는 중간 등급 가격이다", () => {
    expect(findItem("personal_trainer")!.price).toBe(4000);
  });

  it("사기 아이템은 비쌀수록 많이 오르고, 대부분 사치품이다", () => {
    const codes = ["mental_coaching", "designer_suit", "luxury_watch", "sports_car", "yacht", "private_villa"];
    const amounts = codes.map((code) => amountOf(code, "morale"));
    expect(amounts).toEqual([...amounts].sort((a, b) => a - b));
    expect(new Set(amounts).size).toBe(codes.length);
    expect(ITEMS.filter((item) => item.effect.season?.morale).map((item) => item.code)).toEqual(codes);
  });

  it("컨디션과 회복 아이템은 비쌀수록 많이 오른다", () => {
    expect(amountOf("vitamin_pack", "condition")).toBeLessThan(amountOf("meal_plan", "condition"));
    expect(amountOf("meal_plan", "condition")).toBeLessThan(amountOf("personal_nutritionist", "condition"));
    expect(amountOf("sports_massage", "recovery")).toBeLessThan(amountOf("ice_bath", "recovery"));
    expect(amountOf("ice_bath", "recovery")).toBeLessThan(amountOf("personal_therapist", "recovery"));
  });

  it("모든 아이템에 그림이 있다", () => {
    for (const item of ITEMS) expect(existsSync(join("public/items", `${item.code}.png`))).toBe(true);
  });

  it("설명에 효과 수치를 적지 않는다", () => {
    for (const item of ITEMS) expect(item.description).not.toMatch(/[0-9]/);
  });

  it("설명에 무엇이 좋아지는지 적는다", () => {
    for (const item of ITEMS) {
      for (const attribute of Object.keys(item.effect.attributes ?? {})) {
        expect(item.description).toContain(ATTRIBUTE_LABELS[attribute as Attribute]);
      }
      if (item.effect.season?.condition) expect(item.description).toContain("컨디션");
      if (item.effect.season?.morale) expect(item.description).toContain("사기");
      if (item.effect.season?.recovery) expect(item.description).toContain("피로");
      if (item.effect.trainings) expect(item.description).toContain("훈련");
    }
  });
});
