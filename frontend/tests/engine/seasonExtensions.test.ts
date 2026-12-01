import { describe, expect, it } from "vitest";
import { USA_TEAMS, leagueOf } from "@/content/teams";
import { canRequestTrade, createCareer, createGame, currentContract, replay, step, suggestAction, type Action, type GameState } from "@/engine";
import { selectAllStar } from "@/engine/season/allStar";
import { computeAwards } from "@/engine/season/awards";
import { offerTransfers } from "@/engine/season/transfer";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import { createRng } from "@/engine/rng/rng";
import { celebratesMvp, gameReducer, INITIAL_STORE } from "@/store/gameReducer";
import { createSave, parseSave } from "@/storage/saveFile";
import { BATTER, STARTER, RELIEVER, advance, playToWrapUp } from "./helpers";

const nomination = (state: GameState) => state.season.allStar;

function allStar(input = BATTER): GameState {
  const state = createGame("allstar-new", input);
  state.phase = "allstar"; state.level = "first_team"; state.ovr = 90;
  state.status.popularity = 80;
  state.season.batting = { first_half: { ...emptyBattingLine(), games: 50, pa: 200, ab: 180, hits: 60 } };
  state.season.pitching = { first_half: { ...emptyPitchingLine(), games: 10, outs: 150 } };
  selectAllStar(state);
  return state;
}

describe("올스타 선정과 출전", () => {
  it("선정은 OVR와 인기를 모두 보고 첫 선정의 점수를 고정한다", () => {
    const popular = allStar();
    expect(popular.season.allStar).toMatchObject({ selection: "starter", ovr: 90, popularity: 80 });
    const snapshot = structuredClone(popular.season.allStar);
    popular.ovr = 99; popular.status.popularity = 0;
    selectAllStar(popular);
    expect(popular.season.allStar).toEqual(snapshot);
    const low = allStar(); delete low.season.allStar;
    low.status.popularity = 0; selectAllStar(low);
    expect(nomination(low)?.selection).toBe("reserve");
    delete low.season.allStar; low.ovr = 60; selectAllStar(low);
    expect(nomination(low)?.selection).toBe("none");
  });

  it("퓨처스·출전 부족은 미선정, 부상자는 선정되어도 출전하지 않는다", () => {
    for (const condition of ["futures", "no-games", "injury"]) {
      const state = allStar(); delete state.season.allStar;
      if (condition === "futures") state.level = "futures";
      if (condition === "no-games") state.season.batting = {};
      if (condition === "injury") state.injury = { code: "wrist_soreness", gamesLeft: 6 };
      selectAllStar(state);
      expect(nomination(state)?.status).toBe(condition === "injury" ? "injured" : "unselected");
      expect(() => step(state, { type: "allstar_decision", participate: true })).toThrow();
    }
  });

  it("타자는 2타석, 투수는 최대 1이닝만 뛰며 정규시즌·주 난수·돈은 그대로다", () => {
    for (const input of [BATTER, STARTER, RELIEVER]) {
      const before = allStar(input), snapshot = structuredClone(before.season);
      const next = step(before, { type: "allstar_decision", participate: true });
      expect(next.season.allStar?.status).toBe("played");
      expect(next.season.batting).toEqual(snapshot.batting);
      expect(next.season.pitching).toEqual(snapshot.pitching);
      expect(next.rngState).toBe(before.rngState);
      expect(next.money).toBe(before.money);
      expect(before.season.allStar?.status).toBe("pending");
      // 참가하면 브레이크 이벤트가 결정되고, 그 장면의 인기·사기 효과가 반영된다 (0~100 범위).
      const event = next.season.allStar?.event;
      expect(event).toBeTruthy();
      expect(next.status.popularity).toBe(Math.min(100, Math.max(0, before.status.popularity + event!.popularity)));
      expect(next.status.morale).toBe(Math.min(100, Math.max(0, before.status.morale + event!.morale)));
      expect(step(before, { type: "allstar_decision", participate: true })).toEqual(next);
      expect(() => step(next, { type: "allstar_decision", participate: true })).toThrow();
      if (input.playerType === "batter") expect(next.season.allStar?.batting?.pa).toBe(2);
      else expect(next.season.allStar?.pitching?.outs).toBeLessThanOrEqual(3);
      const saved = parseSave(JSON.stringify(createSave(input, [{ type: "allstar_decision", participate: true }], next)));
      expect(saved.ok && saved.save.state.season.allStar).toEqual(next.season.allStar);
    }
  });

  it("참가 사양·후반기 직행은 보상을 주지 않고 기록은 결산에 보존한다", () => {
    const before = allStar();
    const skipped = step(before, { type: "allstar_decision", participate: false });
    expect(skipped.season.allStar?.status).toBe("declined");
    expect(skipped.status).toEqual(before.status);
    const done = playToWrapUp(before);
    expect(done.history.at(-1)?.allStar?.status).toBe("declined");
    expect(advance(before).season.allStar?.status).toBe("declined");
  });

  it("고교 올스타 단계에는 만들지 않고, 선택 기록 재생 결과가 같다", () => {
    const school = createCareer("school-no-allstar", BATTER);
    selectAllStar(school);
    expect(school.season.allStar).toBeUndefined();
    const actions: Action[] = [];
    let game = createGame("allstar-replay", BATTER);
    let participated = false;
    for (let i = 0; i < 300 && game.careerStatus === "active" && !participated; i++) {
      const ready = game.phase === "allstar" && game.season.allStar?.status === "pending";
      const action: Action = ready ? { type: "allstar_decision", participate: true } : suggestAction(game);
      actions.push(action); game = step(game, action); participated = ready;
    }
    expect(participated).toBe(true);
    expect(replay("allstar-replay", BATTER, actions)).toEqual(game);
  });
});

