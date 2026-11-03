import { describe, expect, it } from "vitest";
import { createRng, intBetween, nextFloat, seedToState, weightedPick } from "@/engine/rng/rng";

function draw(seed: string, count: number): number[] {
  const rng = createRng(seedToState(seed));
  return Array.from({ length: count }, () => nextFloat(rng));
}

describe("시드 고정 난수", () => {
  it("같은 시드는 같은 수열을 만든다", () => {
    expect(draw("hit-and-run", 20)).toEqual(draw("hit-and-run", 20));
  });

  it("다른 시드는 다른 수열을 만든다", () => {
    expect(draw("seed-a", 5)).not.toEqual(draw("seed-b", 5));
  });

  it("저장해 둔 상태에서 이어 뽑으면 끊김 없이 같은 수열이 나온다", () => {
    const rng = createRng(seedToState("resume"));
    const before = Array.from({ length: 10 }, () => nextFloat(rng));
    const saved = rng.state;
    const continued = Array.from({ length: 10 }, () => nextFloat(rng));

    const resumed = createRng(saved);
    expect(before).toHaveLength(10);
    expect(Array.from({ length: 10 }, () => nextFloat(resumed))).toEqual(continued);
  });

  it("0 이상 1 미만, 정수 범위는 양 끝을 포함한다", () => {
    const rng = createRng(seedToState("range"));
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const value = nextFloat(rng);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      seen.add(intBetween(rng, 1, 3));
    }
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });

  it("가중치에 비례해서 고른다", () => {
    const rng = createRng(seedToState("weights"));
    const counts = { a: 0, b: 0 };
    for (let i = 0; i < 10000; i++) counts[weightedPick(rng, { a: 1, b: 3 })]++;
    expect(counts.b / 10000).toBeCloseTo(0.75, 1);
  });
});
