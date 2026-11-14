import { FUTURES_ONLY_TEAMS, JAPAN_FARM_TEAMS, KBO_FUTURES_TEAMS, LEAGUE_TEAMS, conferenceOf, futuresGroupOf, japanConferenceOf, japanFarmGroupOf, leagueOf, ratingOf, type LeagueCode } from "@/content/teams";
import { LEAGUE_RULES, POSTSEASON, STANDINGS } from "@/content/tuning";
import type { RankStatus, Standing, TeamRecord } from "../model/types";
import type { Level } from "../model/values";
import { GAMES_PER_HALF } from "../model/rules";

const GAMES_PER_SEASON = GAMES_PER_HALF * 2;
import { chance, intBetween, type Rng } from "../rng/rng";

// 리그 순위표. 이 선수의 구단 경기는 시뮬레이션 결과를 쓰고, 다른 구단끼리의 경기만 여기서 정한다.

export function newStandings(rng: Rng, league: LeagueCode, level: Level = "first_team"): Standing[] {
  const { maxStrengthPercent: max } = STANDINGS;
  const teams = level === "futures" && league === "KBO" ? KBO_FUTURES_TEAMS : level === "futures" && league === "NPB" ? JAPAN_FARM_TEAMS : LEAGUE_TEAMS[league];
  return teams.map(({ code, rating = 0 }) => ({
    teamCode: code,
    wins: 0,
    losses: 0,
    strength: Math.round((rating + intBetween(rng, -max, max) / 100) * 100) / 100,
    ...(league === "NPB" ? { group: level === "futures" ? japanFarmGroupOf(code) : japanConferenceOf(code) } : {}),
  }));
}

// 화면에 보여 주는 구단 평균 OVR. 리그 기준값에 구단 실력을 더한다 (경기 계산에는 쓰지 않는다)
export function teamOvr(teamCode: string): number {
  return LEAGUE_RULES[leagueOf(teamCode)].teamOvr + Math.round(ratingOf(teamCode) * STANDINGS.ovrPerRating);
}

// 오늘 상대와의 전력 차이. 이 선수의 구단 경기 결과에 쓴다
export function todaysEdge(standings: Standing[], teamCode: string, gameNumber: number): number {
  const mine = standings.findIndex((row) => row.teamCode === teamCode);
  const pair = pairings(standings.length, gameNumber).find(([a, b]) => a === mine || b === mine);
  if (mine < 0 || !pair) return 0;
  const opponent = standings[pair[0] === mine ? pair[1] : pair[0]];
  return standings[mine].strength - opponent.strength;
}

// 다른 리그의 한 시즌을 전력만으로 치러 본다. 이적 제안에 그 구단의 지난 시즌 순위를 보여 줄 때 쓴다
export function simulatedStandings(rng: Rng, league: LeagueCode): Standing[] {
  const standings = newStandings(rng, league);
  for (let gameNumber = 0; gameNumber < GAMES_PER_SEASON; gameNumber++) playLeagueDay(standings, "", gameNumber, false, rng);
  return standings;
}

// 그날의 대진. 한 구단을 고정하고 나머지를 돌리면 (구단 수 - 1)경기마다 모든 구단이 서로 한 번씩 만난다.
// 구단 수는 짝수여야 하고, 모든 구단이 매일 한 경기씩 치른다
function pairings(count: number, gameNumber: number): [number, number][] {
  const others = Array.from({ length: count - 1 }, (_, i) => ((i + gameNumber) % (count - 1)) + 1);
  const pairs: [number, number][] = [[0, others[0]]];
  for (let i = 1; i < count / 2; i++) pairs.push([others[i], others[count - 1 - i]]);
  return pairs;
}

