import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALL_PRO_TEAMS, JAPAN_CONFERENCES, JAPAN_FARM_GROUPS, JAPAN_FARM_ONLY_TEAMS, JAPAN_TEAMS, SCHOOLS, TAIWAN_TEAMS, japanConferenceOf } from "@/content/teams";
import { JAPAN_SCHOOLS, JAPAN_SCHOOLS_SOURCE, findJapanSchool } from "@/content/japanSchools";
import { createCareer, rankGroup, seriesWinner, step, type CreationInput } from "@/engine";
import { validateCreationInput } from "@/engine/player/createPlayer";
import { createRng } from "@/engine/rng/rng";
import { newSeasonProgress } from "@/engine/season/seasonSimulator";
import { newStandings, postseasonCut, rankOf } from "@/engine/season/standings";
import { createSave, parseSave } from "@/storage/saveFile";
import { BATTER, STARTER, RELIEVER, advance, fixedFirstTeamPlayer, playToWrapUp } from "./helpers";

function japan(seed: number, level: "first_team" | "futures" = "first_team") {
  const game = fixedFirstTeamPlayer(BATTER, `japan-${seed}`, 90);
  game.teamCode = seed % 2 ? "tokyo_giants" : "fukuoka_hawks";
  game.level = level;
  game.contracts = [{ type:"rookie", teamCode:game.teamCode, startSeason:1, endSeason:1, salary:3000 }];
  const rng = createRng(seed + 700);
  game.season = newSeasonProgress(rng, "NPB", level);
  game.rngState = rng.state;
  return game;
}

