import { describe, expect, it } from "vitest";
import { step, type GameState } from "@/engine";
import { militaryDecisionDue, initialMilitary, canApplySangmu, sangmuChance, selectNational, decideNational } from "@/engine/season/military";
import { createSave, parseSave } from "@/storage/saveFile";
import { BATTER, STARTER, RELIEVER, advance, fixedFirstTeamPlayer, playToWrapUp } from "./helpers";
function pending(age = 21, seed = "military"): GameState {
  return { ...fixedFirstTeamPlayer(BATTER, seed, 85), age };
}
describe("병역과 국가대표", () => {
  it("한국만 미필이며 만 21~28세에 시즌당 한 번 지원한다", () => {
    expect(initialMilitary("duksu_hs").status).toBe("pending");
    expect(initialMilitary("jp_yokohama_hs").status).toBe("not_required");
    for (const age of [20,29]) expect(canApplySangmu(pending(age))).toBe(false);
    for (const age of [21,28]) expect(canApplySangmu(pending(age))).toBe(true);
    const game = step(pending(), { type: "apply_sangmu" });
    expect(() => step(game, { type: "apply_sangmu" })).toThrow();
    expect(game.military?.applications).toHaveLength(1);
    expect(() => step({ ...pending(), military: initialMilitary("jp_yokohama_hs") }, { type: "enlist" })).toThrow();
  });
  it("28세 강제 현역은 정확히 2시즌 기록·연봉·수상 없이 지나고 원구단으로 돌아온다", () => {
    let game = pending(28);
    const original = structuredClone(game);
    game = advance(game);
    expect(game.history.at(-1)).toMatchObject({ service: "active", salary: 0, rank: null, awards: [] });
    expect(game.history.at(-1)?.batting).toBeUndefined();
    expect(game.money).toBe(original.money);
    expect(() => step(game, { type: "train", attribute: "contact" })).toThrow();
    game = advance(game);
    expect(game).toMatchObject({ age: 29, phase: "preseason", trainingsLeft: 0 });
    game = advance(game);
    expect(game.history.filter(r => r.service === "active")).toHaveLength(2);
    game = advance(game);
    expect(game).toMatchObject({ age: 30, teamCode: original.teamCode, military: { status: "completed" } });
    expect(game.contracts[0].endSeason).toBe(original.contracts[0].endSeason + 2);
    expect(original.military?.status).toBe("pending");
  });
  it("면제·완료·일본·기존 커리어는 강제 입영 대상이 아니다", () => {
    for (const status of ["completed", "exempt", "not_required", "legacy"] as const) {
      const game = advance({ ...pending(28), military: { status, applications: [] } });
      expect(game.military?.status).toBe(status);
      expect(game.phase).toBe("allstar");
    }
  });
  it("상무에서는 2시즌 퓨처스 경기를 치르고 FA 없이 제대한다", () => {
    let game: GameState | undefined;
    for (let i = 0; i < 100; i++) {
      const result = step(pending(21, `sangmu-${i}`), { type: "apply_sangmu" });
      if (result.military?.status === "sangmu") { game = result; break; }
    }
    expect(game).toBeDefined();
    const team = game!.military!.returnTeam;
    expect(game).toMatchObject({ teamCode: "sangmu_phoenix", level: "futures" });
    for (let season = 0; season < 2; season++) {
      game = playToWrapUp(game!);
      expect(game.history.at(-1)).toMatchObject({ teamCode: "sangmu_phoenix", service: "sangmu", salary: 0 });
      expect(game.pendingDecision).toBeNull();
      expect(game.history.at(-1)?.batting?.first_half?.games).toBeGreaterThan(0);
      game = advance(game);
    }
    expect(game).toMatchObject({ teamCode: team, military: { status: "completed" } });
  });
  it("타자·선발·불펜의 개인 성적을 합격 확률에 반영한다", () => {
    for (const input of [BATTER, STARTER, RELIEVER]) {
      const low = playToWrapUp(fixedFirstTeamPlayer(input, "low", 45));
      const high = playToWrapUp(fixedFirstTeamPlayer(input, "high", 95));
      expect(sangmuChance(high)).toBeGreaterThan(sangmuChance(low));
      expect(sangmuChance(high)).toBeLessThanOrEqual(0.85);
      expect(sangmuChance(low)).toBeGreaterThanOrEqual(0.1);
    }
  });
  it("올림픽 동메달 이상/아시안 금메달만 면제하고 대회 난수·기록은 정규시즌과 분리한다", () => {
    const seen = new Set<string>();
    const base = advance(pending(24));
    for (const year of [2030, 2028]) for (let i = 0; i < 100; i++) {
      const game = structuredClone(base);
      game.seed = `medal-${i}`; game.year = year; game.injury = null;
      delete game.season.national;
      selectNational(game);
      expect(game.season).toMatchObject({ national: { status: "pending" } });
      const played = step(game, { type: "national_decision", participate: true });
      expect(step(game, { type: "national_decision", participate: true })).toEqual(played);
      const medal = played.season.national!.medal!;
      seen.add(`${year}:${medal}`);
      expect(played.military?.status).toBe(medal === "gold" || (year === 2028 && medal !== "none") ? "exempt" : "pending");
      expect(played.season.batting).toEqual(game.season.batting);
      expect(played.rngState).toBe(game.rngState);
      expect(() => step(played, { type: "national_decision", participate: true })).toThrow();
    }
    expect(seen.size).toBe(8);
  });
  it("거절·부상은 면제되지 않고 일본에는 한국 대표 차출이 없다", () => {
    const game = advance(pending()); game.year = 2028; game.injury = null;
    delete game.season.national; selectNational(game);
    expect(step(game, { type: "national_decision", participate: false }).military?.status).toBe("pending");
    const injured = structuredClone(game);
    injured.injury = { code: "minor", gamesLeft: 1 }; decideNational(injured, true);
    expect(injured.season.national?.status).toBe("injured");
    const japanese = structuredClone(game); japanese.player.school = "jp_yokohama_hs";
    delete japanese.season.national; selectNational(japanese);
    expect(japanese.season.national).toBeUndefined();
  });
  it("결산과 이적 처리가 끝난 뒤 다음 시즌 입영을 예약하고 선택한 구단으로 복귀한다", () => {
    let game = playToWrapUp(pending(27));
    game.pendingDecision = "transfer";
    expect(militaryDecisionDue(game)).toBe(false);
    game = step(game, { type: "transfer_decision", offer: null });
    expect(militaryDecisionDue(game)).toBe(true);
    expect(() => step(game, { type: "defer_military" })).toThrow();
    const contract = game.contracts.at(-1)!;
    const records = structuredClone(game.history);
    game = step(game, { type: "enlist" });
    expect(game).toMatchObject({ phase: "wrap_up", military: { status: "pending", planned: "active" } });
    expect(game.history).toEqual(records);
    game = step(game, { type: "defer_military" });
    game = step(game, { type: "advance" });
    expect(game).toMatchObject({ age: 28, phase: "preseason", military: { status: "active", returnTeam: contract.teamCode } });
  });
  it("대회 일정은 올림픽 2028/2032, 아시안게임 2030/2034이며 경기를 저장하고 결과를 한 번 확인한다", () => {
    const base = advance(pending());
    for (const year of [2026, 2027, 2029, 2031, 2033]) {
      const game = structuredClone(base); game.year = year;
      delete game.season.national; selectNational(game);
      expect(game.season.national).toBeUndefined();
    }
    for (const year of [2028, 2030, 2032, 2034]) {
      const game = structuredClone(base); game.year = year; game.injury = null;
      delete game.season.national; selectNational(game);
      const played = step(game, { type: "national_decision", participate: true });
      expect(played.season.national?.competition).toBe(year % 4 === 0 ? "olympics" : "asian_games");
      expect(played.season.national?.games).toHaveLength(4);
      expect(played.season.national?.reviewed).toBe(false);
      expect(() => step(played, { type: "advance" })).toThrow();
      const parsed = parseSave(JSON.stringify(createSave(BATTER, [{ type: "national_decision", participate: true }], played)));
      expect(parsed.ok).toBe(true);
      if (parsed.ok) expect(parsed.save.state.season.national).toEqual(played.season.national);
      const confirmed = step(played, { type: "national_acknowledge" });
      expect(confirmed.season.national?.reviewed).toBe(true);
      expect(() => step(confirmed, { type: "national_acknowledge" })).toThrow();
    }
  });
  it("v19의 아직 뛰지 않은 2026 초대는 철회하고 이미 치른 대회는 보존한다", () => {
    const game = advance(pending());
    game.season.national = { competition: "asian_games", status: "pending", score: 90 };
    const old = createSave(BATTER, [], game);
    const migrated = parseSave(JSON.stringify({ ...old, saveVersion: 19 }));
    expect(migrated.ok).toBe(true);
    if (migrated.ok) expect(migrated.save.state.season.national).toBeUndefined();
    game.season.national = { competition: "asian_games", status: "played", score: 90, medal: "gold" };
    const played = parseSave(JSON.stringify({ ...createSave(BATTER, [], game), saveVersion: 19 }));
    expect(played.ok).toBe(true);
    if (played.ok) expect(played.save.state.season.national).toEqual(game.season.national);
  });
  it("복무와 행동을 저장하고 옛 28세 커리어에는 소급 입영하지 않는다", () => {
    const game = step(pending(), { type: "enlist" });
    const parsed = parseSave(JSON.stringify(createSave(BATTER, [{ type: "enlist" }], game)));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.save.state).toEqual(game);
    const old = createSave(BATTER, [], pending(30));
    delete old.state.military;
    const migrated = parseSave(JSON.stringify({ ...old, saveVersion: 18 }));
    expect(migrated.ok).toBe(true);
    if (migrated.ok) expect(migrated.save.state.military?.status).toBe("legacy");
  });
});
