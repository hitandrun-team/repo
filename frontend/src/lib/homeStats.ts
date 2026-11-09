// 홈 화면의 숫자 칸 네 개. 커리어가 있으면 내 통산 기록을, 없으면 게임에 들어 있는 것들의 개수를 보여 준다

import { AWARDS } from "@/content/awards";
import { EVENTS } from "@/content/events";
import { TOURNAMENTS } from "@/content/highSchool";
import { ITEMS } from "@/content/items";
import { ALL_PRO_TEAMS, LEAGUE_CODES } from "@/content/teams";
import { sumBattingLines, sumPitchingLines, type GameState } from "@/engine";
import { regularBatting, regularPitching } from "./stats";

export type StatTile = { value: number; label: string };

// 시즌 수는 커리어 칸에 따로 보여 주므로 여기서는 통산 기록 둘과 수상, 우승
export function careerTiles(game: GameState): StatTile[] {
  const { history } = game;
  const awards = { value: history.reduce((sum, season) => sum + season.awards.length, 0), label: "수상" };
  const champions = { value: history.filter((season) => season.champion).length, label: "우승" };
  if (game.player.playerType === "batter") {
    const total = sumBattingLines(history.map((season) => regularBatting(season)));
    return [{ value: total.hits, label: "통산 안타" }, { value: total.hr, label: "통산 홈런" }, awards, champions];
  }
  const total = sumPitchingLines(history.map((season) => regularPitching(season)));
  const closer = game.player.position === "RP";
  return [
    { value: total.wins, label: "통산 승" },
    closer ? { value: total.saves, label: "통산 세이브" } : { value: total.so, label: "통산 탈삼진" },
    awards,
    champions,
  ];
}

// 게임 안에 들어 있는 것들. 콘텐츠 파일에서 세므로 늘어나면 저절로 바뀐다
export function gameTiles(): StatTile[] {
  return [
    { value: ALL_PRO_TEAMS.length, label: `${LEAGUE_CODES.length}개 리그의 구단` },
    { value: TOURNAMENTS.length, label: "고교 전국 대회" },
    // 타자·투수용으로 나뉜 같은 이름의 상(리그 MVP 등)은 하나로 센다
    { value: new Set(AWARDS.map((award) => award.name)).size, label: "수상과 타이틀" },
    { value: EVENTS.length + ITEMS.length, label: "이벤트와 아이템" },
  ];
}
