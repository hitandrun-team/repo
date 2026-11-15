import { serving, advanceService, startPlannedService } from "./military";
import { leagueOf, type LeagueCode } from "@/content/teams";
import { ECONOMY, FIRST_TEAM_OVR, LEAGUE_RULES, SIM, TRAINING } from "@/content/tuning";
import { matchRole, simulateMatch, withoutPlayer, type MatchResult } from "../match/matchSimulator";
import { addBattingLines, addPitchingLines, emptyBattingLine, emptyPitchingLine } from "../model/lines";
import { FORCED_RETIREMENT_AGE, GAMES_PER_HALF } from "../model/rules";
import type { BattingLine, Contract, GameLogEntry, GameState, PitchingLine, SeasonProgress, SeasonRecord } from "../model/types";
import type { Level, RetireReason, Split } from "../model/values";
import { applyAging } from "../progression/aging";
import { applyEffect } from "../progression/effects";
import { rollInjury } from "../progression/injury";
import { seasonBoost } from "../progression/shop";
import { chance, intBetween, type Rng } from "../rng/rng";
import { payGoalBonus } from "./goals";
import { computeAwards } from "./awards";
import { rollEvent } from "./events";
import { restChance } from "./rest";
import { newStandings, playLeagueDay, postseasonCut, rankOf, rankStatus, todaysEdge } from "./standings";
import { statusAfterGame, statusAtNewSeason } from "./status";

// GAME_RULES 5.1의 SeasonSimulator: 일정에 따라 경기를 하나씩 MatchSimulator로 돌리고 기록을 쌓는다.
// 이 파일의 함수들은 step()이 복사해 둔 상태(draft)를 직접 고친다.

const SPLIT_START = {
  first_half: 0,
  second_half: GAMES_PER_HALF,
};

export function newSeasonProgress(rng: Rng, league: LeagueCode, level: Level = "first_team"): SeasonProgress {
  return {
    team: { wins: 0, losses: 0 },
    postseason: false,
    champion: false,
    bracket: [],
    rotationSlot: intBetween(rng, 0, SIM.rotationSize - 1),
    injuries: [],
    gamesMissed: 0,
    standings: newStandings(rng, league, level),
    events: [],
    items: [],
  };
}

export function salaryFor(ovr: number, level: Level, league: LeagueCode): number {
  const base =
    level === "futures"
      ? ECONOMY.minSalary
      : Math.max(ECONOMY.minSalary, ECONOMY.minSalary + (ovr - ECONOMY.salaryBaseOvr) * ECONOMY.salaryPerOvrAboveBase);
  return base * LEAGUE_RULES[league].salaryRate;
}

export function levelFor(ovr: number, league: LeagueCode): Level {
  return ovr >= FIRST_TEAM_OVR + LEAGUE_RULES[league].ovrBonus ? "first_team" : "futures";
}

export function currentContract(state: GameState): Contract {
  return state.contracts[state.contracts.length - 1];
}

// 이 경기의 기록을 구간 합계에 더한다. 뛰지 않은 경기만 있어도 구간은 만들어 둔다
function addToSplit(draft: GameState, split: Split, batting?: BattingLine, pitching?: PitchingLine): void {
  if (draft.player.playerType === "batter") {
    const line = draft.season.batting?.[split] ?? emptyBattingLine();
    draft.season.batting = { ...draft.season.batting, [split]: batting ? addBattingLines(line, batting) : line };
  } else {
    const line = draft.season.pitching?.[split] ?? emptyPitchingLine();
    draft.season.pitching = { ...draft.season.pitching, [split]: pitching ? addPitchingLines(line, pitching) : line };
  }
}

// 경기 하나를 치른다. gameNumber는 시즌 안에서 몇 번째 경기인지 (0부터)
// edge는 상대보다 우리 구단 전력이 앞선 정도다. 정규시즌은 그날 대진으로 구한다
export function playGame(draft: GameState, split: Split, gameNumber: number, rng: Rng, log: GameLogEntry[], edge?: number): MatchResult {
  const teamEdge = edge ?? todaysEdge(draft.season.standings, draft.teamCode, gameNumber);
  const boost = seasonBoost(draft.season.items);
  const missed = draft.injury !== null;
  // 부상 중이면 결장한다. 기록은 남지 않고 피로만 회복된다 (GAME_RULES 5.2).
  // 쉬는 날도 같다. 포스트시즌에는 주전이 쉬지 않는다
  const resting = !missed && split !== "postseason" && chance(rng, restChance(draft));
  const result =
    missed || resting
      ? withoutPlayer(rng, teamEdge)
      : simulateMatch(rng, {
          player: draft.player,
          status: draft.status,
          league: leagueOf(draft.teamCode),
          level: draft.level,
          ovr: draft.ovr,
          gameNumber,
          rotationSlot: draft.season.rotationSlot,
          edge: teamEdge,
        });
  addToSplit(draft, split, result.batting, result.pitching);
  if (split !== "postseason") {
    if (result.teamWon) draft.season.team.wins++;
    else draft.season.team.losses++;
    playLeagueDay(draft.season.standings, draft.teamCode, gameNumber, result.teamWon, rng);
  }
  draft.status = statusAfterGame(rng, draft.status, result, draft.level, boost);

  let injury = null;
  if (draft.injury) {
    draft.season.gamesMissed++;
    draft.injury.gamesLeft--;
    if (draft.injury.gamesLeft === 0) draft.injury = null;
  } else if (result.appeared) {
    injury = rollInjury(rng, draft.player, draft.status.fatigue, matchRole(result), gameNumber + 1);
    if (injury) {
      draft.season.injuries.push(injury);
      draft.injury = { code: injury.code, gamesLeft: injury.games };
    }
  }

  log.push({
    gameNumber: gameNumber + 1,
    split,
    teamWon: result.teamWon,
    missed,
    injury,
    status: draft.status,
    rank: rankStatus(draft.season.standings, draft.teamCode, draft.level),
    batting: result.batting,
    pitching: result.pitching,
  });
  return result;
}

