import { describe, expect, it } from "vitest";
import { findAward } from "@/content/awards";
import { findTournament } from "@/content/highSchool";
import { NEWS } from "@/content/news";
import { PRO_TEAMS, SCHOOLS, findTeam } from "@/content/teams";
import { createGame } from "@/engine";
import { careerTiles, gameTiles } from "@/lib/homeStats";
import { leagueNews, todayKey } from "@/lib/leagueNews";
import { regularBatting } from "@/lib/stats";
import { BATTER, RELIEVER, playCareer } from "../engine/helpers";

describe("오늘의 리그 소식", () => {
  it("같은 날에는 같은 소식, 다른 날에는 다른 소식이 나온다", () => {
    expect(leagueNews("2026-11-09")).toEqual(leagueNews("2026-11-09"));
    expect(leagueNews("2026-11-09")).not.toEqual(leagueNews("2026-11-10"));
    expect(leagueNews("2026-11-09", 3)).toHaveLength(3);
  });

  it("구단·학교·상·대회는 게임에 있는 것만 쓰고, 이적은 다른 구단으로 간다", () => {
    for (let day = 1; day <= 30; day++) {
      for (const news of leagueNews(`2026-12-${String(day).padStart(2, "0")}`, 12)) {
        switch (news.kind) {
          case "transfer":
            expect(findTeam(news.from)).toBeDefined();
            expect(findTeam(news.to)).toBeDefined();
            expect(news.to).not.toBe(news.from);
            break;
          case "award":
            expect(findAward(news.award)?.level).toBe("first_team");
            expect(PRO_TEAMS.some((team) => team.code === news.team)).toBe(true);
            break;
          case "draft":
            expect(SCHOOLS.some((school) => school.code === news.school)).toBe(true);
            expect(news.overall).toBeGreaterThanOrEqual(1);
            expect(news.overall).toBeLessThanOrEqual(PRO_TEAMS.length);
            break;
          case "tournament":
            expect(findTournament(news.tournament)).toBeDefined();
            break;
          default:
            expect(findTeam(news.team)).toBeDefined();
        }
      }
    }
  });

  it("오늘 날짜는 이 기기의 YYYY-MM-DD", () => {
    expect(todayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("홈 숫자 칸", () => {
  it("커리어가 없으면 게임에 들어 있는 것들을 센다. 이름이 같은 상은 하나로 센다", () => {
    const tiles = Object.fromEntries(gameTiles().map((tile) => [tile.label, tile.value]));
    expect(tiles["4개 리그의 구단"]).toBe(42);
    expect(tiles["고교 전국 대회"]).toBe(4);
    expect(tiles["수상과 타이틀"]).toBe(25);
  });

  it("타자는 통산 안타·홈런, 불펜 투수는 통산 승·세이브와 수상·우승을 보여 준다", () => {
    const batter = playCareer(createGame("home-tiles-b", BATTER), 36);
    const hits = batter.history.reduce((sum, season) => sum + regularBatting(season).hits, 0);
    const awards = batter.history.reduce((sum, season) => sum + season.awards.length, 0);
    expect(careerTiles(batter)).toEqual([
      { value: hits, label: "통산 안타" },
      { value: expect.any(Number), label: "통산 홈런" },
      { value: awards, label: "수상" },
      { value: batter.history.filter((season) => season.champion).length, label: "우승" },
    ]);
    const reliever = playCareer(createGame("home-tiles-r", RELIEVER), 36);
    expect(careerTiles(reliever).map((tile) => tile.label)).toEqual(["통산 승", "통산 세이브", "수상", "우승"]);
  });
});

describe("업데이트 소식", () => {
  it("최신순이고 날짜 형식이 맞다", () => {
    const dates = NEWS.map((item) => item.date);
    expect([...dates].sort().reverse()).toEqual(dates);
    for (const date of dates) expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("주소 이름이 겹치지 않고 본문이 있다", () => {
    const slugs = NEWS.map((item) => item.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const item of NEWS) {
      expect(item.slug).toMatch(/^[a-z0-9-]+$/);
      expect(item.body.length).toBeGreaterThan(0);
    }
  });
});
