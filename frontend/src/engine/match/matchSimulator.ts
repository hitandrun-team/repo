import type { LeagueCode } from "@/content/teams";
import { SIM, leagueOvr } from "@/content/tuning";
import type { BattingLine, PitchingLine, Player, Status } from "../model/types";
import type { Level } from "../model/values";
import { chance, type Rng } from "../rng/rng";
import { simulateBattingGame } from "./batting";
import { statusShift } from "./performance";
import { simulateRelief, simulateStart } from "./pitching";

// GAME_RULES 5.1의 MatchSimulator: 경기 하나의 결과와 이 선수의 경기 기록을 만든다.
// 입력은 선수의 능력치·상태·OVR과 고정된 League OVR뿐이다 (GAME_RULES 5.3).

export type MatchContext = {
  player: Player;
  status: Status;
  league: LeagueCode;
  level: Level;
  ovr: number;
  // 시즌 안에서 몇 번째 경기인지 (0부터). 선발 로테이션 계산에 쓴다
  gameNumber: number;
  rotationSlot: number;
  // 오늘 상대보다 우리 구단 전력이 앞선 정도
  edge: number;
};

export type MatchResult = {
  appeared: boolean;
  teamWon: boolean;
  batting?: BattingLine;
  pitching?: PitchingLine;
};

export type MatchRole = "batter" | "starter" | "reliever";

// 이 경기에서 맡은 역할. 피로와 부상 확률이 역할에 따라 다르다
export function matchRole(result: MatchResult): MatchRole {
  if (result.batting) return "batter";
  return result.pitching?.gs ? "starter" : "reliever";
}

function shiftAttributes<T extends Record<string, number>>(attributes: T, shift: number): T {
  const shifted = { ...attributes };
  for (const key of Object.keys(shifted) as (keyof T)[]) {
    shifted[key] = (shifted[key] + shift) as T[keyof T];
  }
  return shifted;
}

// 이 선수가 나오지 않은 경기. 팀 전력은 시뮬레이션에 쓰지 않으므로 승패는 반반이다.
export function withoutPlayer(rng: Rng, edge = 0): MatchResult {
  return { appeared: false, teamWon: chance(rng, 0.5 + edge) };
}

export function simulateMatch(rng: Rng, context: MatchContext): MatchResult {
  const { player, status, level, ovr, edge } = context;
  const league = leagueOvr(context.league, level);
  const shift = statusShift(status);

  if (player.playerType === "batter") {
    const result = simulateBattingGame(rng, shiftAttributes(player.attributes, shift), league, player.position, edge);
    return { appeared: true, teamWon: result.teamRuns > result.opponentRuns, batting: result.line };
  }

  const attrs = shiftAttributes(player.attributes, shift);
  if (player.position === "SP") {
    if (context.gameNumber % SIM.rotationSize !== context.rotationSlot) return withoutPlayer(rng, edge);
    const result = simulateStart(rng, attrs, league, status.stamina, edge);
    return { appeared: true, teamWon: result.teamRuns > result.opponentRuns, pitching: result.line };
  }

  if (!chance(rng, SIM.relieverAppearance)) return withoutPlayer(rng, edge);
  const isCloser = ovr >= league + SIM.closerOvrMargin;
  const result = simulateRelief(rng, attrs, league, isCloser, edge);
  return { appeared: true, teamWon: result.teamRuns > result.opponentRuns, pitching: result.line };
}
