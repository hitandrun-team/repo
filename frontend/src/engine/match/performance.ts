import { STATUS_EFFECT } from "@/content/tuning";
import type { Status } from "../model/types";
import { chance, type Rng } from "../rng/rng";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// 피로도가 이 값을 넘으면 경기력이 떨어지기 시작한다. 화면의 피로 경고도 이 값을 쓴다.
export const FATIGUE_PENALTY_FROM = STATUS_EFFECT.fatigue.from;

// 상태 하나하나가 경기력에 더하는 값. 화면에서 "컨디션 +1.4"처럼 보여 줄 때도 쓴다
export type StatusEffects = { condition: number; morale: number; stamina: number; fatigue: number; total: number };

// 상태가 경기력에 주는 영향 (GAME_RULES 3.6). 모든 능력치에 더하는 보정값 하나로 바꾼다.
// 컨디션·사기·체력이 낮거나 피로가 쌓이면 손해. 인기는 경기력에 영향이 없다.
export function statusEffects(status: Status): StatusEffects {
  const { condition, morale, stamina, fatigue } = STATUS_EFFECT;
  const parts = {
    condition: (status.condition - condition.base) * condition.weight,
    morale: (status.morale - morale.base) * morale.weight,
    stamina: (status.stamina - stamina.base) * stamina.weight,
    fatigue: -Math.max(0, status.fatigue - fatigue.from) * fatigue.weight,
  };
  const sum = parts.condition + parts.morale + parts.stamina + parts.fatigue;
  return { ...parts, total: clamp(sum, STATUS_EFFECT.min, STATUS_EFFECT.max) };
}

export function statusShift(status: Status): number {
  return statusEffects(status).total;
}

// 능력치가 리그 수준(League OVR)보다 scale만큼 높으면 2배, scale만큼 낮으면 절반이 되는 배율
export function factor(value: number, league: number, scale: number): number {
  return Math.pow(2, (value - league) / scale);
}

// 동점이면 연장전에서 한 점 차로 승부가 난다 (무승부는 다루지 않는다)
export function breakTie(rng: Rng, teamRuns: number, opponentRuns: number) {
  if (teamRuns !== opponentRuns) return { teamRuns, opponentRuns };
  return chance(rng, 0.5)
    ? { teamRuns: teamRuns + 1, opponentRuns }
    : { teamRuns, opponentRuns: opponentRuns + 1 };
}

// 아웃이 아닌 결과의 합이 너무 커지지 않게 줄이고, 나머지를 아웃으로 채운다
export function withOuts<K extends string>(rates: Record<K, number>, maxNonOut = 0.75): Record<K | "out", number> {
  const nonOut = Object.values<number>(rates).reduce((sum, rate) => sum + rate, 0);
  const scale = nonOut > maxNonOut ? maxNonOut / nonOut : 1;
  const scaled = {} as Record<K | "out", number>;
  for (const key of Object.keys(rates) as K[]) {
    scaled[key] = rates[key] * scale;
  }
  scaled.out = 1 - nonOut * scale;
  return scaled;
}