// 정규시즌 구간의 남은 경기를 치른다. 이벤트가 나오면 멈추고, 답한 뒤 다시 부르면 이어서 치른다
export function playSplit(draft: GameState, split: "first_half" | "second_half", games: number, rng: Rng, log: GameLogEntry[]): void {
  const { team } = draft.season;
  const played = team.wins + team.losses - SPLIT_START[split];

  for (let i = played; i < games; i++) {
    const gameNumber = SPLIT_START[split] + i;
    playGame(draft, split, gameNumber, rng, log);
    rollEvent(draft, gameNumber + 1, rng);
    if (draft.pendingEvent) break;
  }
}

// 포스트시즌 진출: 1군 소속이고 정규시즌 순위가 기준 안일 때 (임시 규칙, FE.md 💬G6)
export function qualifiesForPostseason(state: GameState): boolean {
  return state.level === "first_team" && rankOf(state.season.standings, state.teamCode) <= postseasonCut(state.teamCode, state.season.standings);
}

// 시즌 결산 (GAME_RULES 2.3): 기록 정리, 수상, 연봉 정산, 은퇴 권고 확인
export function finishSeason(draft: GameState): void {
  // 치료가 안 끝났으면 시즌 아웃이다. 남은 기간은 비시즌에 회복한다 (임시 규칙)
  if (draft.injury) {
    const last = draft.season.injuries[draft.season.injuries.length - 1];
    last.games -= draft.injury.gamesLeft;
    last.seasonEnding = true;
    draft.injury = null;
  }

  const contract = currentContract(draft);
  if (!serving(draft)) draft.money += contract.salary;
  const group = draft.season.standings.find((row) => row.teamCode === draft.teamCode)?.group;
  const record: SeasonRecord = {
    ...(draft.season.national ? { national: structuredClone(draft.season.national) } : {}),
    ...(draft.season.service ? { service: draft.season.service } : {}),
    ...(draft.season.allStar ? { allStar: structuredClone(draft.season.allStar) } : {}),
    seasonNo: draft.seasonNo,
    year: draft.year,
    age: draft.age,
    teamCode: draft.teamCode,
    level: draft.level,
    ovrEnd: draft.ovr,
    team: { ...draft.season.team },
    postseason: draft.season.postseason,
    champion: draft.season.champion,
    bracket: draft.season.bracket,
    rank: rankOf(draft.season.standings, draft.teamCode),
    ...(group ? { group } : {}),
    salary: serving(draft) ? 0 : contract.salary,
    batting: draft.season.batting,
    pitching: draft.season.pitching,
    injuries: draft.season.injuries,
    gamesMissed: draft.season.gamesMissed,
    awards: [],
    items: draft.season.items,
    ...(draft.season.goal ? { goal: draft.season.goal } : {}),
    ...(draft.season.goalBonus ? { goalBonus: draft.season.goalBonus } : {}),
  };
  const awards = computeAwards(record, draft);
  record.awards = awards.map((award) => award.code);
  for (const award of awards) applyEffect(draft, award.effect);
  const paid = serving(draft) ? 0 : payGoalBonus(draft);
  if (paid > 0) record.goalPaid = paid;
  draft.history.push(record);

  draft.pendingDecision = draft.age >= FORCED_RETIREMENT_AGE ? "retirement" : null;
}

export function retire(draft: GameState, reason: RetireReason): void {
  draft.careerStatus = "retired";
  draft.retireReason = reason;
  draft.transferOffers = [];
  draft.pendingDecision = null;
}

// 다음 시즌으로: 나이 +1, 성장·노쇠, 상태 갱신, 1군/퓨처스 결정, 계약 갱신
export function startNextSeason(draft: GameState, rng: Rng): void {
  draft.age++;
  draft.year++;
  draft.seasonNo++;
  applyAging(draft, rng);
  draft.status = statusAtNewSeason(rng, draft.status);

  // 이적 계약을 맺었으면 이때 새 구단으로 옮긴다
  const contract = currentContract(draft);
  draft.teamCode = contract.teamCode;
  advanceService(draft);
  const league = leagueOf(draft.teamCode);
  // 1군 보장 계약의 첫 시즌은 OVR이 모자라도 1군이다
  draft.level = draft.military?.status === "sangmu" ? "futures" : contract.callUp && contract.startSeason === draft.seasonNo ? "first_team" : levelFor(draft.ovr, league);

  if (currentContract(draft).endSeason < draft.seasonNo) {
    draft.contracts.push({
      type: "re_sign",
      teamCode: draft.teamCode,
      startSeason: draft.seasonNo,
      endSeason: draft.seasonNo,
      salary: salaryFor(draft.ovr, draft.level, league),
    });
  }

  draft.phase = "preseason";
  draft.trainingsLeft = TRAINING.perHub;
  draft.specialTrainingsLeft = 0;
  draft.pendingDecision = null;
  draft.season = newSeasonProgress(rng, league, draft.level);
  if (serving(draft)) draft.season.service = draft.military!.status as "active" | "sangmu";
  startPlannedService(draft, rng);
  if (draft.military?.status === "active") draft.trainingsLeft = 0;
}
