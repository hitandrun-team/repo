import { describe, expect, it } from "vitest";
import { JAPAN_TEAMS, LEAGUE_TEAMS, PRO_TEAMS, USA_TEAMS, findTeam, leagueOf, teamLabel } from "@/content/teams";
import { FIRST_TEAM_OVR, LEAGUE_OVR, LEAGUE_RULES, TRANSFER, leagueOvr } from "@/content/tuning";
import { createGame, nextTeam, step, suggestAction, type GameState } from "@/engine";
import { createRng } from "@/engine/rng/rng";
import { levelFor, salaryFor } from "@/engine/season/seasonSimulator";
import { offerTransfers } from "@/engine/season/transfer";
import { BATTER, playToWrapUp } from "./helpers";

const base = () => createGame("transfer", BATTER);

// 시즌 결산에 닿은 선수를 만든다
function wrappedUp(change: Partial<GameState>): GameState {
  const state = playToWrapUp(base());
  return { ...state, pendingDecision: null, transferOffers: [], ...change };
}

const star = (change: Partial<GameState> = {}) =>
  wrappedUp({ seasonNo: TRANSFER.minSeasons, age: 26, ovr: 90, level: "first_team", ...change });

// 제안이 나올 때까지 시드를 바꿔 가며 굴린다
function withOffers(state: GameState): GameState {
  for (let seed = 1; seed < 200; seed++) {
    const draft = structuredClone(state);
    draft.contracts[draft.contracts.length - 1].endSeason = draft.seasonNo;
    offerTransfers(draft, createRng(seed));
    if (draft.pendingDecision === "transfer") return draft;
  }
  throw new Error("제안이 나오지 않았다");
}

describe("리그와 구단", () => {
  it("세 리그 모두 구단이 10개이고 코드가 겹치지 않는다", () => {
    for (const teams of Object.values(LEAGUE_TEAMS)) expect(teams).toHaveLength(10);
    const codes = [...PRO_TEAMS, ...JAPAN_TEAMS, ...USA_TEAMS].map((team) => team.code);
    expect(new Set(codes).size).toBe(30);
  });

  it("구단으로 리그를 찾고 해외 구단은 이름에 리그를 함께 적는다", () => {
    expect(leagueOf(JAPAN_TEAMS[0].code)).toBe("NPB");
    expect(leagueOf(USA_TEAMS[0].code)).toBe("MLB");
    expect(teamLabel(PRO_TEAMS[0].code)).toBe(PRO_TEAMS[0].name);
    expect(teamLabel(USA_TEAMS[0].code)).toContain("미국 리그");
  });

  it("리그가 높을수록 상대가 강하고 1군 기준과 연봉이 높다", () => {
    expect(leagueOvr("KBO", "first_team")).toBe(LEAGUE_OVR.first_team);
    expect(leagueOvr("MLB", "first_team")).toBeGreaterThan(leagueOvr("NPB", "first_team"));
    expect(levelFor(FIRST_TEAM_OVR, "KBO")).toBe("first_team");
    expect(levelFor(FIRST_TEAM_OVR, "MLB")).toBe("futures");
    expect(salaryFor(80, "first_team", "MLB")).toBeGreaterThan(salaryFor(80, "first_team", "NPB"));
    expect(salaryFor(80, "first_team", "NPB")).toBeGreaterThan(salaryFor(80, "first_team", "KBO"));
  });

  it("시작 구단은 언제나 국내 구단이다", () => {
    for (let i = 0; i < 20; i++) expect(leagueOf(createGame(`start${i}`, BATTER).teamCode)).toBe("KBO");
  });
});

describe("해외 제안", () => {
  it("국내에서 뛴 시즌이 모자라면 제안이 오지 않는다", () => {
    const draft = star({ seasonNo: TRANSFER.minSeasons - 1 });
    for (let seed = 1; seed < 50; seed++) offerTransfers(draft, createRng(seed));
    expect(draft.pendingDecision).toBeNull();
  });

  it("OVR이 모자라거나 나이가 많거나 퓨처스면 제안이 오지 않는다", () => {
    const cases: Partial<GameState>[] = [
      { ovr: LEAGUE_RULES.NPB.offerOvr - 1 },
      { age: TRANSFER.maxAge + 1 },
      { level: "futures" },
    ];
    for (const change of cases) {
      const draft = star(change);
      for (let seed = 1; seed < 50; seed++) offerTransfers(draft, createRng(seed));
      expect(draft.transferOffers).toEqual([]);
    }
  });

  it("계약이 남아 있으면 제안이 오지 않는다", () => {
    const draft = star();
    draft.contracts[draft.contracts.length - 1].endSeason = draft.seasonNo + 1;
    for (let seed = 1; seed < 50; seed++) offerTransfers(draft, createRng(seed));
    expect(draft.pendingDecision).toBeNull();
  });

  it("OVR에 맞는 리그에서만 제안이 오고 연봉이 높은 순서로 정렬된다", () => {
    const japan = withOffers(star({ ovr: LEAGUE_RULES.NPB.offerOvr }));
    expect(japan.transferOffers.every((offer) => leagueOf(offer.teamCode) === "NPB")).toBe(true);
    const offers = withOffers(star()).transferOffers;
    expect(offers.length).toBeLessThanOrEqual(TRANSFER.maxOffers);
    expect(new Set(offers.map((offer) => offer.teamCode)).size).toBe(offers.length);
    expect(offers.map((offer) => offer.salary)).toEqual(offers.map((offer) => offer.salary).sort((a, b) => b - a));
    for (const offer of offers) {
      expect(findTeam(offer.teamCode)).toBeDefined();
      expect(offer.years).toBeGreaterThanOrEqual(TRANSFER.minYears);
      expect(offer.years).toBeLessThanOrEqual(TRANSFER.maxYears);
    }
  });

  it("답하기 전에는 다음 시즌으로 넘어가지 못한다", () => {
    expect(() => step(withOffers(star()), { type: "advance" })).toThrow("이적 제안");
  });

  it("자동 진행은 제안을 거절한다", () => {
    const state = withOffers(star());
    expect(suggestAction(state)).toEqual({ type: "transfer_decision", offer: null });
  });

  it("없는 제안은 고를 수 없다", () => {
    expect(() => step(withOffers(star()), { type: "transfer_decision", offer: 9 })).toThrow("없는 제안");
    expect(() => step(star(), { type: "transfer_decision", offer: 0 })).toThrow("이적 제안이 없습니다");
  });
});

