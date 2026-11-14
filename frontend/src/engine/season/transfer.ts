import { AWARD_LEAGUE_SCALE } from "@/content/awards";
import { LEAGUE_TEAMS, leagueOf, type LeagueCode } from "@/content/teams";
import { FIRST_TEAM_OVR, LEAGUE_RULES, TRANSFER } from "@/content/tuning";
import { EngineError } from "../errors";
import type { GameState, Standing, TransferOffer } from "../model/types";
import { era, ops, regularBatting, regularPitching } from "@/lib/stats";
import { chance, intBetween, pick, type Rng } from "../rng/rng";
import { awardRaces } from "./awards";
import { currentContract, levelFor, salaryFor } from "./seasonSimulator";
import { postseasonCut, rankOf, simulatedStandings } from "./standings";

// 이적 제안. 시즌 결산에 해외 구단이나 같은 리그 구단의 제안이 오고, 고르면 다음 시즌부터 그 구단 소속이 된다.
// 계약 기간이 남아 있어도 온다. 입단하면 남은 계약은 새 계약으로 바뀐다.
// 해외에서 나이가 들거나 퓨처스로 내려가면 국내 복귀 제안이 온다. 한국에서 자리를 잃은 베테랑에게는 대만 구단이 제안한다.

// callUp이면 첫 시즌 1군을 보장하므로 연봉도 1군 기준이다
function makeOffer(draft: GameState, rng: Rng, teamCode: string, minYears: number, maxYears: number, callUp = false): TransferOffer {
  const league = leagueOf(teamCode);
  const base = salaryFor(draft.ovr, callUp ? "first_team" : levelFor(draft.ovr, league), league);
  const percent = intBetween(rng, TRANSFER.minSalaryPercent, TRANSFER.maxSalaryPercent);
  const offer = { teamCode, years: intBetween(rng, minYears, maxYears), salary: Math.round((base * percent) / 10000) * 100 };
  return callUp ? { ...offer, callUp: true } : offer;
}

// 겹치지 않게 구단을 뽑는다. except에 든 구단은 빼고, 남은 구단보다 많이 뽑지 않는다
function drawTeams(rng: Rng, leagues: LeagueCode[], count: number, except: string[]): string[] {
  const pool = leagues.flatMap((league) => LEAGUE_TEAMS[league].map((team) => team.code)).filter((team) => !except.includes(team));
  const teams: string[] = [];
  for (let i = 0; i < Math.min(count, pool.length + teams.length); i++) {
    const team = pick(rng, pool);
    pool.splice(pool.indexOf(team), 1);
    teams.push(team);
  }
  return teams;
}

// 이 선수를 원하는 윗 리그. 상을 받은 시즌에는 OVR 기준을 낮춰 준다. 제안이 올 만한 때가 아니면 빈 목록이다
function reachableLeagues(draft: GameState, league: LeagueCode, awards: number): LeagueCode[] {
  if (draft.age > TRANSFER.maxAge) return [];
  const rating = draft.ovr + Math.min(awards, 3) * TRANSFER.awardOvrBonus;
  return LEAGUE_RULES[league].next.filter((next) => rating >= LEAGUE_RULES[next].offerOvr);
}

function wantsReturn(draft: GameState, league: LeagueCode): boolean {
  return league !== "KBO" && (draft.level === "futures" || draft.age >= TRANSFER.returnAge);
}

function awardCount(draft: GameState): number {
  return draft.history[draft.history.length - 1].awards.length;
}

