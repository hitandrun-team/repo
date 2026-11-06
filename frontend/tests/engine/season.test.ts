import { describe, expect, it } from "vitest";
import { POSTSEASON } from "@/content/tuning";
import { GAMES_PER_HALF, createGame, sumBattingLines, sumPitchingLines, type BattingLine } from "@/engine";
import { era, regularBatting, avg } from "@/lib/stats";
import { BATTER, RELIEVER, STARTER, healthySeason, playCareer, playToWrapUp } from "./helpers";

function expectValidBatting(line: BattingLine) {
  expect(line.ab).toBeLessThanOrEqual(line.pa);
  expect(line.hits).toBeLessThanOrEqual(line.ab);
  expect(line.doubles + line.triples + line.hr).toBeLessThanOrEqual(line.hits);
  expect(line.pa).toBe(line.ab + line.bb);
}

describe("시즌 한 바퀴 (GAME_RULES 2.1~2.2)", () => {
  it("타자: 스프링캠프 → 전반기 72경기 → 올스타 → 후반기 72경기 → (포스트시즌) → 결산", () => {
    const state = healthySeason(BATTER, "season-batter");
    const record = state.history[0];

    expect(state.phase).toBe("wrap_up");
    expect(state.history).toHaveLength(1);
    // 쉬는 날이 있어서 구간 72경기를 다 뛰지는 않지만, 팀은 그대로 144경기를 치른다
    for (const line of [record.batting?.first_half, record.batting?.second_half]) {
      expect(line?.games).toBeGreaterThan(GAMES_PER_HALF / 2);
      expect(line?.games).toBeLessThanOrEqual(GAMES_PER_HALF);
    }
    expect(record.team.wins + record.team.losses).toBe(GAMES_PER_HALF * 2);
    if (record.postseason) {
      expect(record.batting?.postseason?.games).toBe(POSTSEASON.games);
    } else {
      expect(record.batting?.postseason).toBeUndefined();
    }
    for (const line of Object.values(record.batting ?? {})) expectValidBatting(line);
    expect(record.pitching).toBeUndefined();
  });

  it("시즌이 끝나면 연봉이 정산된다 (GAME_RULES 9)", () => {
    const state = playToWrapUp(createGame("salary", BATTER));
    expect(state.money).toBe(state.contracts[0].salary);
  });

  it("선발투수는 5경기마다 한 번 선발로 나온다", () => {
    const record = healthySeason(STARTER, "season-starter").history[0];
    const regular = sumPitchingLines([record.pitching?.first_half, record.pitching?.second_half]);
    expect(regular.gs).toBeGreaterThanOrEqual(28);
    expect(regular.gs).toBeLessThanOrEqual(29);
    expect(regular.games).toBe(regular.gs);
    expect(regular.saves + regular.holds).toBe(0);
  });

  it("불펜투수는 선발로 나오지 않고, 이긴 경기에서만 세이브·홀드를 얻는다", () => {
    const record = healthySeason(RELIEVER, "season-reliever").history[0];
    const regular = sumPitchingLines([record.pitching?.first_half, record.pitching?.second_half]);
    expect(regular.gs).toBe(0);
    expect(regular.games).toBeGreaterThan(40);
    expect(regular.games).toBeLessThan(85);
    expect(regular.wins + regular.saves + regular.holds).toBeLessThanOrEqual(record.team.wins);
  });

  it("평범한 신인의 기록이 야구다운 범위에 있다", () => {
    const batting: BattingLine[] = [];
    const eras: number[] = [];
    for (let i = 0; i < 40; i++) {
      batting.push(regularBatting(playToWrapUp(createGame(`plausible-b-${i}`, BATTER)).history[0]));
      const pitcherRecord = playToWrapUp(createGame(`plausible-p-${i}`, STARTER)).history[0];
      eras.push(era(sumPitchingLines([pitcherRecord.pitching?.first_half, pitcherRecord.pitching?.second_half]))!);
    }
    const total = sumBattingLines(batting);
    const averageEra = eras.reduce((sum, value) => sum + value, 0) / eras.length;

    expect(avg(total)).toBeGreaterThan(0.21);
    expect(avg(total)).toBeLessThan(0.31);
    expect(total.hr / batting.length).toBeLessThan(25);
    expect(averageEra).toBeGreaterThan(2.5);
    expect(averageEra).toBeLessThan(6.5);
  });
});

describe("우승", () => {
  // 여러 커리어의 시즌을 모은다
  const seasons = Array.from({ length: 30 }, (_, i) => playCareer(createGame(`champ-${i}`, BATTER), 40).history).flat();

  it("포스트시즌에 나간 시즌에서만 우승한다", () => {
    expect(seasons.filter((season) => season.champion).every((season) => season.postseason)).toBe(true);
  });

  it("가을야구에 나간 시즌 가운데 일부만 우승한다", () => {
    const played = seasons.filter((season) => season.postseason);
    const rate = played.filter((season) => season.champion).length / played.length;
    expect(rate).toBeGreaterThan(0.1);
    expect(rate).toBeLessThan(0.45);
  });

  it("우승에 필요한 승수는 포스트시즌 경기 수를 넘지 않는다", () => {
    expect(POSTSEASON.winsToChampion).toBeLessThanOrEqual(POSTSEASON.games);
  });
});