// 하루치 경기를 치른다. 이 선수의 구단이 이기면 상대는 그만큼 진다
export function playLeagueDay(
  standings: Standing[],
  teamCode: string,
  gameNumber: number,
  teamWon: boolean,
  rng: Rng,
): void {
  for (const [a, b] of pairings(standings.length, gameNumber)) {
    const first = standings[a];
    const second = standings[b];
    let firstWon: boolean;
    if (first.teamCode === teamCode) firstWon = teamWon;
    else if (second.teamCode === teamCode) firstWon = !teamWon;
    else firstWon = chance(rng, 0.5 + first.strength - second.strength);
    const [winner, loser] = firstWon ? [first, second] : [second, first];
    winner.wins++;
    loser.losses++;
  }
}

export function winPct({ wins, losses }: TeamRecord): number {
  return wins + losses > 0 ? wins / (wins + losses) : 0;
}

// a가 b보다 몇 경기 앞서는지
export function gamesBehind(a: TeamRecord, b: TeamRecord): number {
  return (a.wins - b.wins + (b.losses - a.losses)) / 2;
}

export function sortStandings(standings: Standing[]): Standing[] {
  return [...standings].sort((a, b) => winPct(b) - winPct(a) || b.wins - a.wins);
}

// 같은 순위표에 묶이는 구단들. 미국 리그는 아메리칸과 내셔널로 나뉜다
export function rankGroup(standings: Standing[], teamCode: string): Standing[] {
  const group = standings.find((row) => row.teamCode === teamCode)?.group;
  if (group) return standings.filter((row) => row.group === group);
  if (isFuturesStandings(standings)) {
    const group = futuresGroupOf(teamCode);
    return group ? standings.filter((row) => futuresGroupOf(row.teamCode) === group) : standings;
  }
  const conference = conferenceOf(teamCode);
  return conference ? standings.filter((row) => conferenceOf(row.teamCode) === conference) : standings;
}

export function isFuturesStandings(standings: Standing[]): boolean {
  return standings.some((row) => FUTURES_ONLY_TEAMS.some((team) => team.code === row.teamCode));
}

export function isJapanFirstStandings(standings: Standing[]): boolean {
  return standings.some((row) => row.group === "CL" || row.group === "PL");
}

// 이 구단의 순위표에서 몇 위까지 가을야구에 나가는지. 구단이 적은 리그는 3위까지다
export function postseasonCut(teamCode: string, standings?: Standing[]): number {
  if (japanConferenceOf(teamCode) && (!standings || isJapanFirstStandings(standings))) return POSTSEASON.conferenceTeams;
  if (conferenceOf(teamCode)) return POSTSEASON.conferenceTeams;
  return LEAGUE_TEAMS[leagueOf(teamCode)].length < POSTSEASON.teams * 2 ? POSTSEASON.smallTeams : POSTSEASON.teams;
}

// 사다리식 가을야구의 구단 수와 시리즈
export function ladderOf(teamCode: string, standings?: Standing[]): { teams: number; rounds: typeof POSTSEASON.rounds } {
  return postseasonCut(teamCode, standings) === POSTSEASON.smallTeams
    ? { teams: POSTSEASON.smallTeams, rounds: POSTSEASON.smallRounds }
    : { teams: POSTSEASON.teams, rounds: POSTSEASON.rounds };
}

// 승률이 같으면 같은 순위다
export function rankOf(standings: Standing[], teamCode: string): number {
  const group = rankGroup(standings, teamCode);
  const mine = group.find((row) => row.teamCode === teamCode);
  if (!mine) return group.length;
  return 1 + group.filter((row) => winPct(row) > winPct(mine)).length;
}

// 1위는 2위와, 1군의 가을야구권 밖은 마지막 진출 순위와, 나머지는 1위와 비교한다
export function rankStatus(standings: Standing[], teamCode: string, level: Level): RankStatus {
  const sorted = sortStandings(rankGroup(standings, teamCode));
  const rank = rankOf(standings, teamCode);
  const mine = sorted.find((row) => row.teamCode === teamCode) ?? sorted[0];
  const cut = postseasonCut(teamCode, standings);
  const outside = level === "first_team" && rank > cut;
  const target = rank === 1 ? 2 : outside ? cut : 1;
  return { rank, target, gap: Math.abs(gamesBehind(sorted[target - 1], mine)) };
}
