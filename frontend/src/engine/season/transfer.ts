import { serving } from "./military";
import { AWARD_LEAGUE_SCALE } from "@/content/awards";
import { LEAGUE_CODES, LEAGUE_TEAMS, findTeam, leagueOf, schoolLeague, type LeagueCode } from "@/content/teams";
import { FIRST_TEAM_OVR, LEAGUE_RULES, TRADE, TRANSFER, leagueOvr } from "@/content/tuning";
import { FORCED_RETIREMENT_AGE } from "../model/rules";
import { EngineError } from "../errors";
import type { GameState, Standing, TransferOffer } from "../model/types";
import { era, ops, regularBatting, regularPitching } from "@/lib/stats";
import { chance, intBetween, pick, type Rng } from "../rng/rng";
import { awardRaces } from "./awards";
import { currentContract, levelFor, salaryFor } from "./seasonSimulator";
import { postseasonCut, rankOf, simulatedStandings } from "./standings";

// 이적 제안. 시즌 결산에 해외 구단이나 같은 리그 구단의 제안이 오고, 고르면 다음 시즌부터 그 구단 소속이 된다.
// 계약 만료 시즌에만 FA 제안을 받는다. 계약 중에는 같은 리그의 트레이드 요청만 가능하다.
// 해외에서 나이가 들거나 2군으로 내려가면 출신 리그의 제안이 온다. 한국에서 자리를 잃은 베테랑에게는 대만 구단이 제안한다.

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

const higher = (a: LeagueCode, b: LeagueCode) => LEAGUE_RULES[a].ovrBonus > LEAGUE_RULES[b].ovrBonus;
// 수준이 낮은 리그부터 (대만 → 한국 → 일본 → 미국)
const BY_LEVEL = [...LEAGUE_CODES].sort((a, b) => LEAGUE_RULES[a].ovrBonus - LEAGUE_RULES[b].ovrBonus);

// 이 선수를 원하는 윗 리그 (수준이 낮은 리그부터). 상을 받은 시즌에는 OVR 기준을 낮춰 준다. 제안이 올 만한 때가 아니면 빈 목록이다
function reachableLeagues(draft: GameState, league: LeagueCode, awards: number): LeagueCode[] {
  if (draft.age > TRANSFER.maxAge) return [];
  const rating = draft.ovr + Math.min(awards, 3) * TRANSFER.awardOvrBonus;
  return BY_LEVEL.filter((next) => higher(next, league) && rating >= LEAGUE_RULES[next].offerOvr);
}

// 이 선수가 1군에서 뛸 수 있는 아래 리그
function lowerLeagues(draft: GameState, league: LeagueCode): LeagueCode[] {
  return BY_LEVEL.filter((lower) => higher(league, lower) && levelFor(draft.ovr, lower) === "first_team");
}

// 아래 리그 1군 평균보다 얼마나 앞서는지 (OVR)
function edgeIn(draft: GameState, league: LeagueCode): number {
  return draft.ovr - leagueOvr(league, "first_team");
}

export function isRichTeam(teamCode: string): boolean {
  return TRANSFER.richTeams.includes(teamCode);
}

const isWeakTeam = (teamCode: string) => (findTeam(teamCode)?.rating ?? 0) < 0;

// 핵심 선수 특별 영입 (💬G35). 지금 연봉과 시장가치 중 큰 쪽에 프리미엄을 얹되, 시장가치 × starCap을 넘지 않는다.
// 시장가치는 지금 리그·OVR로만 정하므로 특별 영입으로 옮길 때마다 연봉이 불어나지 않는다
function starOffer(draft: GameState, rng: Rng, teamCode: string): TransferOffer {
  const market = salaryFor(draft.ovr, "first_team", leagueOf(draft.teamCode));
  const edge = Math.min(TRANSFER.starMaxEdgePremium, Math.max(0, edgeIn(draft, leagueOf(teamCode))) * TRANSFER.starPremiumPerOvr);
  const premium =
    intBetween(rng, TRANSFER.starMinPremium, TRANSFER.starMaxPremium) +
    edge +
    (isRichTeam(teamCode) ? TRANSFER.richPremium : 0) +
    (isWeakTeam(teamCode) ? TRANSFER.weakTeamPremium : 0);
  const current = currentContract(draft).salary;
  const salary = Math.min((Math.max(current, market) * premium) / 100, market * TRANSFER.starCap);
  const years = intBetween(rng, TRANSFER.minYears, TRANSFER.maxYears);
  return { teamCode, years, salary: Math.round(salary / 100) * 100, star: true };
}

