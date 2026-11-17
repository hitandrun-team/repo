import { POST_CAREER_RULES } from "@/content/tuning";
import { findPostCareer } from "@/content/postCareer";
import { CAREER_AWARD_GROUPS, CAREER_AWARD_LEAGUES, findAward } from "@/content/awards";
import { leagueOf } from "@/content/teams";
import { ARCHETYPE_LABELS, ATTRIBUTE_LABELS, POSITION_LABELS } from "@/content/labels";
import { sumBattingLines, sumPitchingLines, type GameState, type SeasonRecord } from "@/engine";
import { BATTER_ATTRIBUTES, PITCHER_ATTRIBUTES } from "@/engine/model/values";
import { avg, era, formatInnings, formatRate, formatSalary, formatTwoDecimals, ops, regularBatting, regularPitching, whip } from "./stats";

// 은퇴한 선수의 커리어 카드. 등급은 카드 테두리 색을 정한다 (레전드는 금, 올스타는 은, 베테랑은 동, 프로는 남색)
export type CardTier = "legend" | "allstar" | "veteran" | "pro";

export const CARD_TIER_LABELS: Record<CardTier, string> = {
  legend: "레전드",
  allstar: "올스타",
  veteran: "베테랑",
  pro: "프로",
};

export type CareerSummary = {
  firstYear: number;
  lastYear: number;
  seasons: number;
  bestOvr: number;
  awards: number;
  champions: number;
  // 뛴 구단을 처음 뛴 순서대로, 겹치지 않게
  teams: string[];
};

export function summarizeCareer(history: SeasonRecord[]): CareerSummary {
  return {
    firstYear: history[0].year,
    lastYear: history[history.length - 1].year,
    seasons: history.length,
    bestOvr: Math.max(...history.map((season) => season.ovrEnd)),
    awards: history.reduce((sum, season) => sum + season.awards.length, 0),
    champions: history.filter((season) => season.champion).length,
    teams: [...new Set(history.map((season) => season.teamCode))],
  };
}

// 최고 OVR과 수상·우승으로 등급을 매긴다
export function cardTier({ bestOvr, awards, champions, seasons }: CareerSummary): CardTier {
  if (bestOvr >= 95 || (awards >= 15 && champions >= 2)) return "legend";
  if (bestOvr >= 88 || awards >= 6) return "allstar";
  if (seasons >= 10) return "veteran";
  return "pro";
}

// 주요 개인상이 반복 타이틀에 밀리지 않게 먼저 고른다. 같은 이름도 리그가 다르면 따로 센다.
export function topAwards(history: SeasonRecord[], count = 3): string[] {
  const tally = new Map<string, { name: string; group: number; league: number; times: number }>();
  for (const season of history) for (const code of season.awards) {
    const award = findAward(code);
    const league = leagueOf(season.teamCode);
    const name = `${league} ${award?.name === "리그 MVP" ? "MVP" : award?.name ?? code}`;
    const group = CAREER_AWARD_GROUPS.findIndex((codes) => codes.includes(code));
    const existing = tally.get(name);
    if (existing) existing.times++;
    else tally.set(name, { name, group: group < 0 ? CAREER_AWARD_GROUPS.length : group, league: CAREER_AWARD_LEAGUES.indexOf(league), times: 1 });
  }
  return [...tally.values()]
    .sort((a, b) => a.group - b.group || a.league - b.league || b.times - a.times || a.name.localeCompare(b.name, "ko"))
    .slice(0, count)
    .map(({ name, times }) => `${name} ${times}회`);
}

// 카드 가운데 현재 선수 능력치 6칸 (충돌 선택 카드용)
function playerAttributeStats(game: GameState): [string, string][] {
  const { player } = game;
  if (player.playerType === "batter") {
    return BATTER_ATTRIBUTES.map((attr) => [ATTRIBUTE_LABELS[attr], String(player.attributes[attr])]);
  }
  return PITCHER_ATTRIBUTES.map((attr) => [ATTRIBUTE_LABELS[attr], String(player.attributes[attr])]);
}

