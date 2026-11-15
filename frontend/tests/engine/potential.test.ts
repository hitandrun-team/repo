import { describe, expect, it } from "vitest";
import { POTENTIAL_SHOP } from "@/content/tuning";
import {
  EngineError,
  POTENTIAL_MAX_LEVEL,
  canRaisePotential,
  createGame,
  potentialChance,
  potentialGain,
  potentialOdds,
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
    expect(after.potentialFails).toBe(1);
    expect(() => tryMoney(after)).toThrow(EngineError);
  });

  it("가격은 max(3,000만 원, 연봉의 50%) × 1.5^성공 단계다", () => {
    const state = base({ potentialLevel: 2 });
    const salary = state.contracts[state.contracts.length - 1]?.salary ?? 0;
    expect(potentialPrice(state)).toBe(Math.round((Math.max(3000, salary * 0.5) * 1.5 ** 2) / 100) * 100);
  });

  it("5단계까지만 강화하며 상한 99에서도 남은 단계에 도전한다", () => {
    expect(canRaisePotential(base({ potentialLevel: 5 }), "money")).toContain("5단계");
    const at = (cap: number) => base({ player: { ...base().player, potentialCap: cap } });
    expect(canRaisePotential(at(99), "money")).toBeNull();
    expect(tryMoney(withRoll(at(99), true))).toMatchObject({ potentialLevel: 1, player: { potentialCap: 99 } });
    expect(potentialGain(at(98), "money")).toBe(1);
    expect(tryMoney(withRoll(at(98), true)).player.potentialCap).toBe(99);
  });

  it("99 상한에서도 5단계까지 성공할 수 있고 훈련 성장폭이 단계에 따라 증가한다", () => {
    let game = base({ player: { ...base().player, potentialCap: 99 } });
    for (let level = 0; level < 5; level++) {
      game.seasonNo = level + 1;
      game = tryMoney(withRoll(game, true));
      expect(game.potentialLevel).toBe(level + 1);
      expect(game.player.potentialCap).toBe(99);
    }
    const gains = [0, 1, 2, 3, 4, 5].map(potentialLevel => {
      let total = 0;
      for (let seed = 1; seed <= 512; seed++) {
        const before = base({ rngState: seed, potentialLevel });
        const after = step(before, { type: "train", attribute: "contact" });
        if (before.player.playerType === "batter" && after.player.playerType === "batter") total += after.player.attributes.contact - before.player.attributes.contact;
      }
      return total;
    });
    for (let level = 1; level < gains.length; level++) expect(gains[level]).toBeGreaterThan(gains[level - 1]);
  });
  it("같은 상태와 행동이면 결과가 같다 (시드 재현)", () => {
    const state = base();
    expect(tryMoney(state)).toEqual(tryMoney(state));
  });

  it("스프링캠프와 올스타 브레이크에서만 도전한다", () => {
    expect(canRaisePotential(base({ phase: "first_half" }), "money")).toContain("스프링캠프");
  });
});

describe("자금·쿠폰 공통 강화와 실패 보정", () => {
  const atLevel = (level: number, change: Partial<GameState> = {}) =>
    base({ potentialLevel: level, coupons: 5, player: { ...base().player, potentialCap: 80 }, ...change });
  const tryCoupon = (state: GameState) => step(state, { type: "raise_potential", method: "coupon" });

  it("실패할 때마다 같은 단계 확률이 5%p 오르고, 수단을 바꿔도 보정이 이어진다", () => {
    // 2→3단계: 자금 실패 40→45%, 쿠폰 실패 50%, 쿠폰 성공하면 3단계, 다음 기본 25%
    const s0 = atLevel(2);
    expect(potentialOdds(s0)).toEqual({ base: 0.4, bonus: 0, chance: 0.4 });
    const s1 = tryMoney(withRoll(s0, false));
    expect(potentialChance(s1)).toBe(0.45);
    expect(s1.coupons).toBe(5);
    const s2 = tryCoupon(withRoll(s1, false));
    expect(potentialChance(s2)).toBe(0.5);
    expect(s2.coupons).toBe(4);
    expect(s2.potentialTries).toEqual(s1.potentialTries); // 쿠폰은 자금 시즌 기회를 쓰지 않는다
    expect(canRaisePotential(s2, "money")).toContain("이번 시즌");
    expect(canRaisePotential(s2, "coupon")).toBeNull();
    const s3 = tryCoupon(withRoll(s2, true));
    expect(s3.potentialLevel).toBe(3);
    expect(s3.potentialFails).toBe(0);
    expect(s3.player.potentialCap).toBe(80 + POTENTIAL_SHOP.couponAmount);
    expect(potentialChance(s3)).toBe(0.25);
    expect(s3.potentialLog.map((entry) => [entry.method, entry.success, entry.chance])).toEqual([
      ["money", false, 0.4],
      ["coupon", false, 0.45],
      ["coupon", true, 0.5],
    ]);
  });

  it("최종 확률은 100%를 넘지 않는다", () => {
    expect(potentialChance(atLevel(4, { potentialFails: 17 }))).toBe(0.95);
    expect(potentialChance(atLevel(4, { potentialFails: 18 }))).toBe(1);
    expect(potentialChance(atLevel(0, { potentialFails: 30 }))).toBe(1);
  });

  it("단계와 실패 보정은 시즌이 바뀌어도 그대로다", () => {
    const failed = tryMoney(withRoll(atLevel(1), false));
    const nextSeason = { ...failed, seasonNo: failed.seasonNo + 1 };
    expect(potentialChance(nextSeason)).toBe(0.55);
    expect(canRaisePotential(nextSeason, "money")).toBeNull();
  });

  it("쿠폰이 없거나 5단계면 막히지만 상한 99에서는 강화할 수 있다", () => {
    expect(canRaisePotential(atLevel(0, { coupons: 0 }), "coupon")).toContain("쿠폰이 없습니다");
    expect(canRaisePotential(atLevel(5), "coupon")).toContain("5단계");
    expect(canRaisePotential(atLevel(5), "money")).toContain("5단계");
    const maxed = atLevel(0, { player: { ...base().player, potentialCap: 99 } });
    expect(canRaisePotential(maxed, "coupon")).toBeNull();
    expect(potentialGain(atLevel(0, { player: { ...base().player, potentialCap: 98 } }), "coupon")).toBe(1);
  });
});
