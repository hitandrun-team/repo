import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createGame, DELIVERIES } from "@/engine";
import { createMatchBuffers, drawMatchActors, MATCH_CONTACT, MATCH_FRAMES, matchBall, matchBatterPose, matchFrameAt, matchPose } from "@/lib/character/match";
import { BATTER, STARTER } from "../engine/helpers";

describe("경기 진행 삽화", () => {
  it("48장 뒤 반복하고 모든 투구폼이 같은 타석 도착 시점에 공을 보낸다", () => {
    expect(matchFrameAt(0)).toBe(0);
    expect(matchFrameAt(3200)).toBe(0);
    expect(matchFrameAt(-1)).toBe(0);
    const contact = matchBall(createGame("scene", BATTER).player, MATCH_CONTACT);
    for (const delivery of DELIVERIES) {
      const { player } = createGame("scene", { ...STARTER, gear: { ...STARTER.gear, pitcher: { ...STARTER.gear.pitcher, delivery } } });
      expect(matchBall(player, MATCH_CONTACT)).toEqual(contact);
      expect(matchPose(delivery, 0)).toEqual(matchPose(delivery, MATCH_FRAMES - 1));
      for (let frame = 0; frame < MATCH_FRAMES; frame++) {
        const ball = matchBall(player, frame);
        if (ball) expect(ball.every(Number.isFinite)).toBe(true);
      }
      expect(matchBall(player, MATCH_FRAMES - 1)).toBeNull();
    }
  });

  it("선택한 외형과 투구폼을 반영하고 선수·시드·경기 기록을 바꾸지 않는다", () => {
    for (const input of [BATTER, STARTER]) {
      const game = createGame("scene", input), before = JSON.stringify(game);
      const picture = [...drawMatchActors(createMatchBuffers(), game.player, 16).data];
      expect(picture.some(Boolean)).toBe(true);
      expect([...drawMatchActors(createMatchBuffers(), game.player, 16).data]).toEqual(picture);
      const changed = { ...game.player, look: { ...game.player.look, skin: 4, uniform: 3 } };
      expect([...drawMatchActors(createMatchBuffers(), changed, 16).data]).not.toEqual(picture);
      expect(JSON.stringify(game)).toBe(before);
    }
    expect(matchPose("overhand", 16)).not.toEqual(matchPose("underhand", 16));
  });

  it("투수 장면은 모든 투구폼에서 늦은 헛스윙과 포수 쪽 직진 공을 쓰고, 타자는 타구를 만든다", () => {
    const batter=createGame("scene",BATTER).player;
    const contact=matchBall(batter,MATCH_CONTACT)!;
    expect(matchBall(batter,MATCH_CONTACT+1)![0]).toBeGreaterThan(contact[0]);
    expect(matchBatterPose(batter,MATCH_CONTACT)).toEqual(matchPose("batter",MATCH_CONTACT));
    for(const delivery of DELIVERIES) {
      const pitcher=createGame("scene",{...STARTER,gear:{...STARTER.gear,pitcher:{...STARTER.gear.pitcher,delivery}}}).player;
      const before=JSON.stringify(pitcher);
      expect(matchBatterPose(pitcher,MATCH_CONTACT)).not.toEqual(matchPose("batter",MATCH_CONTACT));
      expect(matchBall(pitcher,MATCH_CONTACT+1)![0]).toBeLessThan(contact[0]);
      expect(matchBall(pitcher,MATCH_CONTACT+2)![0]).toBeLessThan(matchBall(pitcher,MATCH_CONTACT+1)![0]);
      expect(matchBall(pitcher,MATCH_FRAMES-1)).toBeNull();
      expect(JSON.stringify(pitcher)).toBe(before);
    }
  });

  it("MCP 검증을 통과한 구장과 pixelfx 시트가 실제 이미지 크기로 배포된다", () => {
    for (const [name, size] of [["stadium", [256, 112]], ["ball", [128, 16]]] as const) {
      const png = readFileSync(`public/fx/match/${name}.png`);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(size);
    }
    const report = JSON.parse(readFileSync("art/match/report.json", "utf8"));
    expect(report.background.validation.ok).toBe(true);
    expect(report.background.validation.errors).toEqual([]);
    expect(readFileSync("art/match/stadium.aseprite").length).toBeGreaterThan(128);
  });
});
