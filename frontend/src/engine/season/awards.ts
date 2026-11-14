import { AWARDS, AWARD_LEAGUE_SCALE, AWARD_RANK, type AwardContent, type AwardStat } from "@/content/awards";
import { leagueOf } from "@/content/teams";
import { POSTSEASON } from "@/content/tuning";
import { avg, batterWar, defenseIndex, era, ops, regularBatting, regularPitching } from "@/lib/stats";
import type { BattingLine, GameState, PitchingLine, SeasonRecord } from "../model/types";
import { isBatterPosition } from "../model/values";
import { createRng, nextFloat, seedToState } from "../rng/rng";
import { postseasonCut } from "./standings";

// GAME_RULES 8의 수상. 시즌 기록을 숫자표로 바꾼 뒤 content/awards.ts의 조건과 비교한다.
// 타이틀은 그 시즌 1위 경쟁자의 기록을 뽑아서 겨룬다. 경쟁자 기록은 시드와 시즌으로만 정해서
// 경기 난수에 영향을 주지 않고, 다시 계산해도 같다.

// 타이틀 경쟁 결과 하나. 결산 화면에서 내 기록과 경쟁자 기록을 나란히 보여 준다
// rank는 이 타이틀에서의 내 순위: 받았으면 1, 놓쳤으면 1위와의 차이로 어림한 2 이상의 값, 출전 기준에 못 미치면 null
export type AwardRace = { award: AwardContent; mine: number; rival: number; qualified: boolean; won: boolean; rank: number | null };

type Numbers = Partial<Record<AwardStat, number>>;