// 팀 성적과 상관없이 내 기록이 좋은 1군 시즌인지 (팀의 주축, 💬G30). 리그 수준이 높으면 기준을 그만큼 고친다
export function standoutSeason(draft: GameState): boolean {
  const record = draft.history[draft.history.length - 1];
  if (!record || record.level !== "first_team") return false;
  const scale = AWARD_LEAGUE_SCALE[leagueOf(record.teamCode)];
  if (draft.player.playerType === "batter") {
    const line = regularBatting(record);
    return line.pa >= TRANSFER.standoutMinPa && (ops(line) ?? 0) >= TRANSFER.standoutOps * (scale.ops ?? 1);
  }
  const line = regularPitching(record);
  const starter = draft.player.position === "SP";
  const minOuts = starter ? TRANSFER.standoutStarterOuts : TRANSFER.standoutRelieverOuts;
  const maxEra = (starter ? TRANSFER.standoutStarterEra : TRANSFER.standoutRelieverEra) * (scale.era ?? 1);
  return line.outs >= minOuts && (era(line) ?? 99) <= maxEra;
}

// 놓쳤지만 아깝게 놓친 타이틀 수 (어림 순위가 기준 안, 💬G29). 3개까지 센다
export function nearTitles(draft: GameState): number {
  const record = draft.history[draft.history.length - 1];
  if (!record) return 0;
  const near = awardRaces(record, draft).filter((race) => !race.won && race.rank !== null && race.rank <= TRANSFER.nearTitleRank);
  return Math.min(3, near.length);
}

// 가을야구에 못 나간 팀. 다른 구단들이 이 팀의 주축을 노린다
function onWeakTeam(draft: GameState): boolean {
  const rank = draft.history[draft.history.length - 1].rank ?? 0;
  return rank > postseasonCut(draft.teamCode);
}

// 국내 구단은 정해진 시즌을 채우거나, 상을 받을 만큼 잘해야 움직인다. 약팀 선수는 더 일찍 움직인다
function canMove(draft: GameState, league: LeagueCode): boolean {
  if (league !== "KBO" || draft.seasonNo >= TRANSFER.minSeasons || awardCount(draft) > 0) return true;
  if (standoutSeason(draft) && draft.seasonNo >= TRANSFER.standoutMinSeasons) return true;
  return onWeakTeam(draft) && draft.seasonNo >= TRANSFER.weakTeamMinSeasons;
}

// 퓨처스 선수에게 다른 국내 구단이 기회를 준다
function futuresOffers(draft: GameState, rng: Rng): TransferOffer[] {
  if (draft.seasonNo < TRANSFER.futuresMinSeasons || !chance(rng, TRANSFER.futuresChance)) return [];
  const teams = drawTeams(rng, ["KBO"], intBetween(rng, 1, 2), [draft.teamCode]);
  return teams.map((team) => makeOffer(draft, rng, team, 1, TRANSFER.returnYears));
}

// 퓨처스에서 뛰어난 시즌이었는지: 퓨처스 상을 받았거나 기록이 기준을 넘었다
export function standoutFuturesSeason(draft: GameState): boolean {
  const record = draft.history[draft.history.length - 1];
  if (!record || record.level !== "futures") return false;
  if (record.awards.some((code) => code.startsWith("futures_"))) return true;
  if (draft.player.playerType === "batter") {
    const line = regularBatting(record);
    return line.pa >= TRANSFER.callUpMinPa && (ops(line) ?? 0) >= TRANSFER.callUpMinOps;
  }
  const line = regularPitching(record);
  return line.outs >= TRANSFER.callUpMinOuts && (era(line) ?? 99) <= TRANSFER.callUpMaxEra;
}

// 1군 보장 제안. 같은 리그 구단이 1군 연봉을 주고 데려간다
function callUpOffers(draft: GameState, league: LeagueCode, rng: Rng): TransferOffer[] {
  if (!chance(rng, TRANSFER.callUpChance)) return [];
  const teams = drawTeams(rng, [league], intBetween(rng, 1, 2), [draft.teamCode]);
  return teams.map((teamCode) => {
    const base = salaryFor(draft.ovr, "first_team", league);
    const percent = intBetween(rng, TRANSFER.minSalaryPercent, TRANSFER.maxSalaryPercent);
    const years = intBetween(rng, 1, TRANSFER.returnYears);
    return { teamCode, years, salary: Math.round((base * percent) / 10000) * 100, callUp: true };
  });
}

