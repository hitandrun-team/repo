import { describe, expect, it } from "vitest";
import type { BracketSeries, SeasonRecord } from "@/engine";
import { postseasonLabel } from "@/lib/postseason";

const series = (stage: BracketSeries["stage"], high: string, low: string, highWins: number, lowWins: number): BracketSeries => ({
  stage,
  high,
  low,
  highWins,
  lowWins,
});

const season = (bracket: BracketSeries[], champion = false) => ({ teamCode: "mine", bracket, champion, postseason: true }) as SeasonRecord;

describe("포스트시즌 성적 문구", () => {
  it("이겼으면 우승이다", () => {
    expect(postseasonLabel(season([series("final", "mine", "other", 4, 1)], true))).toBe("우승");
  });

  it("마지막 시리즈에서 지면 준우승이다", () => {
    expect(postseasonLabel(season([series("final", "mine", "other", 2, 4)]))).toBe("준우승");
  });

  it("그 전에 지면 진 단계를 적는다", () => {
    const bracket = [series("wild_card", "mine", "a", 2, 1), series("semi_playoff", "b", "mine", 3, 0), series("playoff", "c", "b", 3, 1)];
    expect(postseasonLabel(season(bracket))).toBe("준플레이오프 탈락");
  });

  it("대진이 없는 옛 시즌은 진출만 적는다", () => {
    expect(postseasonLabel(season([]))).toBe("가을야구 진출");
  });
});
