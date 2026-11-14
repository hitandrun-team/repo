import { TOURNAMENTS, TOURNAMENT_ROUNDS, tournamentsForSchool, type TournamentContent } from "@/content/highSchool";
import { SCHOOLS_BY_COUNTRY, schoolCountry, schoolLeague } from "@/content/teams";
import { DRAFT, HIGH_SCHOOL, SIM, TRAINING } from "@/content/tuning";
import { avg, era, ops } from "@/lib/stats";
import { addBattingLines, addPitchingLines, emptyBattingLine, emptyPitchingLine } from "../model/lines";
import { START_AGE } from "../model/rules";
import type { BattingLine, DraftPick, GameLogEntry, GameState, PitchingLine, Player, TournamentRecord } from "../model/types";
import { simulateBattingGame } from "../match/batting";
import { statusShift } from "../match/performance";
import { simulateRelief, simulateStart } from "../match/pitching";
import { chance, nextFloat, pick, type Rng } from "../rng/rng";
import { levelFor, newSeasonProgress, salaryFor } from "./seasonSimulator";
import { simulatedStandings, sortStandings } from "./standings";
import { statusAtNewSeason } from "./status";

// 고3 시즌 (content/highSchool.ts). seasonNo가 0인 동안이 고교 시절이다.
// 겨울 훈련 → 봄 대회(황금사자기·청룡기) → 여름 훈련 → 가을 대회(대통령배·봉황대기) → 신인 드래프트 → 프로 1시즌.
// 허브와 훈련은 프로와 같은 단계 값(preseason, allstar, wrap_up)을 그대로 쓴다.

export const HIGH_SCHOOL_SEASON = 0;

export function isHighSchool(state: Pick<GameState, "seasonNo">): boolean {
  return state.seasonNo === HIGH_SCHOOL_SEASON;
}

type SchoolGame = { teamWon: boolean; batting?: BattingLine; pitching?: PitchingLine };

function shifted<T extends Record<string, number>>(attributes: T, shift: number): T {
  return Object.fromEntries(Object.entries(attributes).map(([key, value]) => [key, value + shift])) as T;
}

// 고교 경기 하나. 상대 수준은 HIGH_SCHOOL.leagueOvr이고, 앞 라운드일수록 우리 학교가 조금 강하다
function playSchoolGame(draft: GameState, rng: Rng, round: number): SchoolGame {
  const { player, status } = draft;
  const league = HIGH_SCHOOL.leagueOvr;
  const edge = HIGH_SCHOOL.roundEdge[round] ?? 0;
  const shift = statusShift(status);

  if (player.playerType === "batter") {
    const result = simulateBattingGame(rng, shifted(player.attributes, shift), league, player.position, edge);
    return { teamWon: result.teamRuns > result.opponentRuns, batting: result.line };
  }
  const attrs = shifted(player.attributes, shift);
  // 선발은 32강·8강·결승에 선발로 나간다
  if (player.position === "SP" && round % 2 === 0) {
    const result = simulateStart(rng, attrs, league, status.stamina, edge);
    return { teamWon: result.teamRuns > result.opponentRuns, pitching: result.line };
  }
  const reliefChance = player.position === "SP" ? HIGH_SCHOOL.starterReliefChance : HIGH_SCHOOL.reliefChance;
  if (chance(rng, reliefChance)) {
    const result = simulateRelief(rng, attrs, league, draft.ovr >= league + SIM.closerOvrMargin, edge);
    return { teamWon: result.teamRuns > result.opponentRuns, pitching: result.line };
  }
  return { teamWon: chance(rng, 0.5 + edge) };
}

// 대회 개인상. 최우수선수상은 우승한 대회에서만 준다
export function schoolAwards(player: Player, record: TournamentRecord): string[] {
  const rules = HIGH_SCHOOL.awards;
  const champion = record.wins >= TOURNAMENT_ROUNDS.length;
  const awards: string[] = [];

  if (player.playerType === "batter") {
    const line = record.batting;
    if (!line) return [];
    if (champion && (ops(line) ?? 0) >= rules.mvpOps) awards.push("hs_mvp");
    if (line.ab >= rules.battingMinAb && (avg(line) ?? 0) >= rules.battingAvg) awards.push("hs_batting");
    if (line.hr >= rules.homeRuns) awards.push("hs_home_run");
    return awards;
  }
  const line = record.pitching;
  if (!line) return [];
  const runs = era(line) ?? Infinity;
  if (champion && line.outs >= rules.mvpMinOuts && runs <= rules.mvpEra) awards.push("hs_mvp");
  if (line.outs >= rules.pitchingMinOuts && runs <= rules.pitchingEra) awards.push("hs_pitching");
  return awards;
}

// 지금까지 치른 고교 경기 수
function gamesPlayed(draft: GameState): number {
  return (draft.highSchool?.tournaments ?? []).reduce((sum, record) => sum + record.opponents.length, 0);
}

