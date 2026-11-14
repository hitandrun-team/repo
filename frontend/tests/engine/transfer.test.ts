import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ALL_PRO_TEAMS, JAPAN_TEAMS, LEAGUE_CODES, LEAGUE_TEAMS, PRO_TEAMS, SCHOOLS, TAIWAN_TEAMS, USA_TEAMS, findTeam, leagueOf, teamLabel, type LeagueCode } from "@/content/teams";
import { FIRST_TEAM_OVR, LEAGUE_OVR, LEAGUE_RULES, TRANSFER, leagueOvr } from "@/content/tuning";
import { createGame, nextTeam, step, suggestAction, teamOvr, type Contract, type GameState, type TransferOffer } from "@/engine";
import { createRng } from "@/engine/rng/rng";
import { levelFor, salaryFor } from "@/engine/season/seasonSimulator";
import { decideTransfer, nearTitles, offerTransfers, standoutSeason } from "@/engine/season/transfer";
import { emptyBattingLine } from "@/engine/model/lines";
import { BATTER, playToWrapUp } from "./helpers";

const base = () => createGame("transfer", BATTER);

// 시즌 결산에 닿은 선수를 만든다
function wrappedUp(change: Partial<GameState>): GameState {
  const state = playToWrapUp(base());
  return { ...state, pendingDecision: null, transferOffers: [], ...change };
}

const star = (change: Partial<GameState> = {}) =>
  wrappedUp({ seasonNo: TRANSFER.minSeasons, age: 26, ovr: 90, level: "first_team", ...change });

// 해외 구단과 계약 중인 선수. ends면 이번 시즌으로 계약이 끝난다
function abroad(teamCode: string, change: Partial<GameState> = {}, contract: Partial<Contract> = {}): GameState {
  const state = star({ teamCode, ...change });
  const deal: Contract = {
    type: "posting",
    teamCode,
    startSeason: state.seasonNo - 1,
    endSeason: state.seasonNo + 1,
    salary: 50_000,
    ...contract,
  };
  return { ...state, contracts: [...state.contracts, deal] };
}

// 마지막 시즌의 팀 순위를 바꾼다
function withRank(state: GameState, rank: number): GameState {
  const history = state.history.map((season, index) => (index === state.history.length - 1 ? { ...season, rank } : season));
  return { ...state, history };
}

// 여러 시드로 굴려서 제안이 온 비율
function offerRate(state: GameState): number {
  let offered = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const draft = structuredClone(state);
    offerTransfers(draft, createRng(seed));
    if (draft.transferOffers.length > 0) offered++;
  }
  return offered / 400;
}

// 조건에 맞는 제안이 나올 때까지 시드를 바꿔 가며 굴린다
function withOffers(state: GameState, wanted: (offer: TransferOffer) => boolean = () => true): GameState {
  for (let seed = 1; seed < 500; seed++) {
    const draft = structuredClone(state);
    offerTransfers(draft, createRng(seed));
    if (draft.transferOffers.some(wanted)) return draft;
  }
  throw new Error("제안이 나오지 않았다");
}

// 마지막 시즌의 수상을 바꾼다
function withAwards(state: GameState, awards: string[]): GameState {
  const history = state.history.map((season, index) => (index === state.history.length - 1 ? { ...season, awards } : season));
  return { ...state, history };
}

const inLeague = (league: LeagueCode) => (offer: TransferOffer) => leagueOf(offer.teamCode) === league;

// 여러 시드로 굴려서 나온 제안의 리그를 모은다
function offeredLeagues(state: GameState): Set<LeagueCode> {
  const leagues = new Set<LeagueCode>();
  for (let seed = 1; seed < 200; seed++) {
    const draft = structuredClone(state);
    offerTransfers(draft, createRng(seed));
    for (const offer of draft.transferOffers) leagues.add(leagueOf(offer.teamCode));
  }
  return leagues;
}

