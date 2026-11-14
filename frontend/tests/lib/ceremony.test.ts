import { describe, expect, it } from "vitest";
import { CEREMONY_DURATION_MS, drawCeremonyFlash } from "@/lib/character/ceremony";

describe("입단식 촬영", () => {
  it("입장·악수 중과 촬영 종료 뒤에는 플래시가 없다", () => {
    for (const time of [0, .55, 1, 1.8, 2.1, 2.24, 2.6, 2.87, 37 / 12, CEREMONY_DURATION_MS / 1000]) {
      expect(drawCeremonyFlash(time)).toBeNull();
    }
  });

  it("실제 12fps 재생에서 세 번의 플래시를 볼 수 있고 각각 빠르게 사라진다", () => {
    for (const [start, fade] of [[23 / 12, 24 / 12], [29 / 12, 30 / 12], [35 / 12, 36 / 12]]) {
      const first = drawCeremonyFlash(start)!, last = drawCeremonyFlash(fade)!;
      expect(first.width).toBe(160);
      expect(first.height).toBe(96);
      expect(first.data[0] >>> 24).toBeGreaterThan(last.data[0] >>> 24);
      expect(first.data.filter((pixel) => (pixel >>> 24) === 255).length).toBeGreaterThan(80);
      expect(first.data[0] >>> 24).toBeGreaterThanOrEqual(60);
      // 밝은 중심광과 주변 빛이 함께 보이되 인물은 알아볼 수 있게 남긴다.
      expect(first.data[0] >>> 24).toBeLessThanOrEqual(64);
    }
    expect(CEREMONY_DURATION_MS / 1000).toBeGreaterThan(3.06);
  });
});