function tradeState(): GameState {
  const state = playToWrapUp(createGame("trade-new", BATTER));
  state.pendingDecision = null; state.transferOffers = [];
  state.contracts = [{ ...currentContract(state), endSeason: state.seasonNo + 3, salary: 12345 }];
  return state;
}

describe("계약 만료 FA와 요청형 트레이드", () => {
  it("계약 중에는 고평가·수상 여부와 상관없이 FA 제안을 만들지 않는다", () => {
    const state = tradeState(); state.ovr = 99;
    for (let seed = 1; seed <= 50; seed++) {
      const draft = structuredClone(state), rng = createRng(seed);
      offerTransfers(draft, rng);
      expect(draft.transferOffers).toEqual([]);
      expect(rng.state).toBe(seed);
    }
  });

  it("같은 리그 요청만 받고, 수락하면 남은 기간·연봉을 인수해 다음 시즌 합류한다", () => {
    let found = false;
    for (let seed = 1; seed <= 50 && !found; seed++) {
      const before = tradeState(); before.rngState = seed;
      expect(canRequestTrade(before)).toBe(true);
      const offered = step(before, { type: "request_trade" });
      expect(offered.season.tradeRequested).toBe(true);
      expect(() => step(offered, { type: "request_trade" })).toThrow();
      if (!offered.transferOffers.length) continue;
      found = true;
      for (const offer of offered.transferOffers) { expect(offer.trade).toBe(true); expect(leagueOf(offer.teamCode)).toBe(leagueOf(before.teamCode)); expect(offer.teamCode).not.toBe(before.teamCode); }
      const restored = parseSave(JSON.stringify(createSave(BATTER, [{ type: "request_trade" }], offered)));
      expect(restored.ok && restored.save.state.transferOffers).toEqual(offered.transferOffers);
      const declined = step(offered, { type: "transfer_decision", offer: null });
      expect(declined.contracts).toEqual(before.contracts);
      expect(canRequestTrade(declined)).toBe(false);
      const accepted = step(offered, { type: "transfer_decision", offer: 0 });
      expect(currentContract(accepted)).toMatchObject({ type: "trade", salary: 12345, endSeason: currentContract(before).endSeason, startSeason: before.seasonNo + 1 });
      expect(accepted.teamCode).toBe(before.teamCode);
      const next = step(accepted, { type: "advance" });
      expect(next.teamCode).toBe(offered.transferOffers[0].teamCode);
      expect(next.season.tradeRequested).toBeUndefined();
      expect(next.season.allStar).toBeUndefined();
      const foreign = structuredClone(offered); foreign.transferOffers[0].teamCode = USA_TEAMS[0].code;
      expect(() => step(foreign, { type: "transfer_decision", offer: 0 })).toThrow("같은 리그");
    }
    expect(found).toBe(true);
  });

  it("만료·고교·시즌 중에는 요청할 수 없고 실패해도 한 시즌에 한 번만 한다", () => {
    const before = tradeState();
    for (const change of [{ phase: "allstar" }, { seasonNo: 0 }, { age: 40 }]) expect(canRequestTrade({ ...before, ...change } as GameState)).toBe(false);
    before.contracts[0].endSeason = before.seasonNo;
    expect(canRequestTrade(before)).toBe(false);
    let failed = false;
    for (let seed = 1; seed <= 50 && !failed; seed++) {
      const base = tradeState(); base.rngState = seed;
      const next = step(base, { type: "request_trade" });
      if (next.pendingDecision) continue;
      failed = true;
      expect(next.contracts).toEqual(base.contracts);
      expect(canRequestTrade(next)).toBe(false);
      expect(() => step(next, { type: "request_trade" })).toThrow();
    }
    expect(failed).toBe(true);
  });

  it("v15 진행 중 제안만 정리하고 계약·기존 수상·선수 기록은 보존한다", () => {
    const state = tradeState(); state.pendingDecision = "transfer";
    state.transferOffers = [{ teamCode: USA_TEAMS[0].code, salary: 50000, years: 2 }];
    const raw = { ...createSave(BATTER, [], state), saveVersion: 15 };
    const result = parseSave(JSON.stringify(raw));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.save.saveVersion).toBe(21);
    expect(result.save.state.pendingDecision).toBeNull();
    expect(result.save.state.transferOffers).toEqual([]);
    expect(result.save.state.contracts).toEqual(state.contracts);
    expect(result.save.state.history).toEqual(state.history);
  });

  it("v15의 계약 배열이 손상돼도 불러오기에서 예외를 던지지 않고 거절한다", () => {
    const original = createSave(BATTER, [], tradeState());
    for (const contracts of [{}, 42, "broken", [null]]) {
      const text = JSON.stringify({ ...original, saveVersion: 15, state: { ...original.state, pendingDecision: "transfer", contracts } });
      expect(() => parseSave(text)).not.toThrow();
      expect(parseSave(text).ok).toBe(false);
    }
  });
});