// 카드 가운데 통산 기록 6칸
export function cardStats(game: GameState): [string, string][] {
  const { history, player } = game;
  if (player.playerType === "batter") {
    const line = sumBattingLines(history.map(regularBatting));
    return [
      ["경기", String(line.games)],
      ["타율", formatRate(avg(line))],
      ["홈런", String(line.hr)],
      ["타점", String(line.rbi)],
      ["안타", String(line.hits)],
      ["OPS", formatRate(ops(line))],
    ];
  }
  const line = sumPitchingLines(history.map(regularPitching));
  const common: [string, string][] = [
    ["평균자책점", formatTwoDecimals(era(line))],
    ["탈삼진", String(line.so)],
  ];
  if (player.position === "SP") {
    return [["경기", String(line.games)], ["승", String(line.wins)], ...common, ["이닝", formatInnings(line.outs)], ["WHIP", formatTwoDecimals(whip(line))]];
  }
  return [["경기", String(line.games)], ["세이브", String(line.saves)], ["홀드", String(line.holds)], ...common, ["이닝", formatInnings(line.outs)]];
}

// 카드 한 장에 들어가는 글자 전부. 화면의 카드와 저장하는 이미지가 같은 내용을 쓴다
export type CareerCardData = {
  name: string;
  tier: CardTier;
  years: string;
  role: string;
  // 출신 학교와 뛴 구단 코드 (엠블럼)
  teams: string[];
  stats: [string, string][];
  badges: string[];
  headline: string | null;
  earnings: string;
  // 은퇴 후 진로 ("은퇴 후 유튜버"). 고르지 않았으면 없다
  after: string | null;
};

// 활성 커리어(은퇴 전)용 카드. 시즌 기록이 없어도 항상 데이터를 반환한다
export function activeCareerCardData(game: GameState): CareerCardData {
  const { history, player, ovr, year, teamCode } = game;
  const champions = history.filter((s) => s.champion).length;
  const awards = history.reduce((sum, s) => sum + s.awards.length, 0);
  const historyTeams = [...new Set(history.map((s) => s.teamCode))];
  const teams = [...new Set([player.school, ...historyTeams, teamCode].filter(Boolean))];
  const tier: CardTier =
    ovr >= 95 ? "legend" :
    ovr >= 88 ? "allstar" :
    history.length >= 10 ? "veteran" :
    "pro";
  const firstYear = history.length > 0 ? history[0].year : year;
  return {
    name: player.name,
    tier,
    years: firstYear === year ? String(year) : `${firstYear}–${year}`,
    role: `${POSITION_LABELS[player.position]} · ${ARCHETYPE_LABELS[player.archetype]} · 등번호 ${player.look.number}`,
    teams,
    stats: playerAttributeStats(game),
    badges: [`${history.length}시즌`, `현재 OVR ${ovr}`, `우승 ${champions}회`, `수상 ${awards}회`],
    headline: null,
    earnings: `통산 연봉 ${formatSalary(history.reduce((sum, s) => sum + s.salary, 0))}`,
    after: null,
  };
}

// 프로 시즌이 하나도 없으면 카드를 만들 수 없다
export function careerCardData(game: GameState): CareerCardData | null {
  const { history, player } = game;
  if (history.length === 0) return null;
  const summary = summarizeCareer(history);
  const headline = topAwards(history);
  return {
    name: player.name,
    tier: cardTier(summary),
    years: `${summary.firstYear}–${summary.lastYear}`,
    role: `${POSITION_LABELS[player.position]} · ${ARCHETYPE_LABELS[player.archetype]} · 등번호 ${player.look.number}`,
    teams: [player.school, ...summary.teams],
    stats: cardStats(game),
    badges: [`${summary.seasons}시즌`, `최고 OVR ${summary.bestOvr}`, `우승 ${summary.champions}회`, `수상 ${summary.awards}회`],
    headline: headline.length > 0 ? headline.join(" · ") : null,
    earnings: `통산 연봉 ${formatSalary(history.reduce((sum, season) => sum + season.salary, 0))}`,
    after: game.careerStatus === "retired" && game.age >= POST_CAREER_RULES.minAge && game.age <= POST_CAREER_RULES.maxAge && game.postCareer ? (findPostCareer(game.postCareer)?.card ?? null) : null,
  };
}
