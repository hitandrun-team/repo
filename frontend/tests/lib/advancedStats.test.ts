import { describe, expect, it } from "vitest";
import { SIM } from "@/content/tuning";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import { simulateStart, simulateRelief } from "@/engine/match/pitching";
import { createRng } from "@/engine/rng/rng";
import { babip, batterStrikeoutRate, batterWalkRate, defenseWar, formatPercent, iso, modelWrcPlus, pitcherStrikeoutRate, pitcherWalkRate } from "@/lib/stats";

describe("개인 세부 지표", () => {
  it("BB%·K%·ISO·BABIP는 타석·타수에서 계산하고 분모가 없으면 -다", () => {
    const line = { ...emptyBattingLine(), pa: 550, ab: 500, hits: 150, doubles: 30, triples: 2, hr: 25, bb: 50, so: 100 };
    expect(formatPercent(batterWalkRate(line))).toBe("9.1%");
    expect(formatPercent(batterStrikeoutRate(line))).toBe("18.2%");
    expect(iso(line)).toBeCloseTo(.218);
    expect(babip(line)).toBeCloseTo(125 / 375);
    expect(babip({ ...emptyBattingLine(), pa: 1, ab: 1, hr: 1, hits: 1 })).toBeNull();
    expect(modelWrcPlus(emptyBattingLine())).toBeNull();
  });

  it("투수 비율의 분모는 이닝이 아닌 상대한 타자다", () => {
    const line = { ...emptyPitchingLine(), outs: 540, bf: 750, so: 200, bbAllowed: 60 };
    expect(formatPercent(pitcherStrikeoutRate(line))).toBe("26.7%");
    expect(formatPercent(pitcherWalkRate(line))).toBe("8.0%");
    expect(pitcherStrikeoutRate({ ...line, bf: null })).toBeNull();
  });

  it("중립 구장 모형의 평균 wRC+는 100이고 장타가 늘면 상승한다", () => {
    const pa = 100000, r = SIM.rates;
    const line = { ...emptyBattingLine(), pa, ab: pa * (1-r.bb), bb: pa*r.bb, hits: pa*(r.single+r.double+r.triple+r.hr), doubles:pa*r.double, triples:pa*r.triple, hr:pa*r.hr };
    expect(modelWrcPlus(line)).toBeCloseTo(100);
    expect(modelWrcPlus({ ...line, hr:line.hr+100 })).toBeGreaterThan(100);
  });

  it("dWAR는 타격과 분리되고 실책 감소·호수비 증가에 따라 상승한다", () => {
    const low = { ...emptyBattingLine(), games: 144, errors: 28, greatPlays: 12 };
    const high = { ...low, errors: 13, greatPlays: 28 };
    expect(defenseWar(high,"SS")).toBeGreaterThan(defenseWar(low,"SS"));
    expect(defenseWar({ ...high,hits:200,hr:40 },"SS")).toBe(defenseWar(high,"SS"));
  });

  it("QS·CG·BF를 경기마다 집계하고 불펜에는 QS·CG를 주지 않는다", () => {
    const attrs = { velocity:99,control:99,stuff:99,breaking_ball:99,game_management:99,durability:99 };
    let complete = 0;
    for(let seed=1;seed<=100;seed++) {
      const line=simulateStart(createRng(seed),attrs,50,100).line;
      expect(line.bf).toBe(line.outs+line.hitsAllowed+line.bbAllowed);
      expect(line.qs).toBe(line.outs>=18&&line.er<=3?1:0);
      expect(line.cg).toBe(line.outs===27?1:0);
      complete+=line.cg??0;
      const relief=simulateRelief(createRng(seed),attrs,50,true).line;
      expect(relief.qs).toBe(0);expect(relief.cg).toBe(0);
    }
    expect(complete).toBeGreaterThan(0);
  });


});
