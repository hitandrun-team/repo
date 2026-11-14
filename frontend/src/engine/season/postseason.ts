import { conferenceOf } from "@/content/teams";
import { POSTSEASON } from "@/content/tuning";
import { GAMES_PER_HALF } from "../model/rules";
import type { BracketSeries, GameLogEntry, GameState, SeasonRecord, Standing } from "../model/types";
import type { PostseasonStage } from "../model/values";
import { chance, type Rng } from "../rng/rng";
import { playGame } from "./seasonSimulator";
import { isJapanFirstStandings, ladderOf, rankOf, sortStandings } from "./standings";

// 한국·대만·이전 일본 시즌은 사다리식, 새 일본·미국 시즌은 두 리그 챔피언이 마지막 시리즈에서 만난다.
// 이 선수의 구단이 끼면 경기를 하나씩 치르고, 아니면 구단 전력으로 승패만 뽑는다.

// 순위표 하나에서 가을야구에 나가는 구단을 순위대로 놓는다. 동률이면 이 선수의 구단을 앞에 둔다
function seedsOf(draft: GameState, group: Standing[], count: number): string[] {
  const teams = sortStandings(group).map((row) => row.teamCode);
  if (!teams.includes(draft.teamCode)) return teams.slice(0, count);
  const others = teams.filter((team) => team !== draft.teamCode);
  others.splice(rankOf(draft.season.standings, draft.teamCode) - 1, 0, draft.teamCode);
  return others.slice(0, count);
}

function strengthOf(draft: GameState, team: string): number {
  return draft.season.standings.find((row) => row.teamCode === team)?.strength ?? 0;
}

export function seriesWinner(series: BracketSeries): string {
  return series.highWins > series.lowWins ? series.high : series.low;
}

function playSeries(draft: GameState, series: BracketSeries, winsNeeded: number, gameNumber: number, rng: Rng, log: GameLogEntry[]): number {
  const mine = draft.teamCode;
  const isMine = series.high === mine || series.low === mine;
  const highChance = 0.5 + strengthOf(draft, series.high) - strengthOf(draft, series.low);
  const myEdge = series.high === mine ? highChance - 0.5 : 0.5 - highChance;
  let next = gameNumber;

  while (series.highWins < winsNeeded && series.lowWins < winsNeeded) {
    let highWon: boolean;
    if (isMine) {
      const { teamWon } = playGame(draft, "postseason", next, rng, log, myEdge);
      next++;
      highWon = (series.high === mine) === teamWon;
    } else {
      highWon = chance(rng, highChance);
    }
    if (highWon) series.highWins++;
    else series.lowWins++;

    if (isMine) {
      const isHigh = series.high === mine;
      log[log.length - 1].series = {
        stage: series.stage,
        opponent: isHigh ? series.low : series.high,
        wins: isHigh ? series.highWins : series.lowWins,
        losses: isHigh ? series.lowWins : series.highWins,
        finished: series.highWins >= winsNeeded || series.lowWins >= winsNeeded,
      };
    }
  }
  return next;
}

type Stage = { draft: GameState; rng: Rng; log: GameLogEntry[]; gameNumber: number };

// 시리즈를 치르고 대진표에 남긴 뒤 이긴 구단을 돌려준다
function runSeries(run: Stage, { stage, winsNeeded }: (typeof POSTSEASON)["worldSeries"], high: string, low: string): string {
  const series: BracketSeries = { stage, high, low, highWins: 0, lowWins: 0 };
  run.gameNumber = playSeries(run.draft, series, winsNeeded, run.gameNumber, run.rng, run.log);
  run.draft.season.bracket.push(series);
  return seriesWinner(series);
}

// 아래 순위 팀이 윗 순위 팀에 차례로 도전한다. 대만처럼 구단이 적은 리그는 3위까지다
function playLadder(run: Stage): string {
  const { teams, rounds } = ladderOf(run.draft.teamCode, run.draft.season.standings);
  const seeds = seedsOf(run.draft, run.draft.season.standings, teams);
  let challenger = seeds[seeds.length - 1];
  rounds.forEach((round, index) => {
    challenger = runSeries(run, round, seeds[seeds.length - 2 - index], challenger);
  });
  return challenger;
}

// 미국 리그: 두 리그가 따로 챔피언을 뽑고 월드시리즈를 치른다
function playConferences(run: Stage): string {
  const { standings } = run.draft.season;
  const seeds = (["AL", "NL"] as const).map((conference) =>
    seedsOf(run.draft, standings.filter((row) => conferenceOf(row.teamCode) === conference), POSTSEASON.conferenceTeams),
  );
  const [divisionSeries, leagueSeries] = POSTSEASON.conferenceRounds;
  const challengers = seeds.map(([, second, third]) => runSeries(run, divisionSeries, second, third));
  const champions = seeds.map(([first], index) => runSeries(run, leagueSeries, first, challengers[index]));
  const [high, low] = sortStandings(standings.filter((row) => champions.includes(row.teamCode))).map((row) => row.teamCode);
  return runSeries(run, POSTSEASON.worldSeries, high, low);
}

function playJapan(run: Stage): string {
  const { standings } = run.draft.season;
  const seeds = (["CL", "PL"] as const).map((group) => seedsOf(run.draft, standings.filter((row) => row.group === group), POSTSEASON.conferenceTeams));
  const [firstStage, finalStage] = POSTSEASON.japanRounds;
  const challengers = seeds.map(([, second, third]) => runSeries(run, firstStage, second, third));
  const champions = seeds.map(([first], index) => runSeries(run, finalStage, first, challengers[index]));
  const [high, low] = sortStandings(standings.filter((row) => champions.includes(row.teamCode))).map((row) => row.teamCode);
  return runSeries(run, POSTSEASON.japanSeries, high, low);
}

export function playPostseason(draft: GameState, rng: Rng, log: GameLogEntry[]): void {
  const run = { draft, rng, log, gameNumber: GAMES_PER_HALF * 2 };
  const winner = isJapanFirstStandings(draft.season.standings) ? playJapan(run) : conferenceOf(draft.teamCode) ? playConferences(run) : playLadder(run);
  draft.season.champion = winner === draft.teamCode;
}

export type PostseasonResult = { champion: boolean; lastStage: PostseasonStage | null };

// 이 구단이 어디까지 갔는지. 대진이 없는 옛 시즌은 lastStage가 null이다
export function postseasonResult(season: Pick<SeasonRecord, "bracket" | "champion" | "teamCode">): PostseasonResult {
  const played = season.bracket.filter((series) => series.high === season.teamCode || series.low === season.teamCode);
  return { champion: season.champion, lastStage: played[played.length - 1]?.stage ?? null };
}
