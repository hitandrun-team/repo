import { describe, expect, it } from "vitest";
import { findAward } from "@/content/awards";
import { createCareer } from "@/engine";
import { careerJourney, yearsLabel } from "@/lib/careerJourney";
import { CAREER_VALUE, careerMoney } from "@/lib/careerMoney";
import { BATTER, STARTER, playCareer } from "../engine/helpers";

const retired = playCareer(createCareer("journey-test", BATTER), 37);
const pitcher = playCareer(createCareer("journey-pitcher", STARTER), 36);

describe("커리어 이정표", () => {
  it("고교 시절부터 시작해서 구단마다 한 칸씩, 해가 끊기지 않고 이어진다", () => {
    const stints = careerJourney(retired);
    expect(stints[0].school).toBe(true);
    expect(stints[0].teamCode).toBe(retired.player.school);
    const pro = stints.filter((stint) => !stint.school);
    expect(pro[0].firstYear).toBe(retired.history[0].year);
    expect(pro[pro.length - 1].lastYear).toBe(retired.history[retired.history.length - 1].year);
    for (let i = 1; i < pro.length; i++) expect(pro[i].firstYear).toBe(pro[i - 1].lastYear + 1);
    // 이웃한 두 칸은 다른 구단이다
    for (let i = 1; i < pro.length; i++) expect(pro[i].teamCode).not.toBe(pro[i - 1].teamCode);
  });

  it("고교 칸에 드래프트, 첫 프로 칸에 데뷔, 마지막 칸에 은퇴가 있다", () => {
    const stints = careerJourney(retired);
    expect(stints[0].milestones.some((milestone) => milestone.text.startsWith("신인 드래프트"))).toBe(true);
    expect(stints[1].milestones[0].text).toMatch(/^프로 데뷔/);
    const last = stints[stints.length - 1].milestones;
    expect(last[last.length - 1].text).toBe(`은퇴 (만 ${retired.age}세)`);
  });

  it("프로 시절의 상과 우승은 빠짐없이 들어가고, 같은 상은 한 줄로 묶어 해를 모은다", () => {
    const awards = careerJourney(retired)
      .filter((stint) => !stint.school)
      .flatMap((stint) => stint.milestones)
      .filter((milestone) => milestone.kind === "award");
    const counted = awards.reduce((sum, milestone) => sum + milestone.years.length, 0);
    const expected = retired.history.reduce((sum, season) => sum + season.awards.length + (season.champion ? 1 : 0), 0);
    expect(counted).toBe(expected);
    for (const milestone of awards) expect(new Set(milestone.years).size).toBe(milestone.years.length);
  });

  it("투수는 승·탈삼진·평균자책점을 보여 주고, 통산 기록 이정표는 넘은 해에 한 번만 나온다", () => {
    const stints = careerJourney(pitcher);
    expect(stints[1].stats.map(([label]) => label)).toEqual(["경기", "승", "탈삼진", "평균자책점"]);
    const marks = stints.flatMap((stint) => stint.milestones).filter((milestone) => milestone.text.startsWith("통산 "));
    expect(new Set(marks.map((milestone) => milestone.text)).size).toBe(marks.length);
    for (const milestone of marks) expect(milestone.years).toHaveLength(1);
  });

  it("해는 첫 해만 네 자리로 적는다", () => {
    expect(yearsLabel([2039, 2040, 2041])).toBe("2039 · 40 · 41");
    expect(yearsLabel([2026])).toBe("2026");
  });
});

describe("몸값과 은퇴 가치", () => {
  const money = careerMoney(retired);

  it("시즌마다 연봉이 있고, 최고 몸값은 그중 가장 큰 연봉이다", () => {
    expect(money.points).toHaveLength(retired.history.length);
    expect(money.peak?.salary).toBe(Math.max(...retired.history.map((season) => season.salary)));
  });

  it("통산 수입은 연봉, 상금, 계약금을 더한 값이다", () => {
    const salary = retired.history.reduce((sum, season) => sum + season.salary, 0);
    const prize = retired.history.flatMap((season) => season.awards).reduce((sum, code) => sum + (findAward(code)?.effect.money ?? 0), 0);
    expect(money.salaryTotal).toBe(salary);
    expect(money.prizeTotal).toBe(prize);
    expect(money.signingBonus).toBe(retired.highSchool?.draft?.bonus ?? 0);
    expect(money.income).toBe(salary + prize + money.signingBonus);
  });

  it("은퇴 가치는 최고 몸값 3배, 통산 수입 절반, 업적 값을 더한 것이다", () => {
    expect(money.parts[0].amount).toBe(Math.round((money.peak?.salary ?? 0) * CAREER_VALUE.peakSalary));
    expect(money.parts[1].amount).toBe(Math.round(money.income * CAREER_VALUE.income));
    expect(money.value).toBe(money.parts.reduce((sum, part) => sum + part.amount, 0));
    expect(money.value).toBeGreaterThan(money.income / 2);
  });
});
