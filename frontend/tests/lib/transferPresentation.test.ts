import { describe, expect, it } from "vitest";
import { createGame, type SeasonRecord } from "@/engine";
import { transferIntro } from "@/lib/transferPresentation";
import { careerJourney } from "@/lib/careerJourney";
import { BATTER } from "../engine/helpers";

function japaneseRookie() {
  const game = createGame("transfer-intro", {...BATTER,school:"jp_sendai_ikuei_hs"});
  game.teamCode = "saitama_lions"; game.age = 19;
  game.transferOffers = [];
  return game;
}
function record(teamCode: string, seasonNo: number): SeasonRecord {
  return {teamCode,seasonNo,year:2025+seasonNo,age:17+seasonNo,level:"first_team",ovrEnd:70,team:{wins:72,losses:72},postseason:false,champion:false,bracket:[],rank:5,salary:3000,injuries:[],gamesMissed:0,awards:[],items:[]};
}

describe("이적 제안 안내", () => {
  it("19세 일본 선수의 외부 제안이 없으면 재계약만 안내한다", () => {
    const game=japaneseRookie(),before=JSON.stringify(game);
    const intro=transferIntro(game,true);
    expect(intro.title).toBe("재계약 제안");
    expect(intro.description).toContain("현재 구단");
    expect(JSON.stringify(intro)).not.toMatch(/복귀|돌아오|다른 구단/);
    expect(JSON.stringify(game)).toBe(before);
  });

  it("일본 선수의 한국 첫 입단과 같은 리그 이동을 국내 복귀라 하지 않는다", () => {
    const game=japaneseRookie();
    game.transferOffers=[{teamCode:"seoul_twins",years:1,salary:3000}];
    expect(JSON.stringify(transferIntro(game,true))).not.toMatch(/복귀|돌아오/);
    game.transferOffers=[{teamCode:"tokyo_giants",years:1,salary:3000}];
    expect(transferIntro(game,true).description).toContain("같은 리그");
  });

  it("출신 국가라도 프로 이력이 없는 리그에는 복귀라 하지 않는다", () => {
    const game=japaneseRookie();game.teamCode="seoul_twins";
    game.transferOffers=[{teamCode:"tokyo_giants",years:1,salary:3000}];
    expect(JSON.stringify(transferIntro(game,true))).not.toMatch(/복귀|돌아오/);
    game.history=[record("tokyo_giants",1),record("seoul_twins",2)];game.seasonNo=2;
    expect(transferIntro(game,true).title).toBe("FA 일본 리그 복귀 제안");
  });

  it("계약 유지와 트레이드에는 해당 선택만 안내한다", () => {
    const game=japaneseRookie();
    expect(transferIntro(game,false).title).toBe("계약 안내");
    game.transferOffers=[{teamCode:"tokyo_giants",years:1,salary:3000,trade:true}];
    expect(transferIntro(game,false).title).toBe("트레이드 협의");
  });

  it("커리어 이정표에서도 첫 한국 이동과 일본 복귀를 구분한다", () => {
    const game=japaneseRookie();game.history=[record("tokyo_giants",1),record("seoul_twins",2),record("osaka_tigers",3)];
    const stints=careerJourney(game);
    expect(stints[1].milestones[0].text).not.toContain("복귀");
    expect(stints[2].milestones[0].text).toBe("일본 리그 복귀");
  });
});
