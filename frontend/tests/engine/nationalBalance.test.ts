import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createGame, step, type GameState } from "@/engine";
import { DEFAULT_LOOK, DEFAULT_GEAR } from "@/content/appearance";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import type { BattingLine, PitchingLine } from "@/engine/model/types";
import { selectNational } from "@/engine/season/military";
import { nationalPlayback } from "@/lib/nationalPlayback";
import { createSave, parseSave } from "@/storage/saveFile";

// 엘리트 반시즌 기록. 국대 기준(OVR + 반시즌 WAR × 역할 가중치 ≥ 100)을 여유 있게 넘는다.
function eliteBatting(): BattingLine {
  return { ...emptyBattingLine(), games: 60, pa: 250, ab: 220, hits: 66, doubles: 14, triples: 1, hr: 12, rbi: 50, runs: 40, sb: 8, bb: 22, so: 45, chances: 200, errors: 4, greatPlays: 14 };
}
function elitePitching(role: "SP" | "RP"): PitchingLine {
  return role === "SP"
    ? { ...emptyPitchingLine(), games: 18, gs: 18, outs: 360, runsAllowed: 35, er: 32, hitsAllowed: 95, hrAllowed: 8, bbAllowed: 28, so: 130, wins: 11, losses: 4, qs: 14, cg: 1, bf: 470 }
    : { ...emptyPitchingLine(), games: 40, gs: 0, outs: 120, runsAllowed: 9, er: 8, hitsAllowed: 28, hrAllowed: 2, bbAllowed: 12, so: 55, saves: 22, holds: 5, wins: 4, losses: 2, bf: 160 };
}