describe("리그와 구단", () => {
  it("미국 리그는 아메리칸과 내셔널이 7개 구단씩이다", () => {
    expect(USA_TEAMS.filter((team) => team.conference === "AL")).toHaveLength(7);
    expect(USA_TEAMS.filter((team) => team.conference === "NL")).toHaveLength(7);
  });

  it("대만 6, 한국 10, 일본 12, 미국 14개 구단이고, 구단 수는 짝수, 코드는 겹치지 않고, 리그마다 실력 합이 0이다", () => {
    expect(Object.fromEntries(LEAGUE_CODES.map((league) => [league, LEAGUE_TEAMS[league].length]))).toEqual({ CPBL: 6, KBO: 10, NPB: 12, MLB: 14 });
    for (const league of LEAGUE_CODES) {
      expect(LEAGUE_TEAMS[league].length % 2).toBe(0);
      expect(Math.abs(LEAGUE_TEAMS[league].reduce((sum, team) => sum + (team.rating ?? 0), 0))).toBeLessThan(1e-9);
    }
    expect(new Set(ALL_PRO_TEAMS.map((team) => team.code)).size).toBe(42);
  });

  it("구단으로 리그를 찾고 해외 구단은 이름에 리그를 함께 적는다", () => {
    expect(leagueOf(JAPAN_TEAMS[0].code)).toBe("NPB");
    expect(leagueOf(USA_TEAMS[0].code)).toBe("MLB");
    expect(teamLabel(PRO_TEAMS[0].code)).toBe(PRO_TEAMS[0].name);
    expect(teamLabel(USA_TEAMS[0].code)).toContain("미국 리그");
    expect(leagueOf(TAIWAN_TEAMS[0].code)).toBe("CPBL");
    expect(teamLabel(TAIWAN_TEAMS[0].code)).toContain("대만 리그");
  });

  it("리그가 높을수록 상대가 강하고 1군 기준과 연봉이 높다", () => {
    expect(leagueOvr("KBO", "first_team")).toBe(LEAGUE_OVR.first_team);
    expect(leagueOvr("MLB", "first_team")).toBeGreaterThan(leagueOvr("NPB", "first_team"));
    expect(levelFor(FIRST_TEAM_OVR, "KBO")).toBe("first_team");
    expect(levelFor(FIRST_TEAM_OVR, "MLB")).toBe("futures");
    expect(leagueOvr("CPBL", "first_team")).toBeLessThan(leagueOvr("KBO", "first_team"));
    expect(salaryFor(80, "first_team", "CPBL")).toBeLessThan(salaryFor(80, "first_team", "KBO"));
    expect(salaryFor(80, "first_team", "MLB")).toBeGreaterThan(salaryFor(80, "first_team", "NPB"));
    expect(salaryFor(80, "first_team", "NPB")).toBeGreaterThan(salaryFor(80, "first_team", "KBO"));
  });

  it("모든 구단과 학교의 엠블럼 파일이 있다", () => {
    for (const team of [...ALL_PRO_TEAMS, ...SCHOOLS]) {
      expect(existsSync(join("public/teams", `${team.code}.png`))).toBe(true);
    }
  });

  it("시작 구단은 언제나 국내 구단이다", () => {
    for (let i = 0; i < 20; i++) expect(leagueOf(createGame(`start${i}`, BATTER).teamCode)).toBe("KBO");
  });
});