function wantsReturn(draft: GameState, league: LeagueCode): boolean {
  return league !== schoolLeague(draft.player.school) && (draft.level === "futures" || draft.age >= TRANSFER.returnAge);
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
  return rank > postseasonCut(draft.teamCode, draft.season.standings);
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
  const offers: TransferOffer[] = [];
  const contract = (team: string) => makeOffer(draft, rng, team, TRANSFER.minYears, TRANSFER.maxYears);

  // 윗 리그 도전: 닿을 수 있는 가장 윗 리그의 제안은 꼭 하나 넣는다. 일본을 거치지 않고 바로 미국으로 갈 수 있다
  const upper = reachableLeagues(draft, league, awards);
  if (upper.length > 0 && chance(rng, offerChance(TRANSFER.baseChance, TRANSFER.awardChance, awards, near, weakTeam))) {
    const teams = drawTeams(rng, [upper[upper.length - 1]], 1, [draft.teamCode]);
    teams.push(...drawTeams(rng, upper, intBetween(rng, 0, TRANSFER.maxOffers - 1), [draft.teamCode, ...teams]));
    offers.push(...teams.map(contract));
  }

  // 아래 리그: 나이·부진과 상관없이 그 리그 1군에서 뛸 수 있으면 리그마다 따로 뽑는다. 일부는 핵심 선수 특별 영입이다
  for (const lower of lowerLeagues(draft, league)) {
    if (!chance(rng, offerChance(TRANSFER.lowerChance, TRANSFER.lowerAwardChance, awards, near, weakTeam))) continue;
    const [team] = drawTeams(rng, [lower], 1, [draft.teamCode]);
    const star = chance(rng, TRANSFER.starShare + TRANSFER.starShareByEdge * Math.max(0, edgeIn(draft, lower)));
    offers.push(star ? starOffer(draft, rng, team) : contract(team));
  }

  // 같은 리그: 팀의 주축이면 상이 없어도 같은 리그 구단이 노린다
  const standout = standoutSeason(draft) ? TRANSFER.standoutSameLeagueChance : 0;
  const sameChance = offerChance(TRANSFER.sameLeagueChance, TRANSFER.sameLeagueAwardChance, awards, near, weakTeam) + standout;
  if (chance(rng, Math.min(TRANSFER.maxChance, sameChance))) {
    offers.push(...drawTeams(rng, [league], intBetween(rng, 1, TRANSFER.maxOffers), [draft.teamCode]).map(contract));
  }
  return offers;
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
  return league !== schoolLeague(draft.player.school) && contract.type !== "re_sign" && contract.endSeason <= draft.seasonNo;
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

// 최대 maxOffers개를 고른다. 같은 구단은 한 번만, 여러 리그에서 후보가 나오면 리그마다 하나씩 먼저 고르고(후보가 나온 순서),
// 자리가 남으면 다시 리그를 돌며 채운다. 그래서 같은 리그 구단이 자리를 다 차지해 다른 리그 제안이 사라지지 않는다
export function diversify(draft: GameState, candidates: TransferOffer[]): TransferOffer[] {
  const seen = new Set([draft.teamCode]);
  const byLeague = new Map<LeagueCode, TransferOffer[]>();
  for (const offer of candidates) {
    if (seen.has(offer.teamCode)) continue;
    seen.add(offer.teamCode);
    const league = leagueOf(offer.teamCode);
    byLeague.set(league, [...(byLeague.get(league) ?? []), offer]);
  }
  const picked: TransferOffer[] = [];
  while (picked.length < TRANSFER.maxOffers && [...byLeague.values()].some((list) => list.length > 0)) {
    for (const list of byLeague.values()) {
      const next = list.shift();
      if (next && picked.length < TRANSFER.maxOffers) picked.push(next);
    }
  }
  return picked;
}

// 이적 시장. 복귀·퓨처스 1군 보장·윗 리그 도전·아래 리그 영입·같은 리그 이적을 각각 따로 뽑아 후보로 모은 뒤 고른다.
// 한 경로가 다른 경로를 막지 않는다: 복귀 대상이라도 1군에서 뛰면 다른 리그 제안도 받을 수 있다
export function offerTransfers(draft: GameState, rng: Rng): void {
  if (serving(draft) || draft.pendingDecision) return;
  if (draft.contracts.length === 0 || currentContract(draft).endSeason > draft.seasonNo) return;
  const league = leagueOf(draft.teamCode);
  const candidates: TransferOffer[] = [];

  if (wantsReturn(draft, league) && chance(rng, TRANSFER.returnChance)) {
    const teams = drawTeams(rng, [schoolLeague(draft.player.school)], TRANSFER.returnOffers, [draft.teamCode]);
    candidates.push(...teams.map((team) => makeOffer(draft, rng, team, 1, TRANSFER.returnYears)));
  }
  if (draft.level === "futures") {
    const callUps = standoutFuturesSeason(draft) ? callUpOffers(draft, league, rng) : [];
    candidates.push(...(callUps.length > 0 ? callUps : futuresOffers(draft, rng)));
  } else if (canMove(draft, league)) {
    candidates.push(...moveOffers(draft, league, rng));
  }
  candidates.push(...taiwanOffers(draft, league, rng, TRANSFER.maxOffers));

  let offers = diversify(draft, candidates);
  if (offers.length === 0) offers = fallbackOffers(draft, league, rng);
  const renewal = renewalOffer(draft);
  if (offers.length === 0 && !renewal) return;
  draft.transferOffers = withRanks(draft, offers, rng).sort((a, b) => b.salary - a.salary);
  draft.pendingDecision = "transfer";
}

// 계약이 만료되는 시즌에 현 구단이 제시하는 1년 재계약. 기록으로 계산하므로 별도 저장하지 않는다
export function renewalOffer(state: GameState): TransferOffer | null {
  if (serving(state)) return null;
  if (state.careerStatus !== "active" || state.contracts.length === 0) return null;
  const contract = currentContract(state);
  if (contract.teamCode !== state.teamCode || contract.endSeason > state.seasonNo) return null;
  const league = leagueOf(state.teamCode);
  return { teamCode: state.teamCode, years: TRANSFER.renewalYears, salary: salaryFor(state.ovr, levelFor(state.ovr, league), league) };
}

// 제안 화면에 쓰는 "이 구단이 나를 원하는 이유" 한 줄
export function offerReason(state: GameState, offer: TransferOffer): string {
  if (offer.trade) return "트레이드 요청을 받은 구단이 남은 계약을 그대로 인수하려 해요";
  const from = leagueOf(state.teamCode);
  const to = leagueOf(offer.teamCode);
  if (offer.callUp) return to === from ? `${from === "NPB" ? "2군" : "퓨처스"}에서의 활약을 보고 1군 자리를 약속했어요` : "주전 기회를 주려고 데려가려 해요";
  if (offer.star) {
    if (isRichTeam(offer.teamCode)) return "자금력이 넉넉한 구단이 간판선수로 데려가려 해요";
    if (isWeakTeam(offer.teamCode)) return "전력 보강이 급한 구단이 중심 선수로 노려요";
    return "리그에서 손꼽히는 전력으로 보고 큰돈을 걸었어요";
  }
  if (higher(to, from)) return "더 큰 무대에서도 통할 기록으로 봐요";
  const home = schoolLeague(state.player.school);
  if (to === home && from !== home && (state.level === "futures" || state.age >= TRANSFER.returnAge)) return "출신 국가의 리그에서 뛰어 달라고 제안했어요";
  if (to === from) return state.level === "futures" ? "출전 기회를 주려는 구단이에요" : "팀 전력에 보탬이 될 선수로 봐요";
  return "1군 전력으로 쓰려고 데려가려 해요";
}

// 제안에 답한다. 고르면 다음 시즌부터의 계약을 맺어 두고, 실제 이동은 시즌이 바뀔 때 일어난다
export function decideTransfer(draft: GameState, choice: number | null): void {
  if (draft.pendingDecision !== "transfer") throw new EngineError("지금은 이적 제안이 없습니다.");
  const renewal = choice === null ? renewalOffer(draft) : null;
  if (choice !== null || renewal) {
    const offer = renewal ?? draft.transferOffers[choice!];
    if (!offer) throw new EngineError("없는 제안입니다.");
    const previous = currentContract(draft);
    if (!renewal && offer.trade) {
      if (leagueOf(offer.teamCode) !== leagueOf(draft.teamCode) || offer.teamCode === draft.teamCode || previous.endSeason <= draft.seasonNo) {
        throw new EngineError("트레이드는 계약 기간 중 같은 리그의 다른 구단하고만 할 수 있어요.");
      }
    } else if (!renewal && previous.endSeason > draft.seasonNo) {
      throw new EngineError("FA 이적은 현재 계약이 끝나는 시즌에 할 수 있어요.");
    }
    draft.contracts.push({
      type: renewal ? "re_sign" : offer.trade ? "trade" : "fa",
      teamCode: offer.teamCode,
      startSeason: draft.seasonNo + 1,
      endSeason: offer.trade ? previous.endSeason : draft.seasonNo + offer.years,
      salary: offer.trade ? previous.salary : offer.salary,
      ...(offer.callUp ? { callUp: true } : {}),
    });
  }
  draft.transferOffers = [];
  draft.pendingDecision = null;
}

// 시즌 도중 이동하면 한 시즌의 팀별 기록이 섞이므로, 첫 버전은 결산 뒤 다음 시즌 합류로 제한한다.
export function canRequestTrade(state: GameState): boolean {
  if (serving(state)) return false;
  if (state.careerStatus !== "active" || state.seasonNo === 0 || state.age >= FORCED_RETIREMENT_AGE || state.phase !== "wrap_up" || state.pendingDecision || state.pendingEvent || state.season.tradeRequested || state.contracts.length === 0) return false;
  const contract = currentContract(state);
  return contract.teamCode === state.teamCode && contract.startSeason <= state.seasonNo && contract.endSeason > state.seasonNo;
}

export function requestTrade(draft: GameState, rng: Rng): void {
  if (!canRequestTrade(draft)) throw new EngineError("계약이 남은 시즌의 결산에서 한 번만 트레이드를 요청할 수 있어요.");
  draft.season.tradeRequested = true;
  const contract = currentContract(draft);
  if (!chance(rng, TRADE.interestChance)) return;
  const teams = drawTeams(rng, [leagueOf(draft.teamCode)], TRADE.maxOffers, [draft.teamCode]);
  const offers = teams.map((teamCode) => ({ teamCode, years: contract.endSeason - draft.seasonNo, salary: contract.salary, trade: true }));
  draft.transferOffers = withRanks(draft, offers, rng);
  if (offers.length > 0) draft.pendingDecision = "transfer";
}

// 다음 시즌에 옮겨 갈 구단. 이적 계약이 없으면 null이다
export function nextTeam(state: GameState): string | null {
  // 고교 시절에는 계약이 없다
  if (state.contracts.length === 0) return null;
  const { teamCode } = currentContract(state);
  return teamCode === state.teamCode ? null : teamCode;
}