// 상을 많이 받은 시즌일수록, 타이틀을 아깝게 놓쳤을수록, 약팀에 있을수록 제안이 온다
function offerChance(base: number, perAward: number, awards: number, near: number, weakTeam: boolean): number {
  return Math.min(TRANSFER.maxChance, base + perAward * awards + TRANSFER.nearTitleChance * near + (weakTeam ? TRANSFER.weakTeamChance : 0));
}

function moveOffers(draft: GameState, league: LeagueCode, rng: Rng): TransferOffer[] {
  const awards = awardCount(draft);
  const near = nearTitles(draft);
  const weakTeam = onWeakTeam(draft);
  const teams: string[] = [];

  const leagues = reachableLeagues(draft, league, awards);
  if (leagues.length > 0 && chance(rng, offerChance(TRANSFER.baseChance, TRANSFER.awardChance, awards, near, weakTeam))) {
    // 닿을 수 있는 가장 윗 리그의 제안은 꼭 하나 넣는다. 일본을 거치지 않고 바로 미국으로 갈 수 있다
    teams.push(...drawTeams(rng, [leagues[leagues.length - 1]], 1, [draft.teamCode]));
    teams.push(...drawTeams(rng, leagues, intBetween(rng, 0, TRANSFER.maxOffers - 1), [draft.teamCode, ...teams]));
  }
  const room = TRANSFER.maxOffers - teams.length;
  // 팀의 주축이면 상이 없어도 같은 리그 구단이 노린다
  const standout = standoutSeason(draft) ? TRANSFER.standoutSameLeagueChance : 0;
  if (room > 0 && chance(rng, Math.min(TRANSFER.maxChance, offerChance(TRANSFER.sameLeagueChance, TRANSFER.sameLeagueAwardChance, awards, near, weakTeam) + standout))) {
    teams.push(...drawTeams(rng, [league], intBetween(rng, 1, room), [draft.teamCode]));
  }
  return teams.map((team) => makeOffer(draft, rng, team, TRANSFER.minYears, TRANSFER.maxYears));
}

// 한국에서 서른이 넘어 퓨처스에 있거나 1군 기준을 겨우 넘는 선수, 또는 퓨처스에 오래 머문 선수. 대만 구단이 주전 자리를 제안한다
function taiwanOffers(draft: GameState, league: LeagueCode, rng: Rng, room: number): TransferOffer[] {
  const fading =
    draft.age >= TRANSFER.taiwanAge && (draft.level === "futures" || draft.ovr < FIRST_TEAM_OVR + TRANSFER.taiwanOvrMargin);
  const recent = draft.history.slice(-TRANSFER.taiwanStuckSeasons);
  const stuck = recent.length === TRANSFER.taiwanStuckSeasons && recent.every((record) => record.level === "futures");
  if (league !== "KBO" || room <= 0 || !(fading || stuck) || !chance(rng, TRANSFER.taiwanChance)) return [];
  const teams = drawTeams(rng, ["CPBL"], intBetween(rng, 1, Math.min(2, room)), [draft.teamCode]);
  // 주전 기회를 주는 제안이라 OVR이 대만 1군 기준에 못 미쳐도 첫 시즌은 1군에서 뛴다 (💬G34)
  return teams.map((team) => makeOffer(draft, rng, team, 1, TRANSFER.returnYears, true));
}

// 해외에서 맺은 계약이 이번 시즌으로 끝났는지. 해마다 1년씩 맺는 재계약은 빼서 매년 뜨지 않게 한다
function overseasDealEnds(draft: GameState, league: LeagueCode): boolean {
  const contract = currentContract(draft);
  return league !== "KBO" && contract.type !== "re_sign" && contract.endSeason <= draft.seasonNo;
}

