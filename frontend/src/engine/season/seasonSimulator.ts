import { ECONOMY, FIRST_TEAM_OVR, POSTSEASON, SIM, TRAINING } from "@/content/tuning";
import { matchRole, simulateMatch, withoutPlayer } from "../match/matchSimulator";
import { addBattingLines, addPitchingLines, emptyBattingLine, emptyPitchingLine } from "../model/lines";
import { FORCED_RETIREMENT_AGE, GAMES_PER_HALF, RETIREMENT_RECOMMEND_AGE } from "../model/rules";
import type { Contract, GameLogEntry, GameState, SeasonProgress } from "../model/types";
import type { Level, RetireReason, Split } from "../model/values";
import { applyAging } from "../progression/aging";
import { rollInjury } from "../progression/injury";
import { intBetween, type Rng } from "../rng/rng";
import { statusAfterGame, statusAtNewSeason } from "./status";

// GAME_RULES 5.1의 SeasonSimulator: 일정에 따라 경기를 하나씩 MatchSimulator로 돌리고 기록을 쌓는다.
// 이 파일의 함수들은 step()이 복사해 둔 상태(draft)를 직접 고친다.

const SPLIT_START: Record<Split, number> = {
  first_half: 0,
  second_half: GAMES_PER_HALF,
  postseason: GAMES_PER_HALF * 2,
};

export function newSeasonProgress(rng: Rng): SeasonProgress {
  return {
    team: { wins: 0, losses: 0 },
    postseason: false,
    rotationSlot: intBetween(rng, 0, SIM.rotationSize - 1),
    injuries: [],
    gamesMissed: 0,
  };
}

export function salaryFor(ovr: number, level: Level): number {
  if (level === "futures") return ECONOMY.minSalary;
  return Math.max(ECONOMY.minSalary, ECONOMY.minSalary + (ovr - ECONOMY.salaryBaseOvr) * ECONOMY.salaryPerOvrAboveBase);
}

export function levelFor(ovr: number): Level {
  return ovr >= FIRST_TEAM_OVR ? "first_team" : "futures";
}

export function currentContract(state: GameState): Contract {
  return state.contracts[state.contracts.length - 1];
}

// 한 기록 구간(전반기·후반기·포스트시즌)의 경기를 모두 치른다. 경기별 기록은 log에 쌓는다
export function playSplit(draft: GameState, split: Split, games: number, rng: Rng, log: GameLogEntry[]): void {
  let batting = emptyBattingLine();
  let pitching = emptyPitchingLine();

  for (let i = 0; i < games; i++) {
    const gameNumber = SPLIT_START[split] + i;
    const missed = draft.injury !== null;
    // 부상 중이면 결장한다. 기록은 남지 않고 피로만 회복된다 (GAME_RULES 5.2)
    const result = draft.injury
      ? withoutPlayer(rng)
      : simulateMatch(rng, {
          player: draft.player,
          status: draft.status,
          level: draft.level,
          ovr: draft.ovr,
          gameNumber,
          rotationSlot: draft.season.rotationSlot,
        });
    if (result.batting) batting = addBattingLines(batting, result.batting);
    if (result.pitching) pitching = addPitchingLines(pitching, result.pitching);
    if (split !== "postseason") {
      if (result.teamWon) draft.season.team.wins++;
      else draft.season.team.losses++;
    }
    draft.status = statusAfterGame(rng, draft.status, result, draft.level);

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
      batting: result.batting,
      pitching: result.pitching,
    });
  }

  if (draft.player.playerType === "batter") {
    draft.season.batting = { ...draft.season.batting, [split]: batting };
  } else {
    draft.season.pitching = { ...draft.season.pitching, [split]: pitching };
  }
}

// 포스트시즌 진출: 1군 소속이고 팀 승률이 기준 이상일 때 (임시 규칙, FE.md 💬G6)
export function qualifiesForPostseason(state: GameState): boolean {
  const { wins, losses } = state.season.team;
  return state.level === "first_team" && wins / (wins + losses) >= POSTSEASON.minWinPct;
}

// 시즌 결산 (GAME_RULES 2.3): 기록 정리, 연봉 정산, 은퇴 권고 확인
export function finishSeason(draft: GameState): void {
  // 치료가 안 끝났으면 시즌 아웃이다. 남은 기간은 비시즌에 회복한다 (임시 규칙)
  if (draft.injury) {
    const last = draft.season.injuries[draft.season.injuries.length - 1];
    last.games -= draft.injury.gamesLeft;
    last.seasonEnding = true;
    draft.injury = null;
  }

  const contract = currentContract(draft);
  draft.money += contract.salary;
  draft.history.push({
    seasonNo: draft.seasonNo,
    year: draft.year,
    age: draft.age,
    teamCode: draft.teamCode,
    level: draft.level,
    ovrEnd: draft.ovr,
    team: { ...draft.season.team },
    postseason: draft.season.postseason,
    salary: contract.salary,
    batting: draft.season.batting,
    pitching: draft.season.pitching,
    injuries: draft.season.injuries,
    gamesMissed: draft.season.gamesMissed,
  });

  const nextAge = draft.age + 1;
  draft.pendingDecision =
    draft.age >= RETIREMENT_RECOMMEND_AGE && nextAge < FORCED_RETIREMENT_AGE ? "retirement" : null;
}

export function retire(draft: GameState, reason: RetireReason): void {
  draft.careerStatus = "retired";
  draft.retireReason = reason;
  draft.pendingDecision = null;
}

// 다음 시즌으로: 나이 +1, 성장·노쇠, 상태 갱신, 1군/퓨처스 결정, 계약 갱신
export function startNextSeason(draft: GameState, rng: Rng): void {
  draft.age++;
  draft.year++;
  draft.seasonNo++;
  applyAging(draft, rng);
  draft.status = statusAtNewSeason(rng, draft.status);
  draft.level = levelFor(draft.ovr);

  if (currentContract(draft).endSeason < draft.seasonNo) {
    draft.contracts.push({
      type: "re_sign",
      teamCode: draft.teamCode,
      startSeason: draft.seasonNo,
      endSeason: draft.seasonNo,
      salary: salaryFor(draft.ovr, draft.level),
    });
  }

  draft.phase = "preseason";
  draft.trainingsLeft = TRAINING.perHub;
  draft.specialTrainingsLeft = 0;
  draft.pendingDecision = null;
  draft.season = newSeasonProgress(rng);
}
