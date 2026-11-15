import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createGame, step } from "@/engine";
import { DEFAULT_LOOK, DEFAULT_GEAR } from "@/content/appearance";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import { selectNational } from "@/engine/season/military";
import { nationalPlayback } from "@/lib/nationalPlayback";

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
describe("대표팀 경기 균형과 공개 순서", () => {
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