describe("일본 리그 기반", () => {
  it("1군은 센트럴·퍼시픽 각 6팀, 대만은 6팀이며 팜 전용 구단은 일반 후보가 아니다", () => {
    expect(JAPAN_CONFERENCES.CL).toHaveLength(6);
    expect(JAPAN_CONFERENCES.PL).toHaveLength(6);
    expect(new Set(Object.values(JAPAN_CONFERENCES).flat())).toEqual(new Set(JAPAN_TEAMS.map(t=>t.code)));
    expect(TAIWAN_TEAMS).toHaveLength(6);
    expect(ALL_PRO_TEAMS).toHaveLength(42);
    for(const team of JAPAN_FARM_ONLY_TEAMS) expect(ALL_PRO_TEAMS).not.toContain(team);
  });

  it("새 1군·2군 표는 소속 조 안에서 순위를 매긴다", () => {
    const first = newStandings(createRng(1), "NPB");
    for(const row of first) { row.wins = row.group === "PL" ? 100 : 10; row.losses = 144-row.wins; }
    expect(rankGroup(first,"tokyo_giants")).toHaveLength(6);
    expect(rankOf(first,"tokyo_giants")).toBe(1);
    expect(postseasonCut("tokyo_giants",first)).toBe(3);
    const farm = newStandings(createRng(1),"NPB","futures");
    expect(farm).toHaveLength(14);
    expect(Object.values(JAPAN_FARM_GROUPS).map(codes=>codes.length)).toEqual([5,5,4]);
    expect(rankGroup(farm,"niigata_albirex")).toHaveLength(5);
    expect(rankGroup(farm,"shizuoka_hayate")).toHaveLength(5);
    expect(rankGroup(farm,"fukuoka_hawks")).toHaveLength(4);
  });

  it("14팀 팜 시즌은 144경기·전체 승패·내 팀 기록이 맞고 저장된다", () => {
    const game = playToWrapUp(japan(2,"futures"));
    for(const row of game.season.standings) expect(row.wins+row.losses).toBe(144);
    expect(game.season.standings.reduce((sum,row)=>sum+row.wins-row.losses,0)).toBe(0);
    expect(game.season.standings.find(row=>row.teamCode===game.teamCode)).toMatchObject(game.season.team);
    expect(game.history[0].postseason).toBe(false);
    expect(parseSave(JSON.stringify(createSave(BATTER,[],game))).ok).toBe(true);
  });

  it("양 리그 상위 3팀이 CS를 거쳐 서로 일본시리즈에서 만난다", () => {
    const seasons = Array.from({length:24},(_,i)=>playToWrapUp(japan(i)).history[0]);
    expect(seasons.some(s=>s.postseason)).toBe(true);
    for(const season of seasons) {
      expect(season.rank).toBeLessThanOrEqual(6);
      expect(season.postseason).toBe((season.rank??99)<=3);
      if(!season.postseason) { expect(season.bracket).toEqual([]); continue; }
      const [clFirst,plFirst,clFinal,plFinal,final]=season.bracket;
      expect(season.bracket.map(s=>s.stage)).toEqual(["npb_first","npb_first","npb_final","npb_final","japan_series"]);
      expect(japanConferenceOf(clFirst.high)).toBe("CL");
      expect(japanConferenceOf(plFirst.high)).toBe("PL");
      expect(clFinal.low).toBe(seriesWinner(clFirst));
      expect(plFinal.low).toBe(seriesWinner(plFirst));
      expect(new Set([final.high,final.low])).toEqual(new Set([seriesWinner(clFinal),seriesWinner(plFinal)]));
      expect(japanConferenceOf(final.high)).not.toBe(japanConferenceOf(final.low));
      expect(Math.max(clFirst.highWins,clFirst.lowWins)).toBe(2);
      expect(season.champion).toBe(seriesWinner(final)===season.teamCode);
    }
  });

  it("v17 일본 통합 순위표와 5위 진출 규칙은 보존하고 다음 시즌에 새 편성을 적용한다", () => {
    const old = japan(4);
    old.season.standings.forEach(row=>{delete row.group;});
    const raw = {...createSave(BATTER,[],old),saveVersion:17};
    const restored=parseSave(JSON.stringify(raw));
    expect(restored.ok).toBe(true);
    if(!restored.ok)return;
    expect(restored.save.saveVersion).toBe(21);
    expect(restored.save.state.season.standings).toEqual(old.season.standings);
    expect(rankGroup(old.season.standings,old.teamCode)).toHaveLength(12);
    expect(postseasonCut(old.teamCode,old.season.standings)).toBe(5);
    const wrapped=playToWrapUp(restored.save.state);
    expect(wrapped.history[0].postseason).toBe((wrapped.history[0].rank??99)<=5);
    const next=advance(wrapped);
    expect(next.season.standings.every(row=>row.group!==undefined)).toBe(true);
    expect(rankGroup(next.season.standings,next.teamCode)).toHaveLength(6);
  });

  it("구단·소속 조 변조나 14팀 팜의 조 누락을 거절한다", () => {
    const game=japan(3,"futures");
    for(const corrupt of ["group","team","missing"]){
      const bad=structuredClone(game);
      if(corrupt==="group")bad.season.standings[0].group="CL";
      if(corrupt==="team")bad.season.standings[0].teamCode="unknown_jp";
      if(corrupt==="missing")bad.season.standings.forEach(row=>{delete row.group;});
      expect(parseSave(JSON.stringify(createSave(BATTER,[],bad))).ok).toBe(false);
    }
  });

  it("고시엔 대표 49교와 원형 엠블럼을 준비하고 한국 학교 목록과 구분한다", () => {
    expect(JAPAN_SCHOOLS).toHaveLength(49);
    expect(new Set(JAPAN_SCHOOLS.map(s=>s.code)).size).toBe(49);
    expect(new Set(JAPAN_SCHOOLS.map(s=>s.region)).size).toBe(49);
    expect(JAPAN_SCHOOLS_SOURCE).toContain("jhbf.or.jp/sensyuken/2026/team");
    expect(SCHOOLS).toHaveLength(12);
    for(const school of JAPAN_SCHOOLS) {
      expect(school.koshienYear).toBe(2026);
      expect(findJapanSchool(school.code)).toBe(school);
      expect(SCHOOLS.some(s=>s.code===school.code)).toBe(false);
      expect(existsSync(`public/teams/${school.code}.png`)).toBe(true);
    }
    const input={...BATTER,school:JAPAN_SCHOOLS[0].code};
    expect(validateCreationInput(input)).toEqual([]);
    const save=createSave(input,[],createCareer("japan-school",input));
    expect(parseSave(JSON.stringify(save)).ok).toBe(true);
  });

  it.each([BATTER,STARTER,RELIEVER])("일본 학교의 $position 선수가 고시엔·일본 드래프트·프로 첫 시즌으로 이어진다", (base:CreationInput) => {
    const input={...base,school:"jp_sendai_ikuei_hs"},seed=`jp-school-${base.position}`;
    const actions:Parameters<typeof step>[1][]=[];
    const graduate=playToWrapUp(createCareer(seed,input),actions);
    expect(graduate.history).toEqual([]);
    expect(graduate.highSchool?.tournaments.map(t=>t.code)).toEqual(["senbatsu","summer_koshien"]);
    for(const record of graduate.highSchool!.tournaments) for(const opponent of record.opponents) expect(findJapanSchool(opponent)).toBeDefined();
    expect(JAPAN_TEAMS.some(t=>t.code===graduate.highSchool?.draft?.teamCode)).toBe(true);
    expect(graduate.highSchool!.draft!.pick).toBeLessThanOrEqual(12);
    expect(actions.reduce((game,action)=>step(game,action),createCareer(seed,input))).toEqual(graduate);
    const saved=parseSave(JSON.stringify(createSave(input,actions,graduate)));
    expect(saved.ok).toBe(true);
    if(!saved.ok)return;
    const pro=step(saved.save.state,{type:"advance"});
    expect(pro.seasonNo).toBe(1);
    expect(pro.player.school).toBe(input.school);
    expect(JAPAN_TEAMS.some(t=>t.code===pro.teamCode)).toBe(true);
    expect(pro.season.standings).toHaveLength(pro.level==="futures"?14:12);
    expect(pro.season.standings.every(row=>row.group)).toBe(true);
    expect(parseSave(JSON.stringify(createSave(input,[...actions,{type:"advance"}],pro))).ok).toBe(true);
  });
});
