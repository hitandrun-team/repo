// 커리어 이정표: 뛴 구단마다 한 칸으로 묶고, 그 시절의 수상과 기록을 한 목록에 시간 순서로 모은다.
// 커리어 화면의 "커리어 이정표"가 쓴다. 화면과 상관없는 계산만 두어서 테스트할 수 있게 한다

import { findAward } from "@/content/awards";
import { TOURNAMENT_ROUNDS, findSchoolAward, findTournament } from "@/content/highSchool";
import { LEAGUE_LABELS, findTeam, leagueOf, schoolLeague, type LeagueCode } from "@/content/teams";
import { LEAGUE_RULES } from "@/content/tuning";
import { START_AGE, sumBattingLines, sumPitchingLines, type GameState, type SeasonRecord } from "@/engine";
import { avg, era, formatRate, formatSalary, formatTwoDecimals, regularBatting, regularPitching } from "./stats";

// award는 상과 우승(트로피), record는 데뷔·이적·통산 기록 같은 발자취
export type Milestone = { kind: "award" | "record"; text: string; years: number[] };

export type Stint = {
  // 구단 코드 (고교 시절은 학교 코드)
  teamCode: string;
  school: boolean;
  firstYear: number;
  lastYear: number;
  meta: string;
  // [이름, 값] 몇 개. 타자는 경기·타율·홈런·타점, 투수는 경기·승(세이브)·탈삼진·평균자책점
  stats: [string, string][];
  milestones: Milestone[];
};

// 통산 기록 이정표. 이 숫자를 넘은 시즌에 한 줄씩 남긴다
export const BATTER_MARKS: { key: "hr" | "hits" | "rbi"; label: string; steps: number[] }[] = [
  { key: "hr", label: "홈런", steps: [100, 200, 300, 400, 500, 600] },
  { key: "hits", label: "안타", steps: [1000, 2000, 3000] },
  { key: "rbi", label: "타점", steps: [1000, 1500] },
];
export const PITCHER_MARKS: { key: "wins" | "so" | "saves"; label: string; steps: number[] }[] = [
  { key: "wins", label: "승", steps: [100, 150, 200, 250, 300] },
  { key: "so", label: "탈삼진", steps: [1000, 2000, 3000] },
  { key: "saves", label: "세이브", steps: [100, 200, 300, 400] },
];

// 2039, 2040, 2041 → "2039 · 40 · 41"
export function yearsLabel(years: number[]): string {
  return years.map((year, index) => (index === 0 ? String(year) : String(year).slice(2))).join(" · ");
}

function leagueName(league: LeagueCode): string {
  return LEAGUE_LABELS[league];
}

// 우승한 시즌의 이름. 미국은 월드시리즈, 나머지는 리그 이름으로 부른다
function championTitle(season: SeasonRecord): string {
  if (season.level === "futures") return "퓨처스 리그 우승";
  const league = leagueOf(season.teamCode);
  return league === "MLB" ? "월드시리즈 우승" : `${leagueName(league)} 우승`;
}

// 같은 이름은 하나로 묶고 해를 모은다. 처음 나온 해 순서를 지킨다
function grouped(items: { kind: Milestone["kind"]; text: string; year: number }[]): Milestone[] {
  const map = new Map<string, Milestone>();
  for (const item of items) {
    const key = `${item.kind}:${item.text}`;
    const found = map.get(key);
    if (found) found.years.push(item.year);
    else map.set(key, { kind: item.kind, text: item.text, years: [item.year] });
  }
  return [...map.values()].sort((a, b) => a.years[0] - b.years[0] || (a.kind === b.kind ? 0 : a.kind === "record" ? -1 : 1));
}

function statsOf(game: GameState, seasons: SeasonRecord[]): [string, string][] {
  if (game.player.playerType === "batter") {
    const line = sumBattingLines(seasons.map(regularBatting));
    return [
      ["경기", String(line.games)],
      ["타율", formatRate(avg(line))],
      ["홈런", String(line.hr)],
      ["타점", String(line.rbi)],
    ];
  }
  const line = sumPitchingLines(seasons.map(regularPitching));
  const middle: [string, string] = game.player.position === "RP" ? ["세이브", String(line.saves)] : ["승", String(line.wins)];
  return [["경기", String(line.games)], middle, ["탈삼진", String(line.so)], ["평균자책점", formatTwoDecimals(era(line))]];
}

// 시즌마다 통산 기록이 몇 번째 이정표를 넘었는지
function careerMarks(game: GameState): Map<number, string[]> {
  const bySeason = new Map<number, string[]>();
  const batter = game.player.playerType === "batter";
  const totals: Record<string, number> = {};
  for (const season of game.history) {
    const line: Record<string, number | null | undefined> = batter ? regularBatting(season) : regularPitching(season);
    for (const mark of batter ? BATTER_MARKS : PITCHER_MARKS) {
      const before = totals[mark.key] ?? 0;
      const after = before + (line[mark.key] ?? 0);
      totals[mark.key] = after;
      for (const step of mark.steps) {
        if (before < step && after >= step) bySeason.set(season.seasonNo, [...(bySeason.get(season.seasonNo) ?? []), `통산 ${step}${mark.label}`]);
      }
    }
  }
  return bySeason;
}

