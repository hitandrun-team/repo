import { describe, expect, it } from "vitest";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import {
  avg,
  era,
  formatInnings,
  formatRate,
  formatSalary,
  formatTwoDecimals,
  obp,
  ops,
  slg,
  whip,
} from "@/lib/stats";

// 3할 타자 한 시즌: 500타수 150안타, 2루타 30, 3루타 2, 홈런 25, 볼넷 50
const hitter = { ...emptyBattingLine(), pa: 550, ab: 500, hits: 150, doubles: 30, triples: 2, hr: 25, bb: 50 };

// 180이닝(540아웃) 60자책, 피안타 160, 볼넷 50
const ace = { ...emptyPitchingLine(), outs: 540, er: 60, runsAllowed: 64, hitsAllowed: 160, bbAllowed: 50 };

describe("비율 지표 (FE.md 7.6)", () => {
  it("타율·출루율·장타율·OPS", () => {
    expect(formatRate(avg(hitter))).toBe(".300");
    expect(formatRate(obp(hitter))).toBe(".364");
    // 루타 = 150 + 30 + 2×2 + 25×3 = 259
    expect(formatRate(slg(hitter))).toBe(".518");
    expect(formatRate(ops(hitter))).toBe(".882");
  });

  it("평균자책점·WHIP", () => {
    expect(formatTwoDecimals(era(ace))).toBe("3.00");
    expect(formatTwoDecimals(whip(ace))).toBe("1.17");
  });

  it("1 이상이면 앞자리를 남긴다", () => {
    expect(formatRate(1.0243)).toBe("1.024");
  });

  it("분모가 0이면 -로 보인다", () => {
    expect(formatRate(avg(emptyBattingLine()))).toBe("-");
    expect(formatTwoDecimals(era(emptyPitchingLine()))).toBe("-");
  });
});

describe("표시 형식", () => {
  it("이닝은 아웃 수로 저장하고 ⅓ 단위로 보여 준다", () => {
    expect(formatInnings(0)).toBe("0");
    expect(formatInnings(19)).toBe("6⅓");
    expect(formatInnings(20)).toBe("6⅔");
    expect(formatInnings(27)).toBe("9");
  });

  it("연봉은 만원 단위", () => {
    expect(formatSalary(0)).toBe("0원");
    expect(formatSalary(3000)).toBe("3,000만 원");
    expect(formatSalary(10000)).toBe("1억 원");
    expect(formatSalary(15000)).toBe("1억 5,000만 원");
  });
});
