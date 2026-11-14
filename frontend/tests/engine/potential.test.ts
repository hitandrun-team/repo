import { describe, expect, it } from "vitest";
import { POTENTIAL_SHOP } from "@/content/tuning";
import {
  EngineError,
  POTENTIAL_MAX_LEVEL,
  canRaisePotential,
  createGame,
  potentialChance,
  potentialGain,
  potentialPrice,
  step,
  type GameState,
} from "@/engine";
import { createRng, nextFloat } from "@/engine/rng/rng";
import { BATTER } from "./helpers";

const base = (change: Partial<GameState> = {}): GameState => ({ ...createGame("potential", BATTER), money: 1_000_000, ...change });

// 첫 난수가 성공 확률보다 작은(성공) 또는 큰(실패) RNG 상태를 찾는다
function withRoll(state: GameState, succeed: boolean): GameState {
  for (let rngState = 1; rngState < 10_000; rngState++) {
    const roll = nextFloat(createRng(rngState));
    if ((roll < potentialChance(state)) === succeed) return { ...state, rngState };
  }
  throw new Error("RNG 상태를 찾지 못했다");
}

const tryMoney = (state: GameState) => step(state, { type: "raise_potential", method: "money" });

describe("잠재력 자금 강화", () => {
  it("단계별 성공 확률은 70·50·40·25·10%이고 최대 5단계다", () => {
    expect(POTENTIAL_SHOP.successRates).toEqual([0.7, 0.5, 0.4, 0.25, 0.1]);
    expect(POTENTIAL_MAX_LEVEL).toBe(5);
    expect(potentialChance(base({ potentialLevel: 3 }))).toBe(0.25);
  });

  it("성공하면 단계 +1, 상한 +2, 비용을 내고 시즌 기회를 쓴다", () => {
    const before = withRoll(base({ player: { ...base().player, potentialCap: 80 } }), true);
    const after = tryMoney(before);
    expect(after.potentialLevel).toBe(1);
    expect(after.player.potentialCap).toBe(82);
    expect(after.money).toBe(before.money - potentialPrice(before));
    expect(after.potentialTries).toEqual([before.seasonNo]);
  });

  it("실패하면 단계와 상한은 그대로지만 비용과 시즌 기회는 쓰이고, 가격은 오르지 않는다", () => {
    const before = withRoll(base({ potentialLevel: 2 }), false);
    const after = tryMoney(before);
    expect(after.potentialLevel).toBe(2);
    expect(after.player.potentialCap).toBe(before.player.potentialCap);
    expect(after.money).toBe(before.money - potentialPrice(before));
    expect(potentialPrice(after)).toBe(potentialPrice(before));
    expect(canRaisePotential(after, "money")).toContain("이번 시즌");
    expect(() => tryMoney(after)).toThrow(EngineError);
  });

  it("가격은 max(3,000만 원, 연봉의 50%) × 1.5^성공 단계다", () => {
    const state = base({ potentialLevel: 2 });
    const salary = state.contracts[state.contracts.length - 1]?.salary ?? 0;
    expect(potentialPrice(state)).toBe(Math.round((Math.max(3000, salary * 0.5) * 1.5 ** 2) / 100) * 100);
  });

  it("5단계를 마쳤거나 상한이 99면 도전할 수 없고, 98에서는 +1만 오른다", () => {
    expect(canRaisePotential(base({ potentialLevel: 5 }), "money")).toContain("5단계");
    const at = (cap: number) => base({ player: { ...base().player, potentialCap: cap } });
    expect(canRaisePotential(at(99), "money")).toContain("99");
    expect(potentialGain(at(98), "money")).toBe(1);
    expect(tryMoney(withRoll(at(98), true)).player.potentialCap).toBe(99);
  });

  it("같은 상태와 행동이면 결과가 같다 (시드 재현)", () => {
    const state = base();
    expect(tryMoney(state)).toEqual(tryMoney(state));
  });

  it("스프링캠프와 올스타 브레이크에서만 도전한다", () => {
    expect(canRaisePotential(base({ phase: "first_half" }), "money")).toContain("스프링캠프");
  });
});

describe("잠재력 쿠폰", () => {
  it("쿠폰은 강화 단계와 따로 가진 만큼 쓰고, 없으면 쓸 수 없다", () => {
    expect(canRaisePotential(base(), "coupon")).toContain("쿠폰이 없습니다");
    const before = base({ coupons: 2, player: { ...base().player, potentialCap: 80 } });
    const after = step(step(before, { type: "raise_potential", method: "coupon" }), { type: "raise_potential", method: "coupon" });
    expect(after.coupons).toBe(0);
    expect(after.potentialLevel).toBe(0);
    expect(after.player.potentialCap).toBe(80 + POTENTIAL_SHOP.couponAmount * 2);
  });
});
