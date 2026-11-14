import { describe, expect, it } from "vitest";
import { createGame } from "@/engine";
import { emptyBattingLine, emptyPitchingLine } from "@/engine/model/lines";
import { allStarFanReactions } from "@/lib/allStarFans";
import { BATTER, STARTER } from "../engine/helpers";

describe("올스타 가상 팬 반응", () => {
  it("같은 출전 기록이면 같은 세 반응을 만들고 선수 상태·난수를 바꾸지 않는다", () => {
    const game=createGame("fans",BATTER);
    game.season.allStar={ovr:90,popularity:80,score:87,selection:"starter",status:"played",batting:{...emptyBattingLine(),games:1,pa:2,ab:2,hits:1,hr:1}};
    const snapshot=JSON.stringify(game),reactions=allStarFanReactions(game);
    expect(reactions).toHaveLength(3);
    expect(new Set(reactions.map(r=>r.author)).size).toBe(3);
    expect(reactions[0].text).toContain("홈런");
    expect(allStarFanReactions(game)).toEqual(reactions);
    expect(JSON.stringify(game)).toBe(snapshot);
  });

  it("실점·무삼진 등판을 무실점·탈삼진으로 칭찬하지 않는다", () => {
    const game=createGame("fans",STARTER);
    game.season.allStar={ovr:90,popularity:80,score:87,selection:"reserve",status:"played",pitching:{...emptyPitchingLine(),games:1,outs:0,runsAllowed:4,er:4}};
    const text=allStarFanReactions(game).map(r=>r.text).join(" ");
    expect(text).not.toMatch(/무실점|삼진을 잡|삼진을 만든/);
    expect(text).toContain("추천 선수");
  });

  it("미선정·참가 사양은 출전 반응을 만들지 않는다", () => {
    const game=createGame("fans",BATTER);
    expect(allStarFanReactions(game)).toEqual([]);
    game.season.allStar={ovr:90,popularity:80,score:87,selection:"starter",status:"declined"};
    expect(allStarFanReactions(game)).toEqual([]);
  });
});
