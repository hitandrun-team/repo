import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createGame, step, type GameState } from "@/engine";
import { DEFAULT_LOOK, DEFAULT_GEAR } from "@/content/appearance";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import { selectNational } from "@/engine/season/military";
import { nationalPlayback } from "@/lib/nationalPlayback";
import { createSave, parseSave } from "@/storage/saveFile";
import { BATTER, STARTER, RELIEVER, advance } from "./helpers";

function fixture(role: "batter" | "SP" | "RP", seed: string, year: number, rating = 85) {
  const common = { name: "대표팀확인", throws: "right", bats: "right", school: "duksu_hs", look: DEFAULT_LOOK, gear: DEFAULT_GEAR } as const;
  const game = createGame(seed, role === "batter" ? { ...common, playerType: "batter", position: "SS", archetype: "contact" } : { ...common, playerType: "pitcher", position: role, archetype: "fastball" });
  game.year = year; game.phase = "allstar"; game.ovr = rating; game.level = "first_team";
  for (const key of Object.keys(game.player.attributes) as (keyof typeof game.player.attributes)[]) game.player.attributes[key] = rating;
  if (role === "batter") game.season.batting = { first_half: { ...emptyBattingLine(), games: 60 } };
  else game.season.pitching = { first_half: { ...emptyPitchingLine(), games: 20 } };
  selectNational(game);
  return game;
}
function reselect(game: GameState) {
  delete game.season.national;
  selectNational(game);
}
describe("대표팀 경기 균형과 공개 순서", () => {
  it("2028년 전반기 진행에서 어린 퓨처스 선수의 실제 차출 단계로 연결한다", () => {
    for (const input of [BATTER, STARTER, RELIEVER]) {
      let invitations = 0;
      for (let seed = 0; seed < 8; seed++) {
        const game = createGame(`young-live-${seed}`, input);
        game.year = 2028; game.age = 20; game.seasonNo = 3;
        expect(game.level).toBe("futures");
        const allstar = advance(game);
        expect(allstar.phase).toBe("allstar");
        expect(allstar.season.national?.status).toBe(allstar.injury ? "injured" : "pending");
        if (allstar.season.national?.status === "pending") invitations++;
      }
      expect(invitations).toBeGreaterThan(0);
    }
  });

  it("2028년 만18~20세 미필 유망주는 성적이 낮고 퓨처스에 있어도 차출한다", () => {
    for (const role of ["batter", "SP", "RP"] as const) for (const age of [18, 19, 20, 21]) for (const level of ["first_team", "futures"] as const) {
      const game = fixture(role, `young-${role}-${age}-${level}`, 2028, 45);
      game.age = age; game.level = level;
      const before = structuredClone(game);
      reselect(game);
      expect(game.season.national?.status).toBe(age <= 20 ? "pending" : "unselected");
      expect(game.rngState).toBe(before.rngState);
      expect(game.season.batting).toEqual(before.season.batting);
      expect(game.season.pitching).toEqual(before.season.pitching);
    }
  });

  it("유망주 차출도 일정·국적·복무·부상·출전 조건을 지키며 기존 대회 결과를 덮어쓰지 않는다", () => {
    for (const year of [2027, 2028, 2029, 2030]) {
      const game = fixture("batter", "young-schedule", year, 45);
      expect(game.season.national?.status).toBe(year % 2 === 0 ? "pending" : undefined);
    }
    const base = fixture("batter", "young-excluded", 2028, 45);
    for (const change of [
      (game: typeof base) => { game.player.school = "jp_yokohama_hs"; },
      (game: typeof base) => { game.military!.status = "active"; },
      (game: typeof base) => { game.military!.status = "sangmu"; },
      (game: typeof base) => { game.seasonNo = 0; },
    ]) {
      const game = structuredClone(base); change(game); reselect(game);
      expect(game.season.national).toBeUndefined();
    }
    const injured = structuredClone(base);
    injured.injury = { code: "minor", gamesLeft: 2 }; reselect(injured);
    expect(injured.season.national?.status).toBe("injured");
    const idle = structuredClone(base);
    idle.season.batting = {}; reselect(idle);
    expect(idle.season.national?.status).toBe("unselected");
    for (const status of ["completed", "exempt", "legacy", "not_required"] as const) {
      const game = structuredClone(base); game.military!.status = status; reselect(game);
      expect(game.season.national?.status).toBe("unselected");
    }
    const played = step(base, { type: "national_decision", participate: true });
    const record = structuredClone(played.season.national); selectNational(played);
    expect(played.season.national).toEqual(record);
  });

  it("어린 대표 선수도 기존 메달 조건으로 면제되고 대표전과 면제 결과를 저장한다", () => {
    const medals = new Set<string>();
    for (const role of ["batter", "SP", "RP"] as const) for (let seed = 0; seed < 64; seed++) {
      const before = fixture(role, `young-medal-${seed}`, 2028, 45);
      before.level = "futures";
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

  it("올림픽의 타자·선발·불펜 결과는 0.30.0과 완전히 같다", () => {
    const hashes = { batter: "d452e40f6d52c93183f59c66f3f1b4f76fa97a597e6a94805382cdbfe88c1f48", SP: "caba1e718f01a951396dcea3f3a10f3639928dce433bd338554c254e98017e23", RP: "4d1a45a0c94bc251f7bbf79a7ca82ff006636aef4289b04523b17ffb33c4fdcb" };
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
