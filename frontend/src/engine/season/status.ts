import { INITIAL_STATUS, SIM, STATUS_DRIFT, STATUS_EFFECT } from "@/content/tuning";
import { clamp } from "../match/performance";
import { matchRole, type MatchResult } from "../match/matchSimulator";
import type { SeasonBoost, Status } from "../model/types";
import type { Level } from "../model/values";
import { intBetween, type Rng } from "../rng/rng";

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function tidy(status: Status): Status {
  return {
    condition: round1(clamp(status.condition, 30, 100)),
    morale: round1(clamp(status.morale, 20, 100)),
    popularity: round1(clamp(status.popularity, 0, 100)),
    stamina: round1(clamp(status.stamina, 0, 100)),
    fatigue: round1(clamp(status.fatigue, 0, 100)),
  };
}

function wasGoodGame(result: MatchResult): boolean {
  const b = result.batting;
  if (b) return b.hits >= 2 || b.hr > 0;
  const p = result.pitching;
  if (!p) return false;
  return p.wins + p.saves + p.holds > 0 || (p.gs === 1 && p.outs >= 18 && p.runsAllowed <= 3);
}

function wasBadGame(result: MatchResult): boolean {
  const b = result.batting;
  if (b) return b.ab >= 4 && b.hits === 0;
  const p = result.pitching;
  if (!p) return false;
  return p.losses > 0 || p.runsAllowed >= 4;
}

// 경기 하나가 끝난 뒤 상태 변화 (FE.md 💬G26)
export function statusAfterGame(
  rng: Rng,
  status: Status,
  result: MatchResult,
  level: Level,
  boost: SeasonBoost,
): Status {
  const drift = STATUS_DRIFT;
  const next = { ...status };
  if (result.appeared) {
    const role = matchRole(result);
    next.fatigue += SIM.fatiguePerGame[role];
    next.stamina -= role === "starter" ? 2 : 0.3;
    if (wasGoodGame(result)) {
      next.morale += drift.moraleGoodGame;
      next.popularity += level === "first_team" ? 0.4 : 0.1;
    } else if (wasBadGame(result)) {
      next.morale -= drift.moraleBadGame;
    }
  }
  // 팀이 이기면 더그아웃 분위기가 살고, 지면 가라앉는다
  next.morale += result.teamWon ? drift.moraleTeamWin : -drift.moraleTeamLoss;
  next.fatigue -= SIM.recoveryPerGame + (boost.recovery ?? 0);
  // 컨디션은 매일 오르내리며 며칠씩 좋거나 나쁜 흐름을 탄다. 피로가 쌓이면 평소 수준이 내려가고, 아이템은 평소 수준을 올린다
  const tired = Math.max(0, next.fatigue - STATUS_EFFECT.fatigue.from) * drift.conditionFatigueDrag;
  const usual = STATUS_EFFECT.condition.base + (boost.condition ?? 0) - tired;
  next.condition += intBetween(rng, -drift.conditionNoise, drift.conditionNoise) + (usual - next.condition) * drift.conditionPull;
  // 사기는 천천히 평소 수준으로 돌아온다
  next.morale += (STATUS_EFFECT.morale.base + (boost.morale ?? 0) - next.morale) * drift.moralePull;
  return tidy(next);
}

// 올스타 브레이크: 쉬면서 피로와 체력을 회복한다
export function statusAtAllstar(status: Status): Status {
  return tidy({
    ...status,
    fatigue: status.fatigue - SIM.allstarRecovery,
    stamina: status.stamina + 30,
    condition: (status.condition + 75) / 2,
  });
}

// 새 시즌: 피로·체력은 처음으로, 사기와 인기는 일부 이어진다
export function statusAtNewSeason(rng: Rng, status: Status): Status {
  return tidy({
    condition: INITIAL_STATUS.condition + intBetween(rng, -5, 5),
    morale: (status.morale + INITIAL_STATUS.morale) / 2,
    popularity: status.popularity * 0.9,
    stamina: INITIAL_STATUS.stamina,
    fatigue: INITIAL_STATUS.fatigue,
  });
}
