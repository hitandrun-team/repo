import { POSTSEASON } from "@/content/tuning";
import { GAMES_PER_HALF } from "../model/rules";
import type { BracketSeries, GameLogEntry, GameState, SeasonRecord } from "../model/types";
import type { PostseasonStage } from "../model/values";
import { chance, type Rng } from "../rng/rng";
import { playGame } from "./seasonSimulator";
import { rankOf, sortStandings } from "./standings";

// 포스트시즌 대진. 4위와 5위가 맞붙고, 이긴 팀이 3위, 2위, 1위에게 차례로 도전한다.
// 이 선수의 구단이 끼면 경기를 하나씩 치르고, 아니면 구단 전력으로 승패만 뽑는다.

// 가을야구에 나가는 구단을 순위대로 놓는다. 동률이면 이 선수의 구단을 앞에 둔다
function seedsOf(draft: GameState): string[] {
  const teams = sortStandings(draft.season.standings).map((row) => row.teamCode);
  const others = teams.filter((team) => team !== draft.teamCode);
  others.splice(rankOf(draft.season.standings, draft.teamCode) - 1, 0, draft.teamCode);
  return others.slice(0, POSTSEASON.teams);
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
  let next = gameNumber;

  while (series.highWins < winsNeeded && series.lowWins < winsNeeded) {
    let highWon: boolean;
    if (isMine) {
      const { teamWon } = playGame(draft, "postseason", next, rng, log);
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

export function playPostseason(draft: GameState, rng: Rng, log: GameLogEntry[]): void {
  const seeds = seedsOf(draft);
  let challenger = seeds[seeds.length - 1];
  let gameNumber = GAMES_PER_HALF * 2;

  POSTSEASON.rounds.forEach(({ stage, winsNeeded }, index) => {
    const high = seeds[seeds.length - 2 - index];
    const series: BracketSeries = { stage, high, low: challenger, highWins: 0, lowWins: 0 };
    gameNumber = playSeries(draft, series, winsNeeded, gameNumber, rng, log);
    draft.season.bracket.push(series);
    challenger = seriesWinner(series);
  });
  draft.season.champion = challenger === draft.teamCode;
}

export type PostseasonResult = { champion: boolean; lastStage: PostseasonStage | null };

// 이 구단이 어디까지 갔는지. 대진이 없는 옛 시즌은 lastStage가 null이다
export function postseasonResult(season: Pick<SeasonRecord, "bracket" | "champion" | "teamCode">): PostseasonResult {
  const played = season.bracket.filter((series) => series.high === season.teamCode || series.low === season.teamCode);
  return { champion: season.champion, lastStage: played[played.length - 1]?.stage ?? null };
}