// 대회 하나를 진 경기가 나올 때까지 치른다
function playTournament(draft: GameState, content: TournamentContent, rng: Rng, log: GameLogEntry[]): TournamentRecord {
  const others = SCHOOLS_BY_COUNTRY[schoolCountry(draft.player.school)].map((school) => school.code).filter((code) => code !== draft.player.school);
  const record: TournamentRecord = { code: content.code, wins: 0, opponents: [], awards: [] };
  let gameNumber = gamesPlayed(draft);

  for (let round = 0; round < TOURNAMENT_ROUNDS.length; round++) {
    const opponent = pick(rng, others.filter((code) => !record.opponents.includes(code)));
    record.opponents.push(opponent);
    const game = playSchoolGame(draft, rng, round);
    if (game.batting) record.batting = addBattingLines(record.batting ?? emptyBattingLine(), game.batting);
    if (game.pitching) record.pitching = addPitchingLines(record.pitching ?? emptyPitchingLine(), game.pitching);
    gameNumber++;
    log.push({
      gameNumber,
      split: content.half,
      teamWon: game.teamWon,
      missed: false,
      injury: null,
      status: draft.status,
      batting: game.batting,
      pitching: game.pitching,
      tournament: { code: content.code, round, opponent },
    });
    if (!game.teamWon) break;
    record.wins++;
  }

  record.awards = schoolAwards(draft.player, record);
  const popularity = draft.status.popularity + record.awards.length * HIGH_SCHOOL.awardPopularity;
  draft.status = { ...draft.status, popularity: Math.min(100, popularity) };
  return record;
}

// 봄 대회 또는 가을 대회를 치른다
export function playTournaments(draft: GameState, half: TournamentContent["half"], rng: Rng, log: GameLogEntry[]): void {
  if (!draft.highSchool) return;
  for (const content of tournamentsForSchool(draft.player.school).filter((tournament) => tournament.half === half)) {
    const record = playTournament(draft, content, rng, log);
    draft.highSchool.tournaments.push(record);
  }
}

// 지명 점수. OVR에 대회 성적과 성장 가능성을 더하고, 스카우트마다 보는 눈이 달라서 조금 흔들린다
export function draftScore(draft: GameState, rng: Rng): number {
  const tournaments = draft.highSchool?.tournaments ?? [];
  const titles = tournaments.filter((record) => record.wins >= TOURNAMENT_ROUNDS.length).length;
  const awards = tournaments.reduce((sum, record) => sum + record.awards.length, 0);
  const wins = tournaments.reduce((sum, record) => sum + record.wins, 0);
  const scouting = (draft.player.potentialCap - DRAFT.potentialBase) * DRAFT.potentialWeight;
  const noise = (nextFloat(rng) * 2 - 1) * DRAFT.noise;
  // 일본은 대회가 2개라 누적 기회가 절반이다. 기존 한국 점수식을 보존하고 대회 보너스만 기회 수로 보정한다.
  const scale = TOURNAMENTS.length / tournamentsForSchool(draft.player.school).length;
  const bonus = DRAFT.titleBonus * titles + DRAFT.awardBonus * awards + DRAFT.winBonus * wins;
  return draft.ovr + DRAFT.titleBonus * titles + DRAFT.awardBonus * awards + DRAFT.winBonus * wins + scouting + noise + bonus * (scale - 1);
}

export function draftBonus(overall: number): number {
  return (DRAFT.bonus.find((step) => overall <= step.upTo) ?? DRAFT.bonus[DRAFT.bonus.length - 1]).amount;
}

// 가을 대회가 끝나면 열린다. 그해 프로 순위 하위 팀부터 라운드마다 한 명씩 뽑는다
export function holdDraft(draft: GameState, rng: Rng): void {
  if (!draft.highSchool) return;
  const score = draftScore(draft, rng);
  const order = sortStandings(simulatedStandings(rng, schoolLeague(draft.player.school))).reverse();
  const totalPicks = DRAFT.rounds * order.length;
  // 점수가 낮을수록 picksPerPoint씩 밀리고, 위쪽은 완만하게 줄여서 전체 1순위는 아주 잘해야 나온다
  const gap = DRAFT.topCurve * Math.log(1 + Math.exp((DRAFT.topScore - score) / DRAFT.topCurve));
  const overall = Math.min(totalPicks, Math.round(gap * DRAFT.picksPerPoint) + 1);
  const pickInRound = ((overall - 1) % order.length) + 1;
  const result: DraftPick = {
    round: Math.ceil(overall / order.length),
    pick: pickInRound,
    overall,
    teamCode: order[pickInRound - 1].teamCode,
    rank: order.length - pickInRound + 1,
    bonus: draftBonus(overall),
  };
  draft.highSchool.draft = result;
}

// 드래프트에서 뽑힌 구단으로 프로 첫 시즌을 시작한다. 계약금은 자금이 되고, 상위 지명은 1군에서 시작한다
export function startProCareer(draft: GameState, rng: Rng): void {
  const result = draft.highSchool?.draft;
  if (!result) return;
  draft.seasonNo = 1;
  draft.year++;
  draft.age = START_AGE;
  draft.status = statusAtNewSeason(rng, draft.status);
  draft.teamCode = result.teamCode;
  const league = schoolLeague(draft.player.school);
  draft.level = result.overall <= DRAFT.firstTeamPicks ? "first_team" : levelFor(draft.ovr, league);
  draft.money += result.bonus;
  draft.contracts = [
    { type: "rookie", teamCode: result.teamCode, startSeason: 1, endSeason: 1, salary: salaryFor(draft.ovr, draft.level, league) },
  ];
  draft.phase = "preseason";
  draft.trainingsLeft = TRAINING.perHub;
  draft.specialTrainingsLeft = 0;
  draft.pendingDecision = null;
  draft.season = newSeasonProgress(rng, league, draft.level);
}