describe("이적 제안", () => {
  it("국내에서 뛴 시즌이 모자라면 상을 받은 시즌에만 제안이 온다", () => {
    const young = withRank(star({ seasonNo: 3 }), 2);
    expect(offeredLeagues(withAwards(young, []))).toEqual(new Set());
    expect(offeredLeagues(withAwards(young, ["mvp_batter"]))).toEqual(new Set(["KBO", "NPB", "MLB"]));
  });

  it("가을야구에 못 나간 팀의 선수는 더 일찍, 더 자주 제안을 받는다", () => {
    expect(offerRate(withRank(star({ seasonNo: TRANSFER.weakTeamMinSeasons }), 8))).toBeGreaterThan(0);
    expect(offerRate(withRank(star({ seasonNo: TRANSFER.weakTeamMinSeasons - 1 }), 8))).toBe(0);
    const strong = offerRate(withRank(star(), 2));
    const weak = offerRate(withRank(star(), 8));
    expect(weak - strong).toBeGreaterThan(0.08);
  });

  it("해외 계약이 끝났는데 제안이 없으면 OVR이 맞는 한국·일본 구단이 제안한다", () => {
    const ending = { endSeason: TRANSFER.minSeasons };
    for (const [ovr, expected] of [[80, ["KBO", "NPB"]], [70, ["KBO"]]] as const) {
      const state = abroad(USA_TEAMS[0].code, { ovr }, ending);
      expect(offerRate(state)).toBe(1);
      const fallback = [...offeredLeagues(state)].filter((league) => league !== "MLB").sort();
      expect(fallback).toEqual([...expected].sort());
    }
    // 일본에서 끝나면 한국 구단이 온다
    expect(offerRate(abroad(JAPAN_TEAMS[0].code, { ovr: 70 }, ending))).toBe(1);
  });

  it("계약이 남았거나 1년씩 맺는 재계약이 끝날 때는 제안이 보장되지 않는다", () => {
    expect(offerRate(abroad(USA_TEAMS[0].code, { ovr: 75 }))).toBeLessThan(1);
    expect(offerRate(abroad(USA_TEAMS[0].code, { ovr: 75 }, { type: "re_sign", endSeason: TRANSFER.minSeasons }))).toBeLessThan(1);
  });

  it("구단 평균 OVR은 리그 기준값과 구단 실력을 따르고, 리그끼리 겹치지 않는다", () => {
    expect(teamOvr("seoul_twins")).toBe(LEAGUE_RULES.KBO.teamOvr + 3);
    expect(teamOvr("hollywood_dodgers")).toBe(LEAGUE_RULES.MLB.teamOvr + 3);
    const range = (league: LeagueCode) => LEAGUE_TEAMS[league].map((team) => teamOvr(team.code));
    const order: LeagueCode[] = ["CPBL", "KBO", "NPB", "MLB"];
    for (let i = 1; i < order.length; i++) expect(Math.min(...range(order[i]))).toBeGreaterThan(Math.max(...range(order[i - 1])));
  });

  it("한국에서 서른이 넘어 퓨처스에 있으면 대만 구단이 제안하고, 대만에서 한국으로 오면 FA 계약이다", () => {
    const veteran = star({ age: 31, level: "futures", ovr: FIRST_TEAM_OVR - 3 });
    expect(offeredLeagues(veteran).has("CPBL")).toBe(true);
    expect(offeredLeagues(star({ age: 26, level: "futures", ovr: FIRST_TEAM_OVR - 3 })).has("CPBL")).toBe(false);
    const inTaiwan = withOffers(abroad(TAIWAN_TEAMS[0].code, { age: 29, ovr: 72 }), inLeague("KBO"));
    const choice = inTaiwan.transferOffers.findIndex(inLeague("KBO"));
    const draft = structuredClone(inTaiwan);
    decideTransfer(draft, choice);
    expect(draft.contracts[draft.contracts.length - 1]).toMatchObject({ type: "fa", teamCode: inTaiwan.transferOffers[choice].teamCode });
  });

  it("나이가 어려도 퓨처스에 두 시즌 연속 머물면 대만 구단이 제안한다", () => {
    const young = star({ age: 24, level: "futures", ovr: FIRST_TEAM_OVR - 3 });
    const last = young.history[young.history.length - 1];
    const stuck = { ...young, history: [{ ...last, level: "futures" as const }, { ...last, level: "futures" as const }] };
    expect(offeredLeagues(stuck).has("CPBL")).toBe(true);
    // OVR이 대만 1군 기준보다 낮아도 첫 시즌 1군을 보장한다
    const taiwan = withOffers(stuck, inLeague("CPBL")).transferOffers.filter(inLeague("CPBL"));
    expect(taiwan.every((offer) => offer.callUp)).toBe(true);
  });

  it("상을 받아도 OVR이 모자라면 해외 제안은 오지 않는다", () => {
    const young = star({ seasonNo: 3, ovr: LEAGUE_RULES.NPB.offerOvr - TRANSFER.awardOvrBonus - 1 });
    expect(offeredLeagues(withAwards(young, ["mvp_batter"]))).toEqual(new Set(["KBO"]));
  });

  it("퓨처스 선수에게는 국내 구단만 제안한다", () => {
    expect(offeredLeagues(star({ level: "futures" }))).toEqual(new Set(["KBO"]));
    expect(offeredLeagues(star({ level: "futures", seasonNo: 1 })).size).toBe(0);
  });

  it("OVR이 모자라거나 나이가 많으면 같은 리그 제안만 온다", () => {
    expect(offeredLeagues(star({ ovr: LEAGUE_RULES.NPB.offerOvr - 1 }))).toEqual(new Set(["KBO"]));
    expect(offeredLeagues(star({ age: TRANSFER.maxAge + 1 }))).toEqual(new Set(["KBO"]));
  });

  it("미국 기준을 넘으면 일본을 거치지 않아도 제안에 미국 구단이 꼭 들어간다", () => {
    for (let seed = 1; seed < 200; seed++) {
      const draft = structuredClone(star());
      offerTransfers(draft, createRng(seed));
      const overseas = draft.transferOffers.filter((offer) => leagueOf(offer.teamCode) !== "KBO");
      if (overseas.length > 0) expect(overseas.some(inLeague("MLB"))).toBe(true);
    }
  });

  it("상을 받은 시즌에는 OVR 기준이 낮아진다", () => {
    const short = LEAGUE_RULES.MLB.offerOvr - 3;
    expect(offeredLeagues(withAwards(star({ ovr: short }), []))).not.toContain("MLB");
    expect(offeredLeagues(withAwards(star({ ovr: short }), ["batting_title", "best_nine_batter"]))).toContain("MLB");
  });

  it("계약 기간이 남아 있어도 제안이 오고, 입단하면 새 계약으로 바뀐다", () => {
    const base = star();
    const state = structuredClone(base);
    state.contracts[state.contracts.length - 1].endSeason = state.seasonNo + 3;
    let offered: GameState | null = null;
    for (let seed = 1; seed < 200 && !offered; seed++) {
      const draft = structuredClone(state);
      offerTransfers(draft, createRng(seed));
      if (draft.pendingDecision) offered = draft;
    }
    if (!offered) throw new Error("제안이 나오지 않았다");
    const offer = offered.transferOffers[0];
    const next = step(step(offered, { type: "transfer_decision", offer: 0 }), { type: "advance" });
    expect(next.teamCode).toBe(offer.teamCode);
    expect(next.contracts[next.contracts.length - 1].salary).toBe(offer.salary);
  });

  it("상을 많이 받은 시즌일수록 제안이 자주 온다", () => {
    const rate = (awards: string[]) => {
      let offered = 0;
      for (let seed = 1; seed <= 300; seed++) {
        const draft = structuredClone(withAwards(star(), awards));
        offerTransfers(draft, createRng(seed));
        if (draft.pendingDecision) offered++;
      }
      return offered / 300;
    };
    expect(rate(["mvp_batter", "batting_title", "best_nine_batter"])).toBeGreaterThan(rate([]) + 0.3);
    expect(rate(["mvp_batter", "batting_title", "best_nine_batter"])).toBeGreaterThan(0.85);
  });

  it("OVR에 맞는 리그에서만 제안이 오고 연봉이 높은 순서로 정렬된다", () => {
    expect(offeredLeagues(star({ ovr: LEAGUE_RULES.NPB.offerOvr }))).toEqual(new Set(["KBO", "NPB"]));
    expect(offeredLeagues(star())).toEqual(new Set(["KBO", "NPB", "MLB"]));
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

  it("같은 리그 제안에는 지금 구단이 없고 입단하면 FA 계약이다", () => {
    const state = withOffers(star(), inLeague("KBO"));
    expect(state.transferOffers.map((offer) => offer.teamCode)).not.toContain(state.teamCode);
    const offer = state.transferOffers.findIndex(inLeague("KBO"));
    const next = step(step(state, { type: "transfer_decision", offer }), { type: "advance" });
    expect(leagueOf(next.teamCode)).toBe("KBO");
    expect(next.teamCode).not.toBe(state.teamCode);
    expect(next.contracts[next.contracts.length - 1].type).toBe("fa");
  });

  it("제안마다 그 구단의 지난 시즌 순위가 붙는다", () => {
    const offers = withOffers(star()).transferOffers;
    for (const offer of offers) {
      expect(offer.rank).toBeGreaterThanOrEqual(1);
      expect(offer.rank).toBeLessThanOrEqual(leagueOf(offer.teamCode) === "MLB" ? 5 : 10);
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
    const state = withOffers(star(), inLeague("MLB"));
    const choice = state.transferOffers.findIndex(inLeague("MLB"));
    const offer = state.transferOffers[choice];
    const signed = step(state, { type: "transfer_decision", offer: choice });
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

  it("여러 해 계약 동안에는 연봉이 그대로다", () => {
    const state = withOffers(star());
    const offer = { ...state.transferOffers[0], years: 3 };
    const signed = step({ ...state, transferOffers: [offer] }, { type: "transfer_decision", offer: 0 });
    let next = playToWrapUp(step(signed, { type: "advance" }));
    if (next.pendingDecision === "transfer") next = step(next, { type: "transfer_decision", offer: null });
    next = step(next, { type: "advance" });
    expect(next.contracts).toHaveLength(signed.contracts.length);
    expect(next.contracts[next.contracts.length - 1].salary).toBe(offer.salary);
  });

  it("일본에서 잘하면 미국과 같은 일본 구단의 제안이 온다", () => {
    expect(offeredLeagues(abroad(JAPAN_TEAMS[0].code))).toEqual(new Set(["NPB", "MLB"]));
  });

  it("미국에서 계약 중이면 같은 리그 제안만 온다", () => {
    expect(offeredLeagues(abroad(USA_TEAMS[0].code))).toEqual(new Set(["MLB"]));
  });

  it("해외 구단끼리 옮기면 FA 계약이고 윗 리그로 가면 해외 진출이다", () => {
    const japan = abroad(JAPAN_TEAMS[0].code);
    const same = withOffers(japan, inLeague("NPB"));
    const moved = step(same, { type: "transfer_decision", offer: same.transferOffers.findIndex(inLeague("NPB")) });
    expect(moved.contracts[moved.contracts.length - 1].type).toBe("fa");
    const up = withOffers(japan, inLeague("MLB"));
    const signed = step(up, { type: "transfer_decision", offer: up.transferOffers.findIndex(inLeague("MLB")) });
    expect(signed.contracts[signed.contracts.length - 1].type).toBe("posting");
  });

  it("해외에서 퓨처스로 내려가거나 나이가 들면 국내 복귀 제안이 오고 FA 계약이 된다", () => {
    for (const change of [{ level: "futures" }, { age: TRANSFER.returnAge }] as Partial<GameState>[]) {
      const draft = withOffers(abroad(USA_TEAMS[0].code, change));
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

describe("퓨처스 활약 선수의 1군 보장 제안", () => {
  // 마지막 시즌을 퓨처스에서 보낸 젊은 선수. award를 주면 그 상을 받은 시즌이다
  function futuresSeason(award: string | null, change: Partial<GameState> = {}): GameState {
    const state = wrappedUp({ seasonNo: 1, age: 19, ovr: FIRST_TEAM_OVR - 8, level: "futures", ...change });
    const history = state.history.map((season, index) =>
      index === state.history.length - 1 ? { ...season, level: "futures" as const, awards: award ? [award] : [] } : season,
    );
    return { ...state, history };
  }

  function offersOver(state: GameState): TransferOffer[] {
    const all: TransferOffer[] = [];
    for (let seed = 1; seed < 120; seed++) {
      const draft = structuredClone(state);
      offerTransfers(draft, createRng(seed));
      all.push(...draft.transferOffers);
    }
    return all;
  }

  it("퓨처스 상을 받으면 나이와 OVR이 낮아도 같은 리그 구단이 1군을 보장하며 제안한다", () => {
    const offers = offersOver(futuresSeason("futures_batting_title"));
    expect(offers.length).toBeGreaterThan(0);
    expect(offers.every((offer) => offer.callUp && leagueOf(offer.teamCode) === "KBO")).toBe(true);
    // 1군 연봉 기준이라 퓨처스 연봉보다 많다
    const futuresSalary = salaryFor(FIRST_TEAM_OVR - 8, "futures", "KBO");
    expect(Math.min(...offers.map((offer) => offer.salary))).toBeGreaterThan(futuresSalary);
  });

  it("평범한 퓨처스 시즌에는 1군 보장 제안이 없다", () => {
    expect(offersOver(futuresSeason(null)).some((offer) => offer.callUp)).toBe(false);
  });

  it("1군 보장 제안을 받아들이면 다음 시즌은 OVR이 모자라도 1군에서 시작하고, 그다음부터는 OVR로 정한다", () => {
    let state = futuresSeason("futures_era_title");
    for (let seed = 1; seed < 50 && state.transferOffers.length === 0; seed++) {
      const draft = structuredClone(state);
      offerTransfers(draft, createRng(seed));
      if (draft.transferOffers.length > 0) state = draft;
    }
    expect(state.transferOffers[0]?.callUp).toBe(true);
    decideTransfer(state, 0);
    const contract = state.contracts[state.contracts.length - 1];
    expect(contract.callUp).toBe(true);

    const next = step(state, { type: "advance" });
    expect(next.teamCode).toBe(contract.teamCode);
    expect(next.ovr).toBeLessThan(FIRST_TEAM_OVR);
    expect(next.level).toBe("first_team");
  });
});

describe("상이 없어도 기록이 좋으면 오는 제안 (💬G30)", () => {
  // 마지막 시즌의 타격 기록과 순위를 바꾼다. 상은 없다
  function season(change: Partial<GameState>, batting: Partial<ReturnType<typeof emptyBattingLine>>, rank = 2): GameState {
    const state = withAwards(wrappedUp({ level: "first_team", age: 25, ovr: 76, ...change }), []);
    const history = state.history.map((record, index) =>
      index === state.history.length - 1
        ? { ...record, level: "first_team" as const, rank, batting: { first_half: { ...emptyBattingLine(), games: 140, ...batting } } }
        : record,
    );
    return { ...state, history };
  }
  // OPS .900 (출루율 .400 + 장타율 .500), 550타석
  const good = { pa: 550, ab: 480, hits: 144, doubles: 30, hr: 18, bb: 70 };
  // OPS .600 안팎
  const plain = { pa: 550, ab: 500, hits: 120, doubles: 15, hr: 3, bb: 40 };

  it("타석과 OPS가 기준을 넘은 1군 시즌이 팀의 주축이다", () => {
    expect(standoutSeason(season({}, good))).toBe(true);
    expect(standoutSeason(season({}, plain))).toBe(false);
    expect(standoutSeason(season({}, { ...good, pa: 200, ab: 175, hits: 52, bb: 25 }))).toBe(false);
  });

  it("국내 3년 차 강팀 주축이면 상이 없어도 같은 리그 제안이 온다", () => {
    // 5년이 안 됐고 상도 없고 가을야구 팀이라 예전에는 제안을 받을 수 없었다
    const early = { seasonNo: TRANSFER.standoutMinSeasons };
    expect(offerRate(season(early, plain))).toBe(0);
    const rate = offerRate(season(early, good));
    expect(rate).toBeGreaterThan(0.3);
    expect(offeredLeagues(season(early, good)).has("KBO")).toBe(true);
  });

  it("주축이면 같은 리그 제안이 더 자주 온다", () => {
    const veteran = { seasonNo: TRANSFER.minSeasons + 1, ovr: 70 };
    expect(offerRate(season(veteran, good))).toBeGreaterThan(offerRate(season(veteran, plain)) + 0.2);
  });

  it("타이틀을 아깝게 놓친 시즌에는 제안 확률이 조금 오른다", () => {
    const veteran = { seasonNo: TRANSFER.minSeasons + 1, ovr: 70 };
    // 타율 .350은 타격왕 1위(.365 언저리)에 가깝다
    const close = season(veteran, { pa: 600, ab: 540, hits: 189, doubles: 20, hr: 6, bb: 50 });
    expect(nearTitles(close)).toBeGreaterThan(0);
    expect(nearTitles(season(veteran, plain))).toBe(0);
  });
});
