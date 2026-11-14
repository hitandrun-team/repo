import { describe, expect, it } from "vitest";
import { SIM, leagueOvr } from "@/content/tuning";
import { plateAppearanceRates } from "@/engine/match/batting";
import { battersFacedRates } from "@/engine/match/pitching";

const L = leagueOvr("KBO", "first_team");
const batter = (change: Record<string, number> = {}) => ({ contact: L, power: L, defense: L, speed: L, plate_discipline: L, durability: L, ...change }) as never;
const pitcher = (change: Record<string, number> = {}) => ({ velocity: L, control: L, stuff: L, breaking_ball: L, game_management: L, durability: L, ...change }) as never;

describe("리그를 압도하는 능력치 (💬G37)", () => {
  it("리그 평균 선수는 기본 확률 그대로다", () => {
    const b = plateAppearanceRates(batter(), L);
    expect(b.hr).toBeCloseTo(SIM.rates.hr);
    expect(b.single).toBeCloseTo(SIM.rates.single);
    expect(battersFacedRates(pitcher(), L).k).toBeCloseTo(SIM.rates.so);
  });

  it("타자는 강점 능력치가 그 기록에 가장 크게 드러난다", () => {
    const power = plateAppearanceRates(batter({ power: L + 35 }), L);
    const contact = plateAppearanceRates(batter({ contact: L + 35 }), L);
    const eye = plateAppearanceRates(batter({ plate_discipline: L + 35 }), L);
    expect(power.hr).toBeGreaterThan(Math.max(contact.hr, eye.hr) * 1.8);
    expect(contact.single).toBeGreaterThan(Math.max(power.single, eye.single));
    expect(contact.so).toBeLessThan(power.so);
    expect(eye.bb).toBeGreaterThan(SIM.rates.bb * 1.4);
  });

  it("투수도 강속구는 탈삼진, 제구는 볼넷, 변화구는 피안타에서 앞서고, 확률이 포화되지 않는다", () => {
    const fire = battersFacedRates(pitcher({ velocity: L + 35 }), L);
    const control = battersFacedRates(pitcher({ control: L + 35 }), L);
    const breaking = battersFacedRates(pitcher({ breaking_ball: L + 35 }), L);
    expect(fire.k).toBeGreaterThan(Math.max(control.k, breaking.k) * 1.15);
    expect(control.bb).toBeLessThan(Math.min(fire.bb, breaking.bb) * 0.8);
    expect(breaking.single).toBeLessThan(Math.min(fire.single, control.single));
    const best = battersFacedRates(pitcher({ velocity: 99, control: 99, stuff: 99, breaking_ball: 99, game_management: 99 }), L);
    expect(best.out + best.k).toBeLessThan(0.85);
  });
});
