import { SIM } from "@/content/tuning";
import { emptyBattingLine } from "../model/lines";
import type { BattingLine, BatterProfile } from "../model/types";
import { chance, poisson, weightedPick, type Rng } from "../rng/rng";
import { breakTie, clamp, factor, withOuts } from "./performance";

export type BatterGameResult = { line: BattingLine; teamRuns: number; opponentRuns: number };

type Attrs = BatterProfile["attributes"];

// 타석 하나의 결과 확률. 능력치가 리그 수준보다 높을수록 좋은 결과가 늘어난다 (공식은 GAME_RULES 12.3 TBD)
export function plateAppearanceRates(attrs: Attrs, league: number) {
  const r = SIM.rates;
  const s = SIM.batterScales;
  return withOuts({
    bb: r.bb * factor(attrs.plate_discipline, league, s.bb),
    so: r.so / factor(attrs.contact, league, s.so) / factor(attrs.plate_discipline, league, s.soByDiscipline),
    hr: r.hr * factor(attrs.power, league, s.hr),
    triple: r.triple * factor(attrs.speed, league, s.triple),
    double: r.double * factor((attrs.power + attrs.contact) / 2, league, s.double),
    single: r.single * factor(attrs.contact, league, s.single) * factor(attrs.speed, league, s.singleBySpeed),
  });
}

// 타석에 들어설 때 누상 주자 수 (팀 동료가 만든 상황을 확률로 대신한다)
function runnersOn(rng: Rng): number {
  return Number(weightedPick(rng, { "0": 58, "1": 30, "2": 10, "3": 2 }));
}

function runnersScoring(rng: Rng, probability: number): number {
  let scored = 0;
  for (let i = runnersOn(rng); i > 0; i--) {
    if (chance(rng, probability)) scored++;
  }
  return scored;
}

// 타자 한 경기. 경기 결과(팀 득점·실점)와 선수 기록을 같은 흐름에서 만든다 (GAME_RULES 5.2)
export function simulateBattingGame(rng: Rng, attrs: Attrs, league: number, edge = 0): BatterGameResult {
  const rates = plateAppearanceRates(attrs, league);
  const line = emptyBattingLine();
  line.games = 1;

  const plateAppearances = Number(weightedPick(rng, { "3": 10, "4": 68, "5": 22 }));
  const speedEdge = (attrs.speed - league) / 400;

  for (let i = 0; i < plateAppearances; i++) {
    const outcome = weightedPick(rng, rates);
    line.pa++;
    // 출루했다면 몇 루에 있는지 (0 = 출루 못 함)
    let base = 0;

    switch (outcome) {
      case "bb":
        line.bb++;
        if (chance(rng, 0.02)) line.rbi++; // 만루 밀어내기
        base = 1;
        break;
      case "so":
        line.ab++;
        line.so++;
        break;
      case "out":
        line.ab++;
        if (chance(rng, 0.035)) line.rbi++; // 희생타·땅볼 타점
        break;
      case "single":
        line.ab++;
        line.hits++;
        line.rbi += runnersScoring(rng, 0.4);
        base = 1;
        break;
      case "double":
        line.ab++;
        line.hits++;
        line.doubles++;
        line.rbi += runnersScoring(rng, 0.7);
        base = 2;
        break;
      case "triple":
        line.ab++;
        line.hits++;
        line.triples++;
        line.rbi += runnersScoring(rng, 0.95);
        base = 3;
        break;
      case "hr":
        line.ab++;
        line.hits++;
        line.hr++;
        line.rbi += 1 + runnersOn(rng);
        line.runs++;
        break;
    }

    if (base === 0) continue;

    let scoreChance = [0, 0.32, 0.45, 0.65][base] + speedEdge;
    if (base === 1) {
      const attempt = clamp((attrs.speed - 55) / 120, 0, 0.35);
      if (chance(rng, attempt) && chance(rng, clamp(0.62 + (attrs.speed - 60) / 150, 0.4, 0.92))) {
        line.sb++;
        scoreChance += 0.08;
      }
    }
    if (chance(rng, clamp(scoreChance, 0.05, 0.95))) line.runs++;
  }

  // 팀 득점 = 동료들이 만든 득점 + 이 선수의 타점. 구단 전력이 앞서면 동료 득점이 늘고 상대 득점이 준다
  const tilt = edge * SIM.edgeRuns;
  const score = breakTie(
    rng,
    poisson(rng, (SIM.runsPerGame - SIM.averageBatterRbi) * (1 + tilt)) + line.rbi,
    poisson(rng, SIM.runsPerGame * (1 - tilt)),
  );
  return { line, ...score };
}
