import { SIM } from "@/content/tuning";
import { emptyPitchingLine } from "../model/lines";
import type { PitcherProfile, PitchingLine } from "../model/types";
import { chance, intBetween, poisson, weightedPick, type Rng } from "../rng/rng";
import { breakTie, clamp, factor, withOuts } from "./performance";

export type PitcherGameResult = { line: PitchingLine; teamRuns: number; opponentRuns: number };

type Attrs = PitcherProfile["attributes"];

// 상대 타자 한 명을 상대했을 때의 결과 확률 (공식은 GAME_RULES 12.3 TBD)
export function battersFacedRates(attrs: Attrs, league: number) {
  const r = SIM.rates;
  const s = SIM.pitcherScales;
  const hitSuppression =
    factor(attrs.breaking_ball, league, s.hitsByBreaking) * factor(attrs.stuff, league, s.hitsByStuff) * factor(attrs.velocity, league, s.hitsByVelocity);
  return withOuts({
    k: r.so * factor(attrs.stuff, league, s.kByStuff) * factor(attrs.velocity, league, s.kByVelocity),
    bb: r.bb / factor(attrs.control, league, s.bb),
    hr: r.hr / factor(attrs.stuff, league, s.hrByStuff) / factor(attrs.game_management, league, s.hrByManagement),
    single: r.single / hitSuppression,
    double: r.double / hitSuppression,
    triple: r.triple / hitSuppression,
  });
}

type Outing = Omit<PitchingLine, "games" | "gs" | "wins" | "losses" | "saves" | "holds" | "qs" | "cg" | "bf"> & { bf: number };

// 투구 내용. 이닝마다 누상 주자를 따라가며 실점을 센다.
// targetOuts만큼 아웃을 잡았거나 maxRuns만큼 실점하면 마운드를 내려간다.
export function pitchOuting(
  rng: Rng,
  rates: ReturnType<typeof battersFacedRates>,
  targetOuts: number,
  maxRuns: number,
): Outing {
  const outing: Outing = { bf: 0, outs: 0, hitsAllowed: 0, hrAllowed: 0, bbAllowed: 0, so: 0, runsAllowed: 0, er: 0 };
  let inningOuts = 0;
  let [first, second, third] = [false, false, false];

  while (outing.outs < targetOuts && outing.runsAllowed < maxRuns) {
    outing.bf++;
    let runs = 0;
    switch (weightedPick(rng, rates)) {
      case "k":
        outing.so++;
        outing.outs++;
        inningOuts++;
        break;
      case "out":
        // 2아웃 전 3루 주자는 희생플라이·땅볼로 들어올 수 있다
        if (inningOuts < 2 && third && chance(rng, 0.35)) {
          runs++;
          third = false;
        }
        outing.outs++;
        inningOuts++;
        break;
      case "bb":
        outing.bbAllowed++;
        if (first && second && third) runs++;
        [first, second, third] = [true, second || first, third || (first && second)];
        break;
      case "single": {
        outing.hitsAllowed++;
        let newThird = false;
        let newSecond = false;
        if (third) runs++;
        if (second) {
          if (chance(rng, 0.6)) runs++;
          else newThird = true;
        }
        if (first) {
          if (!newThird && chance(rng, 0.3)) newThird = true;
          else newSecond = true;
        }
        [first, second, third] = [true, newSecond, newThird];
        break;
      }
      case "double": {
        outing.hitsAllowed++;
        runs += Number(second) + Number(third);
        let newThird = false;
        if (first) {
          if (chance(rng, 0.4)) runs++;
          else newThird = true;
        }
        [first, second, third] = [false, true, newThird];
        break;
      }
      case "triple":
        outing.hitsAllowed++;
        runs += Number(first) + Number(second) + Number(third);
        [first, second, third] = [false, false, true];
        break;
      case "hr":
        outing.hitsAllowed++;
        outing.hrAllowed++;
        runs += 1 + Number(first) + Number(second) + Number(third);
        [first, second, third] = [false, false, false];
        break;
    }
    outing.runsAllowed += runs;
    outing.er += runs;

    if (inningOuts === 3) {
      inningOuts = 0;
      [first, second, third] = [false, false, false];
    }
  }
  return outing;
}

// 선발 등판 한 경기
export function simulateStart(rng: Rng, attrs: Attrs, league: number, stamina: number, edge = 0): PitcherGameResult {
  const tilt = edge * SIM.edgeRuns;
  const targetOuts = clamp(
    SIM.starterBaseOuts +
      Math.round((attrs.game_management - league) / 4) +
      Math.round((stamina - 80) / 10) +
      intBetween(rng, -3, 6),
    6,
    27,
  );
  const outing = pitchOuting(rng, battersFacedRates(attrs, league), targetOuts, SIM.starterMaxRuns);
  const line: PitchingLine = { ...emptyPitchingLine(), ...outing, games: 1, gs: 1 };
  line.qs = outing.outs >= 18 && outing.er <= 3 ? 1 : 0;
  // 엔진은 우천 단축·8회말 종료를 만들지 않으므로 9이닝을 모두 던진 경우가 완투다.
  line.cg = outing.outs === 27 ? 1 : 0;

  // 남은 이닝은 불펜이 던진다
  const bullpenRuns = poisson(rng, ((SIM.runsPerGame * (27 - outing.outs)) / 27) * (1 - tilt));
  const { teamRuns, opponentRuns } = breakTie(rng, poisson(rng, SIM.runsPerGame * (1 + tilt)), outing.runsAllowed + bullpenRuns);
  const teamWon = teamRuns > opponentRuns;

  // 승리: 팀이 이기고 5이닝 이상 던지며 팀 득점보다 적게 내줬을 때. 패전: 혼자 팀 득점 이상을 내줬을 때
  if (teamWon && outing.outs >= 15 && outing.runsAllowed < teamRuns) line.wins = 1;
  if (!teamWon && outing.runsAllowed > 0 && outing.runsAllowed >= teamRuns) line.losses = 1;
  return { line, teamRuns, opponentRuns };
}

// 불펜 등판 한 경기. 마무리투수면 세이브, 아니면 홀드 기회를 받는다.
export function simulateRelief(rng: Rng, attrs: Attrs, league: number, isCloser: boolean, edge = 0): PitcherGameResult {
  const tilt = edge * SIM.edgeRuns;
  const targetOuts = Number(weightedPick(rng, { "1": 10, "2": 10, "3": 60, "4": 10, "6": 10 }));
  const outing = pitchOuting(rng, battersFacedRates(attrs, league), targetOuts, 4);
  const line: PitchingLine = { ...emptyPitchingLine(), ...outing, games: 1 };

  const otherRuns = poisson(rng, ((SIM.runsPerGame * (27 - outing.outs)) / 27) * (1 - tilt));
  const { teamRuns, opponentRuns } = breakTie(rng, poisson(rng, SIM.runsPerGame * (1 + tilt)), outing.runsAllowed + otherRuns);
  const margin = teamRuns - opponentRuns;

  // 세이브·홀드·승리는 팀이 이긴 경기에서만, 패전은 진 경기에서만 나온다 (GAME_RULES 5.2 일관성)
  if (margin > 0) {
    if (isCloser && margin <= 3 && chance(rng, 0.75)) line.saves = 1;
    else if (!isCloser && margin <= 3 && chance(rng, 0.45)) line.holds = 1;
    else if (chance(rng, 0.08)) line.wins = 1;
  } else if (outing.runsAllowed > 0 && -margin <= outing.runsAllowed && chance(rng, 0.5)) {
    line.losses = 1;
  }
  return { line, teamRuns, opponentRuns };
}