// 해외 계약이 끝났는데 제안이 없으면 OVR이 맞는 한국·일본 구단이 제안한다. 지금 리그는 뺀다
function fallbackOffers(draft: GameState, league: LeagueCode, rng: Rng): TransferOffer[] {
  if (!overseasDealEnds(draft, league)) return [];
  const leagues = (["NPB", "KBO"] as LeagueCode[]).filter(
    (option) => option !== league && draft.ovr >= LEAGUE_RULES[option].offerOvr,
  );
  if (leagues.length === 0) return [];
  // 리그마다 하나씩 넣고, 남은 자리는 아무 리그에서나 채운다
  const teams = leagues.flatMap((option) => drawTeams(rng, [option], 1, [draft.teamCode]));
  teams.push(...drawTeams(rng, leagues, Math.max(0, TRANSFER.fallbackOffers - teams.length), [draft.teamCode, ...teams]));
  return teams.map((team) => makeOffer(draft, rng, team, 1, TRANSFER.fallbackMaxYears));
}

// 제안한 구단의 지난 시즌 순위를 붙인다. 지금 리그는 실제 순위표를, 다른 리그는 전력으로 치러 본 순위표를 쓴다
function withRanks(draft: GameState, offers: TransferOffer[], rng: Rng): TransferOffer[] {
  const tables = new Map<LeagueCode, Standing[]>([[leagueOf(draft.teamCode), draft.season.standings]]);
  return offers.map((offer) => {
    const league = leagueOf(offer.teamCode);
    if (!tables.has(league)) tables.set(league, simulatedStandings(rng, league));
    return { ...offer, rank: rankOf(tables.get(league) ?? [], offer.teamCode) };
  });
}

export function offerTransfers(draft: GameState, rng: Rng): void {
  if (draft.pendingDecision) return;
  const league = leagueOf(draft.teamCode);
  let offers: TransferOffer[] = [];

  if (wantsReturn(draft, league)) {
    if (chance(rng, TRANSFER.returnChance)) {
      const teams = drawTeams(rng, ["KBO"], TRANSFER.returnOffers, [draft.teamCode]);
      offers = teams.map((team) => makeOffer(draft, rng, team, 1, TRANSFER.returnYears));
    }
  } else if (draft.level === "futures") {
    offers = standoutFuturesSeason(draft) ? callUpOffers(draft, league, rng) : [];
    if (offers.length === 0) offers = futuresOffers(draft, rng);
  } else if (canMove(draft, league)) {
    offers = moveOffers(draft, league, rng);
  }
  offers = [...offers, ...taiwanOffers(draft, league, rng, TRANSFER.maxOffers - offers.length)];
  if (offers.length === 0) offers = fallbackOffers(draft, league, rng);

  if (offers.length === 0) return;
  draft.transferOffers = withRanks(draft, offers, rng).sort((a, b) => b.salary - a.salary);
  draft.pendingDecision = "transfer";
}

// 제안에 답한다. 고르면 다음 시즌부터의 계약을 맺어 두고, 실제 이동은 시즌이 바뀔 때 일어난다
export function decideTransfer(draft: GameState, choice: number | null): void {
  if (draft.pendingDecision !== "transfer") throw new EngineError("지금은 이적 제안이 없습니다.");
  if (choice !== null) {
    const offer = draft.transferOffers[choice];
    if (!offer) throw new EngineError("없는 제안입니다.");
    const target = leagueOf(offer.teamCode);
    draft.contracts.push({
      // 윗 해외 리그로 가면 해외 진출, 같은 리그나 국내 복귀(대만에서 한국으로 오는 것도)는 FA 계약이다
      type: target !== "KBO" && LEAGUE_RULES[leagueOf(draft.teamCode)].next.includes(target) ? "posting" : "fa",
      teamCode: offer.teamCode,
      startSeason: draft.seasonNo + 1,
      endSeason: draft.seasonNo + offer.years,
      salary: offer.salary,
      ...(offer.callUp ? { callUp: true } : {}),
    });
  }
  draft.transferOffers = [];
  draft.pendingDecision = null;
}

// 다음 시즌에 옮겨 갈 구단. 이적 계약이 없으면 null이다
export function nextTeam(state: GameState): string | null {
  // 고교 시절에는 계약이 없다
  if (state.contracts.length === 0) return null;
  const { teamCode } = currentContract(state);
  return teamCode === state.teamCode ? null : teamCode;
}