function battingNumbers(line: BattingLine, state: GameState): Numbers {
  const { position } = state.player;
  const war = isBatterPosition(position) ? batterWar(line, position) : 0;
  const defense = isBatterPosition(position) ? defenseIndex(line, position) : 0;
  return { pa: line.pa, avg: avg(line) ?? 0, ops: ops(line) ?? 0, hr: line.hr, rbi: line.rbi, sb: line.sb, hits: line.hits, war, defense };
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

function numbersFor(award: AwardContent, record: SeasonRecord, state: GameState): Numbers {
  const postseason = award.scope === "postseason";
  const numbers =
    award.role === "batter"
      ? battingNumbers(postseason ? (record.batting?.postseason ?? regularBatting({})) : regularBatting(record), state)
      : pitchingNumbers(postseason ? (record.pitching?.postseason ?? regularPitching({})) : regularPitching(record));
  const cut = leagueOf(record.teamCode) === "NPB" ? (record.group === "CL" || record.group === "PL" ? POSTSEASON.conferenceTeams : POSTSEASON.teams) : postseasonCut(record.teamCode);
  const contender = (record.rank ?? 99) <= cut ? 1 : 0;
  return { ...numbers, contender };
}

function eligible(award: AwardContent, record: SeasonRecord, state: GameState): boolean {
  if (award.level !== record.level || award.role !== state.player.playerType) return false;
  if (award.leagues && !award.leagues.includes(leagueOf(record.teamCode))) return false;
  if (award.scope === "postseason" && !record.postseason) return false;
  return !(award.rookie && state.history.some((season) => season.level === "first_team"));
}

// 출전 기준 같은 고정 조건. 리그 수준이 높으면 같은 능력치라도 기록이 낮게 나오므로 기준을 그만큼 고친다
function meetsConditions(award: AwardContent, record: SeasonRecord, numbers: Numbers): boolean {
  const scale = AWARD_LEAGUE_SCALE[leagueOf(record.teamCode)];
  return award.conditions.some((group) =>
    group.every(({ stat, min = -Infinity, max = Infinity }) => {
      const value = numbers[stat] ?? 0;
      const k = scale[stat] ?? 1;
      return value >= min * k && value <= max * k;
    }),
  );
}

// 소수 셋째 자리까지 쓰는 기록과 둘째 자리까지 쓰는 평균자책점, 나머지는 정수
function rounded(stat: string, value: number): number {
  if (stat === "avg" || stat === "ops") return Math.round(value * 1000) / 1000;
  if (stat === "era" || stat === "defense") return Math.round(value * 100) / 100;
  return Math.max(0, Math.round(value));
}

// 그 시즌 1위 경쟁자의 기록. 균등 난수 넷을 더해 가운데가 두꺼운 분포를 만든다 (평균 0, 표준편차 1)
function rivalValue(award: AwardContent, record: SeasonRecord, state: GameState): number {
  const race = award.race;
  if (!race) return 0;
  const rng = createRng(seedToState(`${state.seed}:award:${record.seasonNo}:${award.code}`));
  const spread = (nextFloat(rng) + nextFloat(rng) + nextFloat(rng) + nextFloat(rng) - 2) * Math.sqrt(3);
  const k = AWARD_LEAGUE_SCALE[leagueOf(record.teamCode)][race.stat] ?? 1;
  return rounded(race.stat, (race.leader + race.spread * spread) * k);
}

function raceOf(award: AwardContent, record: SeasonRecord, state: GameState): AwardRace | null {
  if (!award.race) return null;
  const numbers = numbersFor(award, record, state);
  const mine = rounded(award.race.stat, numbers[award.race.stat] ?? 0);
  const rival = rivalValue(award, record, state);
  const qualified = meetsConditions(award, record, numbers);
  const beats = award.race.stat === "era" ? mine <= rival : mine >= rival;
  // 기록이 있어야 받는다. 평균자책점은 0.00이 가장 좋은 기록이라 던진 이닝으로 판단하고, 나머지는 0보다 커야 한다
  const recorded = award.race.stat === "era" ? (numbers.outs ?? 0) > 0 : mine > 0;
  const won = qualified && beats && recorded;
  // 놓친 타이틀은 1위와의 차이가 클수록 순위가 내려간다. 리그 배율이 있으면 계단 폭도 그만큼 달라진다
  const k = AWARD_LEAGUE_SCALE[leagueOf(record.teamCode)][award.race.stat] ?? 1;
  const gap = Math.max(0, award.race.stat === "era" ? mine - rival : rival - mine);
  const behind = 2 + Math.floor(gap / (award.race.spread * k * AWARD_RANK.step));
  return { award, mine, rival, qualified, won, rank: won ? 1 : qualified ? behind : null };
}

function earned(award: AwardContent, record: SeasonRecord, state: GameState): boolean {
  if (!eligible(award, record, state)) return false;
  if (award.race) return raceOf(award, record, state)?.won ?? false;
  return meetsConditions(award, record, numbersFor(award, record, state));
}

// 이번 시즌에 받는 상
export function computeAwards(record: SeasonRecord, state: GameState): AwardContent[] {
  return AWARDS.filter((award) => earned(award, record, state));
}

// 이 시즌에 나간 타이틀 경쟁. 퓨처스와 포스트시즌 상은 경쟁이 없다
export function awardRaces(record: SeasonRecord, state: GameState): AwardRace[] {
  return AWARDS.flatMap((award) => (eligible(award, record, state) ? (raceOf(award, record, state) ?? []) : []));
}

// 화면에는 판정에 실제로 쓰는 조건과 값만 돌려준다. 수상 규칙을 화면에 복제하지 않는다.
export function mvpChecks(record: SeasonRecord, state: GameState) {
  const award = representativeAward(record, state);
  const numbers = numbersFor(award, record, state);
  const scale = AWARD_LEAGUE_SCALE[leagueOf(record.teamCode)];
  return award.conditions.map((group) => group.map(({ stat, min, max }) => {
    const value = numbers[stat] ?? 0;
    const k = scale[stat] ?? 1;
    const threshold = (min ?? max ?? 0) * k;
    return { stat, value, threshold, lower: max !== undefined, met: value >= (min ?? -Infinity) * k && value <= (max ?? Infinity) * k };
  }));
}

export function representativeAward(record: SeasonRecord, state: GameState): AwardContent {
  const code = state.player.playerType === "batter" ? "mvp_batter" : leagueOf(record.teamCode) === "MLB" ? "cy_young" : "mvp_pitcher";
  return AWARDS.find((award) => award.code === code)!;
}
