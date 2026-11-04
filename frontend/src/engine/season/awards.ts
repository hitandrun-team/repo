import { AWARDS, type AwardContent, type AwardStat } from "@/content/awards";
import { avg, era, ops, regularBatting, regularPitching } from "@/lib/stats";
import type { BattingLine, GameState, PitchingLine, SeasonRecord } from "../model/types";

// GAME_RULES 8의 수상. 시즌 기록을 숫자표로 바꾼 뒤 content/awards.ts의 조건과 비교한다.

type Numbers = Partial<Record<AwardStat, number>>;

function battingNumbers(line: BattingLine): Numbers {
  return { pa: line.pa, avg: avg(line) ?? 0, ops: ops(line) ?? 0, hr: line.hr, rbi: line.rbi, sb: line.sb, hits: line.hits };
}

function pitchingNumbers(line: PitchingLine): Numbers {
  return {
    outs: line.outs,
    era: era(line) ?? 99,
    wins: line.wins,
    saves: line.saves,
    holds: line.holds,
    so: line.so,
  };
}

function numbersFor(award: AwardContent, record: SeasonRecord): Numbers {
  const postseason = award.scope === "postseason";
  const numbers =
    award.role === "batter"
      ? battingNumbers(postseason ? (record.batting?.postseason ?? regularBatting({})) : regularBatting(record))
      : pitchingNumbers(postseason ? (record.pitching?.postseason ?? regularPitching({})) : regularPitching(record));
  return { ...numbers, rank: record.rank ?? 99 };
}

function earned(award: AwardContent, record: SeasonRecord, state: GameState): boolean {
  if (award.level !== record.level || award.role !== state.player.playerType) return false;
  if (award.scope === "postseason" && !record.postseason) return false;
  if (award.rookie && state.history.some((season) => season.level === "first_team")) return false;

  const numbers = numbersFor(award, record);
  return award.conditions.some((group) =>
    group.every(({ stat, min = -Infinity, max = Infinity }) => {
      const value = numbers[stat] ?? 0;
      return value >= min && value <= max;
    }),
  );
}

// 이번 시즌에 받는 상. state.history에는 아직 이 시즌이 없다
export function computeAwards(record: SeasonRecord, state: GameState): AwardContent[] {
  return AWARDS.filter((award) => earned(award, record, state));
}
