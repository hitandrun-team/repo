import { describe, expect, it } from "vitest";
import { POTENTIAL_SHOP } from "@/content/tuning";
import { EngineError, canRaisePotential, createGame, potentialPrice, step, type GameState } from "@/engine";
import { BATTER } from "./helpers";

const rich = (change: Partial<GameState> = {}): GameState => ({ ...createGame("potential", BATTER), money: 1_000_000, ...change });

describe("잠재력 올리기", () => {
  it("자금으로는 시즌마다 한 번 올리고, 올릴수록 비싸진다", () => {
    const before = rich();
    const price = potentialPrice(before);
    const after = step(before, { type: "raise_potential", method: "money" });
    expect(after.player.potentialCap).toBe(Math.min(99, before.player.potentialCap + POTENTIAL_SHOP.moneyAmount));
    expect(after.money).toBe(before.money - price);
    expect(potentialPrice(after)).toBeGreaterThan(price);
    expect(canRaisePotential(after, "money")).toContain("이번 시즌");
    expect(() => step(after, { type: "raise_potential", method: "money" })).toThrow(EngineError);
  });

  it("쿠폰은 가진 만큼 쓰고, 없으면 쓸 수 없다", () => {
    expect(canRaisePotential(rich(), "coupon")).toContain("쿠폰이 없습니다");
    const before = rich({ coupons: 2 });
    const after = step(step(before, { type: "raise_potential", method: "coupon" }), { type: "raise_potential", method: "coupon" });
    expect(after.coupons).toBe(0);
    expect(after.player.potentialCap).toBe(Math.min(99, before.player.potentialCap + POTENTIAL_SHOP.couponAmount * 2));
  });

  it("스프링캠프와 올스타 브레이크에서만 올린다", () => {
    expect(canRaisePotential(rich({ phase: "first_half" }), "money")).toContain("스프링캠프");
  });
});