// 1군 선수 하나를 올스타 브레이크 시점으로 만들어 국대 선발까지 돌린다.
// stats "elite"면 엘리트 기록을, "none"이면 출전은 했지만 활약이 없는(대체 수준) 기록을 넣는다.
function fixture(role: "batter" | "SP" | "RP", seed: string, year: number, opts: { rating?: number; stats?: "elite" | "none" } = {}) {
  const rating = opts.rating ?? 85;
  const stats = opts.stats ?? "elite";
  const common = { name: "대표팀확인", throws: "right", bats: "right", school: "duksu_hs", look: DEFAULT_LOOK, gear: DEFAULT_GEAR } as const;
  const game = createGame(seed, role === "batter" ? { ...common, playerType: "batter", position: "SS", archetype: "contact" } : { ...common, playerType: "pitcher", position: role, archetype: "fastball" });
  game.year = year; game.phase = "allstar"; game.ovr = rating; game.level = "first_team";
  for (const key of Object.keys(game.player.attributes) as (keyof typeof game.player.attributes)[]) game.player.attributes[key] = rating;
  if (role === "batter") game.season.batting = { first_half: stats === "elite" ? eliteBatting() : { ...emptyBattingLine(), games: 60 } };
  else game.season.pitching = { first_half: stats === "elite" ? elitePitching(role) : { ...emptyPitchingLine(), games: 20 } };
  selectNational(game);
  return game;
}
function reselect(game: GameState) {
  delete game.season.national;
  selectNational(game);
}
describe("대표팀 선발 기준과 경기 균형", () => {
  it("엘리트 1군 선수는 타자·선발·불펜 모두 대회 연도에 차출된다", () => {
    for (const role of ["batter", "SP", "RP"] as const) {
      const game = fixture(role, `elite-${role}`, 2028);
      expect(game.season.national?.status).toBe("pending");
      expect(game.season.national!.score).toBeGreaterThanOrEqual(100);
    }
  });

  it("출전만 하고 활약이 없으면 OVR이 높고 나이·레벨이 어려도 미선발된다", () => {
    for (const role of ["batter", "SP", "RP"] as const) for (const age of [19, 24, 30]) {
      const game = fixture(role, `noperf-${role}-${age}`, 2028, { rating: 85, stats: "none" });
      game.age = age;
      reselect(game);
      expect(game.season.national?.status).toBe("unselected");
      expect(game.season.national!.score).toBeLessThan(100);
    }
  });

  it("차출은 일정·국적·복무·레벨·출전·부상 조건을 지키며 기존 대회 결과를 덮어쓰지 않는다", () => {
    for (const year of [2027, 2028, 2029, 2030]) {
      const game = fixture("batter", "schedule", year);
      expect(game.season.national?.status).toBe(year % 2 === 0 ? "pending" : undefined);
    }
    const base = fixture("batter", "excluded", 2028);
    // 시즌0·타국적·복무 중에는 선발 판정 자체를 하지 않는다 (national이 생기지 않는다)
    for (const change of [
      (game: typeof base) => { game.player.school = "jp_yokohama_hs"; },
      (game: typeof base) => { game.military!.status = "active"; },
      (game: typeof base) => { game.military!.status = "sangmu"; },
      (game: typeof base) => { game.seasonNo = 0; },
    ]) {
      const game = structuredClone(base); change(game); reselect(game);
      expect(game.season.national).toBeUndefined();
    }
    // 1군이 아니면(퓨처스) 선발 대상이 아니다
    const futures = structuredClone(base); futures.level = "futures"; reselect(futures);
    expect(futures.season.national?.status).toBe("unselected");
    // 부상 중이면 선발되어도 참가하지 못한다
    const injured = structuredClone(base);
    injured.injury = { code: "minor", gamesLeft: 2 }; reselect(injured);
    expect(injured.season.national?.status).toBe("injured");
    // 출전 기록이 없으면 미선발
    const idle = structuredClone(base);
    idle.season.batting = {}; reselect(idle);
    expect(idle.season.national?.status).toBe("unselected");
    // 이미 치른 대회 결과는 다시 선발해도 그대로 둔다
    const played = step(base, { type: "national_decision", participate: true });
    const record = structuredClone(played.season.national); selectNational(played);
    expect(played.season.national).toEqual(record);
  });

  it("대표 선수는 메달 조건으로 병역이 면제되고 대표전과 면제 결과를 저장한다", () => {
    const medals = new Set<string>();
    for (const role of ["batter", "SP", "RP"] as const) for (let seed = 0; seed < 64; seed++) {
      const before = fixture(role, `medal-${seed}`, 2028);
      expect(before.military?.status).toBe("pending");
      const game = step(before, { type: "national_decision", participate: true });
      const record = game.season.national!;
      medals.add(record.medal!);
      expect(record.games).toHaveLength(4);
      expect(game.military?.status).toBe(record.medal === "none" ? "pending" : "exempt");
      expect(game.rngState).toBe(before.rngState);
      expect(game.money).toBe(before.money);
      expect(game.contracts).toEqual(before.contracts);
      expect(game.season.batting).toEqual(before.season.batting);
      expect(game.season.pitching).toEqual(before.season.pitching);
      if (seed === 0) {
        const input = { ...game.player, school: game.player.school, look: DEFAULT_LOOK, gear: DEFAULT_GEAR };
        const saved = parseSave(JSON.stringify(createSave(input, [], game)));
        expect(saved.ok).toBe(true);
        if (saved.ok) {
          expect(saved.save.state.season.national).toEqual(record);
          expect(saved.save.state.military).toEqual(game.military);
        }
      }
    }
    expect(medals).toEqual(new Set(["gold", "silver", "bronze", "none"]));
  });

  it("올림픽의 타자·선발·불펜 결과는 고정 해시와 완전히 같다", () => {
    const hashes = {
      batter: "311592cbf570decfef9beef9d6b23cea51a6bbee92979c45e0c8ce013b7fe56c",
      SP: "50a1016c48835d181da370a8db8bbc7d277c975aab1a3579d50c3ea7f5256b97",
      RP: "832241b39315374d15dbc5e7b71953ff2ae3f2eefdcb0ee17f0aad93080c3f67",
    };
    for (const role of ["batter", "SP", "RP"] as const) {
      const game = step(fixture(role, `olympic-stable-${role}`, 2028), { type: "national_decision", participate: true });
      expect(createHash("sha256").update(JSON.stringify(game.season.national)).digest("hex")).toBe(hashes[role]);
    }
  });
  it("아시안게임은 모든 역할의 표본에서 우승률을 충족하고 저장 경기와 메달이 일치한다", () => {
    for (const role of ["batter", "SP", "RP"] as const) {
      let gold = 0;
      for (let i = 0; i < 256; i++) {
        const before = fixture(role, `asian-balance-${i}`, 2030);
        const game = step(before, { type: "national_decision", participate: true });
        const record = game.season.national!;
        if (record.medal === "gold") gold++;
        expect(record.medal === "gold").toBe(record.games![2].won && record.games![3].won);
        expect(game.rngState).toBe(before.rngState);
        expect(game.season.batting).toEqual(before.season.batting);
        expect(game.season.pitching).toEqual(before.season.pitching);
      }
      expect(gold / 256).toBeGreaterThanOrEqual(0.65);
    }
  });
  it("승패는 경기 연출 후에 공개하고 메달은 모든 경기 뒤에 공개한다", () => {
    for (let game = 0; game < 4; game++) {
      expect(nationalPlayback(game * 3, 4)).toMatchObject({ index: game, phase: "entrance", shown: game });
      expect(nationalPlayback(game * 3 + 1, 4)).toMatchObject({ phase: "playing", shown: game });
      expect(nationalPlayback(game * 3 + 2, 4)).toMatchObject({ phase: "result", shown: game + 1 });
    }
    expect(nationalPlayback(12, 4).phase).toBe("medal");
    expect(nationalPlayback(13, 4).phase).toBe("done");
    expect(nationalPlayback(10, 4).duration).toBeGreaterThan(nationalPlayback(1, 4).duration);
  });
});