describe("이적", () => {
  it("입단하면 다음 시즌부터 새 구단, 새 리그 순위표, 계약 연봉을 쓴다", () => {
    const state = withOffers(star());
    const offer = state.transferOffers[0];
    const signed = step(state, { type: "transfer_decision", offer: 0 });
    // 결산 화면에서는 아직 지금 구단이다
    expect(signed.teamCode).toBe(state.teamCode);
    expect(nextTeam(signed)).toBe(offer.teamCode);
    expect(signed.pendingDecision).toBeNull();
    expect(signed.transferOffers).toEqual([]);

    const next = step(signed, { type: "advance" });
    expect(next.teamCode).toBe(offer.teamCode);
    expect(nextTeam(next)).toBeNull();
    expect(next.season.standings.map((team) => team.teamCode)).toContain(offer.teamCode);
    const contract = next.contracts[next.contracts.length - 1];
    expect(contract).toMatchObject({ type: "posting", teamCode: offer.teamCode, salary: offer.salary, startSeason: next.seasonNo });
    expect(contract.endSeason).toBe(state.seasonNo + offer.years);
  });

  it("남으면 지금 구단과 재계약한다", () => {
    const state = withOffers(star());
    const next = step(step(state, { type: "transfer_decision", offer: null }), { type: "advance" });
    expect(next.teamCode).toBe(state.teamCode);
    expect(next.contracts[next.contracts.length - 1]).toMatchObject({ type: "re_sign", teamCode: state.teamCode });
  });

  it("여러 해 계약 동안에는 연봉이 그대로이고 제안도 오지 않는다", () => {
    const state = withOffers(star());
    const offer = { ...state.transferOffers[0], years: 3 };
    const signed = step({ ...state, transferOffers: [offer] }, { type: "transfer_decision", offer: 0 });
    let next = step(signed, { type: "advance" });
    next = playToWrapUp(next);
    expect(next.pendingDecision).toBeNull();
    next = step(next, { type: "advance" });
    expect(next.contracts).toHaveLength(signed.contracts.length);
    expect(next.contracts[next.contracts.length - 1].salary).toBe(offer.salary);
  });

  it("일본에서 잘하면 미국 제안이 온다", () => {
    const offers = withOffers(star({ teamCode: JAPAN_TEAMS[0].code })).transferOffers;
    expect(offers.every((offer) => leagueOf(offer.teamCode) === "MLB")).toBe(true);
  });

  it("미국에서는 윗 리그 제안이 오지 않는다", () => {
    const draft = star({ teamCode: USA_TEAMS[0].code });
    for (let seed = 1; seed < 50; seed++) offerTransfers(draft, createRng(seed));
    expect(draft.pendingDecision).toBeNull();
  });

  it("해외에서 퓨처스로 내려가거나 나이가 들면 국내 복귀 제안이 오고 FA 계약이 된다", () => {
    for (const change of [{ level: "futures" }, { age: TRANSFER.returnAge }] as Partial<GameState>[]) {
      const draft = star({ teamCode: USA_TEAMS[0].code, ...change });
      draft.contracts[draft.contracts.length - 1].endSeason = draft.seasonNo;
      offerTransfers(draft, createRng(7));
      expect(draft.pendingDecision).toBe("transfer");
      expect(draft.transferOffers).toHaveLength(TRANSFER.returnOffers);
      expect(draft.transferOffers.every((offer) => leagueOf(offer.teamCode) === "KBO")).toBe(true);
      const signed = step(draft, { type: "transfer_decision", offer: 0 });
      expect(signed.contracts[signed.contracts.length - 1].type).toBe("fa");
    }
  });

  it("은퇴 권고가 있으면 제안을 함께 띄우지 않는다", () => {
    const draft = star({ pendingDecision: "retirement" });
    offerTransfers(draft, createRng(1));
    expect(draft.pendingDecision).toBe("retirement");
    expect(draft.transferOffers).toEqual([]);
  });
});
