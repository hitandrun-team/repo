import { LEAGUE_TEAMS, leagueOf, type LeagueCode } from "@/content/teams";
import { LEAGUE_RULES, TRANSFER } from "@/content/tuning";
import { EngineError } from "../errors";
import type { GameState, TransferOffer } from "../model/types";
import { chance, intBetween, pick, type Rng } from "../rng/rng";
import { currentContract, levelFor, salaryFor } from "./seasonSimulator";

// 해외 진출. 계약이 끝나는 시즌 결산에 제안이 오고, 고르면 다음 시즌부터 그 구단 소속이 된다.
// 해외에서 나이가 들거나 퓨처스로 내려가면 국내 복귀 제안이 온다.

function makeOffer(draft: GameState, rng: Rng, teamCode: string, minYears: number, maxYears: number): TransferOffer {
  const league = leagueOf(teamCode);
  const base = salaryFor(draft.ovr, levelFor(draft.ovr, league), league);
  const percent = intBetween(rng, TRANSFER.minSalaryPercent, TRANSFER.maxSalaryPercent);
  return { teamCode, years: intBetween(rng, minYears, maxYears), salary: Math.round((base * percent) / 10000) * 100 };
}

// 겹치지 않게 구단을 뽑는다
function drawTeams(rng: Rng, leagues: LeagueCode[], count: number): string[] {
  const pool = leagues.flatMap((league) => LEAGUE_TEAMS[league].map((team) => team.code));
  const teams: string[] = [];
  for (let i = 0; i < count; i++) {
    const team = pick(rng, pool);
    pool.splice(pool.indexOf(team), 1);
    teams.push(team);
  }
  return teams;
}

// 이 선수를 원하는 윗 리그. 제안이 올 만한 때가 아니면 빈 목록이다
function reachableLeagues(draft: GameState, league: LeagueCode): LeagueCode[] {
  if (draft.level === "futures" || draft.age > TRANSFER.maxAge) return [];
  if (league === "KBO" && draft.seasonNo < TRANSFER.minSeasons) return [];
  return LEAGUE_RULES[league].next.filter((next) => draft.ovr >= LEAGUE_RULES[next].offerOvr);
}

function wantsReturn(draft: GameState, league: LeagueCode): boolean {
  return league !== "KBO" && (draft.level === "futures" || draft.age >= TRANSFER.returnAge);
}

export function offerTransfers(draft: GameState, rng: Rng): void {
  if (draft.pendingDecision || currentContract(draft).endSeason > draft.seasonNo) return;
  const league = leagueOf(draft.teamCode);
  let offers: TransferOffer[] = [];

  if (wantsReturn(draft, league)) {
    const teams = drawTeams(rng, ["KBO"], TRANSFER.returnOffers);
    offers = teams.map((team) => makeOffer(draft, rng, team, 1, TRANSFER.returnYears));
  } else {
    const leagues = reachableLeagues(draft, league);
    const won = draft.history[draft.history.length - 1].awards.length > 0;
    if (leagues.length > 0 && chance(rng, TRANSFER.baseChance + (won ? TRANSFER.awardChance : 0))) {
      const teams = drawTeams(rng, leagues, intBetween(rng, 1, TRANSFER.maxOffers));
      offers = teams.map((team) => makeOffer(draft, rng, team, TRANSFER.minYears, TRANSFER.maxYears));
    }
  }

  if (offers.length === 0) return;
  draft.transferOffers = offers.sort((a, b) => b.salary - a.salary);
  draft.pendingDecision = "transfer";
}

// 제안에 답한다. 고르면 다음 시즌부터의 계약을 맺어 두고, 실제 이동은 시즌이 바뀔 때 일어난다
export function decideTransfer(draft: GameState, choice: number | null): void {
  if (draft.pendingDecision !== "transfer") throw new EngineError("지금은 이적 제안이 없습니다.");
  if (choice !== null) {
    const offer = draft.transferOffers[choice];
    if (!offer) throw new EngineError("없는 제안입니다.");
    draft.contracts.push({
      type: leagueOf(offer.teamCode) === "KBO" ? "fa" : "posting",
      teamCode: offer.teamCode,
      startSeason: draft.seasonNo + 1,
      endSeason: draft.seasonNo + offer.years,
      salary: offer.salary,
    });
  }
  draft.transferOffers = [];
  draft.pendingDecision = null;
}

// 다음 시즌에 옮겨 갈 구단. 이적 계약이 없으면 null이다
export function nextTeam(state: GameState): string | null {
  const { teamCode } = currentContract(state);
  return teamCode === state.teamCode ? null : teamCode;
}