describe("MLB 수상과 축하", () => {
  it("MLB 투수는 MVP 대신 사이영상을 받고 팀 순위 조건을 강요하지 않는다", () => {
    const state = playToWrapUp(createGame("awards-new", STARTER));
    const record = { ...state.history[0], teamCode: USA_TEAMS[0].code, level: "first_team" as const, rank: 7, pitching: { first_half: { ...emptyPitchingLine(), outs: 600, wins: 23, er: 20, so: 280 } } };
    const awards = computeAwards(record, state).map((award) => award.code);
    expect(awards).toContain("cy_young"); expect(awards).not.toContain("mvp_pitcher");
  });

  it("사이영상·골드 글러브·실버 슬러거는 축하하고 행크 애런·구원투수상은 바로 결산으로 간다", () => {
    const state = playToWrapUp(createGame("award-celebrate", BATTER));
    for (const code of ["mvp_batter", "cy_young", "gold_glove", "silver_slugger"]) {
      const game = { ...state, history: [{ ...state.history[0], teamCode: USA_TEAMS[0].code, awards: [code, "hank_aaron", "reliever_of_year"] }] };
      expect(celebratesMvp(game)).toBe(true);
      const store = gameReducer({ ...INITIAL_STORE, ready: true, game, playback: { before: game, log: [] } }, { type: "playback_end" });
      expect(store.celebration).toBe(true); expect(store.seasonSummary).toBe(false);
      expect(gameReducer(store, { type: "celebration_close" }).seasonSummary).toBe(true);
    }
    for (const awards of [["hank_aaron"], ["reliever_of_year"], ["hank_aaron", "reliever_of_year"]]) {
      const game = { ...state, history: [{ ...state.history[0], teamCode: USA_TEAMS[0].code, awards }] };
      expect(celebratesMvp(game)).toBe(false);
      const store = gameReducer({ ...INITIAL_STORE, ready: true, game, playback: { before: game, log: [] } }, { type: "playback_end" });
      expect(store.celebration).toBe(false);
      expect(store.seasonSummary).toBe(true);
      expect(store.game?.history[0].awards).toEqual(awards);
    }
  });
});