// 이 구단으로 옮겨 온 이유. 첫 구단은 프로 데뷔다
function arrival(game: GameState, previous: SeasonRecord | null, first: SeasonRecord): string {
  const team = findTeam(first.teamCode)?.name ?? first.teamCode;
  if (!previous) return `프로 데뷔 (${team})`;
  const from = leagueOf(previous.teamCode);
  const to = leagueOf(first.teamCode);
  const contract = game.contracts.find((deal) => deal.startSeason === first.seasonNo && deal.teamCode === first.teamCode);
  const returned = to === schoolLeague(game.player.school) && to !== from && game.history.some((season) => season.seasonNo < first.seasonNo && leagueOf(season.teamCode) === to);
  if (returned) return `${leagueName(to)} 복귀`;
  if (to !== from && LEAGUE_RULES[from].next.includes(to)) return `해외 진출 (${leagueName(to)})`;
  if (to !== from) return `${leagueName(to)} 이적`;
  if (contract?.callUp) return "1군 보장 이적";
  return "FA 이적";
}

function schoolStint(game: GameState, firstProYear: number): Stint | null {
  const record = game.highSchool;
  if (!record) return null;
  const year = firstProYear - 1;
  const items: { kind: Milestone["kind"]; text: string; year: number }[] = [];
  for (const tournament of record.tournaments) {
    const name = findTournament(tournament.code)?.name ?? tournament.code;
    if (tournament.wins >= TOURNAMENT_ROUNDS.length) items.push({ kind: "award", text: `${name} 우승`, year });
    for (const code of tournament.awards) items.push({ kind: "award", text: `${name} ${findSchoolAward(code)?.name ?? code}`, year });
  }
  if (record.draft) {
    const { round, overall, teamCode, bonus } = record.draft;
    const team = findTeam(teamCode)?.name ?? teamCode;
    items.push({ kind: "record", text: `신인 드래프트 ${round}라운드 전체 ${overall}순위 · ${team} (계약금 ${formatSalary(bonus)})`, year });
  }
  const batting = sumBattingLines(record.tournaments.map((tournament) => tournament.batting));
  const pitching = sumPitchingLines(record.tournaments.map((tournament) => tournament.pitching));
  const stats: [string, string][] =
    game.player.playerType === "batter"
      ? [["경기", String(batting.games)], ["타율", formatRate(avg(batting))], ["홈런", String(batting.hr)], ["타점", String(batting.rbi)]]
      : [["경기", String(pitching.games)], ["승", String(pitching.wins)], ["탈삼진", String(pitching.so)], ["평균자책점", formatTwoDecimals(era(pitching))]];
  return {
    teamCode: record.school,
    school: true,
    firstYear: year,
    lastYear: year,
    meta: `고교 · 만 ${START_AGE - 1}세 · 고3 전국 대회 ${record.tournaments.length}개`,
    stats,
    milestones: grouped(items),
  };
}

export function careerJourney(game: GameState): Stint[] {
  const stints: Stint[] = [];
  const history = game.history;
  const firstProYear = history[0]?.year ?? game.year + 1;
  const school = schoolStint(game, firstProYear);
  if (school) stints.push(school);

  const marks = careerMarks(game);
  let firstTeamSeen = false;
  let start = 0;
  while (start < history.length) {
    let end = start;
    while (end + 1 < history.length && history[end + 1].teamCode === history[start].teamCode) end++;
    const seasons = history.slice(start, end + 1);
    const first = seasons[0];
    const last = seasons[seasons.length - 1];
    const league = leagueOf(first.teamCode);

    const items: { kind: Milestone["kind"]; text: string; year: number }[] = [
      { kind: "record", text: arrival(game, start > 0 ? history[start - 1] : null, first), year: first.year },
    ];
    for (const season of seasons) {
      if (!firstTeamSeen && season.level === "first_team") {
        firstTeamSeen = true;
        if (season !== history[0]) items.push({ kind: "record", text: "1군 데뷔", year: season.year });
      }
      for (const text of marks.get(season.seasonNo) ?? []) items.push({ kind: "record", text, year: season.year });
      if (season.champion) items.push({ kind: "award", text: championTitle(season), year: season.year });
      for (const code of season.awards) items.push({ kind: "award", text: findAward(code)?.name ?? code, year: season.year });
    }

    const seasonCount = seasons.length;
    const futures = seasons.filter((season) => season.level === "futures").length;
    const ages = first.age === last.age ? `만 ${first.age}세` : `만 ${first.age}–${last.age}세`;
    stints.push({
      teamCode: first.teamCode,
      school: false,
      firstYear: first.year,
      lastYear: last.year,
      meta: `${leagueName(league)} · ${ages} · ${seasonCount}시즌${futures > 0 ? ` (퓨처스 ${futures})` : ""}`,
      stats: statsOf(game, seasons),
      // 은퇴는 같은 해의 상보다도 뒤, 맨 끝에 둔다
      milestones:
        end === history.length - 1 && game.careerStatus === "retired"
          ? [...grouped(items), { kind: "record", text: `은퇴 (만 ${game.age}세)`, years: [last.year] }]
          : grouped(items),
    });
    start = end + 1;
  }
  return stints;
}
