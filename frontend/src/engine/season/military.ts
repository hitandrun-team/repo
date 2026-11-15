import { leagueOf, schoolCountry } from "@/content/teams";
import { MILITARY } from "@/content/tuning";
import { batterWar, pitcherWar, regularBatting, regularPitching } from "@/lib/stats";
import { EngineError } from "../errors";
import type { GameState, MilitaryState, NationalRecord, SplitLines } from "../model/types";
import { START_AGE } from "../model/rules";
import { chance, createRng, seedToState, type Rng } from "../rng/rng";
import { simulateMatch } from "../match/matchSimulator";
import { newSeasonProgress } from "./seasonSimulator";

export function initialMilitary(school: string): MilitaryState {
  return { status: schoolCountry(school) === "KR" ? "pending" : "not_required", applications: [] };
}
export function serving(game: GameState): boolean {
  return game.military?.status === "active" || game.military?.status === "sangmu";
}
export function militaryLabel(game: GameState): string {
  const labels = { pending: "미필", active: "현역 복무", sangmu: "상무 복무", completed: "병역 이행 완료", exempt: "국가대표 메달 · 병역 면제", not_required: "병역 대상 아님", legacy: "기존 커리어 · 병역 적용 제외" };
  return labels[game.military?.status ?? initialMilitary(game.player.school).status];
}
function performance(game: GameState, lines?: SplitLines): number {
  if (!lines) return 0;
  return game.player.playerType === "batter" ? batterWar(regularBatting(lines), game.player.position) * MILITARY.performanceWeights.batter : pitcherWar(regularPitching(lines), game.player.position) * MILITARY.performanceWeights[game.player.position];
}
export function sangmuChance(game: GameState): number {
  const last = game.history.at(-1);
  // 퓨처스의 낮은 상대 수준으로 합격률이 과도하게 높아지지 않도록 성적 기여를 절반만 반영한다.
  const score = performance(game, last) * (last?.level === "futures" ? 0.5 : 1);
  return Math.min(MILITARY.maxChance, Math.max(MILITARY.minChance, MILITARY.baseChance + score * MILITARY.perPerformance));
}
export function militaryDecisionDue(game: GameState): boolean {
  const age = game.age + 1;
  return game.careerStatus === "active" && game.seasonNo > 0 && game.phase === "wrap_up" && !game.pendingDecision && !game.pendingEvent && game.military?.status === "pending" && age >= MILITARY.minAge && age <= MILITARY.deadline && game.military.decisionSeason !== game.seasonNo;
}
export function canApplySangmu(game: GameState): boolean {
  const available = militaryDecisionDue(game) || (game.phase === "preseason" && game.age >= MILITARY.minAge && game.age <= MILITARY.deadline);
  return game.careerStatus === "active" && game.seasonNo > 0 && available && game.military?.status === "pending" && !game.military.planned && !game.military.applications.some(a => a.seasonNo === game.seasonNo);
}
export function deferMilitary(game: GameState): void {
  if (!militaryDecisionDue(game)) throw new EngineError("지금은 병역 진로를 결정할 단계가 아니에요.");
  if (!game.military!.planned && game.age + 1 >= MILITARY.deadline) throw new EngineError("다음 시즌에는 입대해야 해요. 상무 또는 현역을 선택해 주세요.");
  game.military!.decisionSeason = game.seasonNo;
}
export function startPlannedService(game: GameState, rng: Rng): void {
  const planned = game.military?.planned;
  if (!planned) return;
  delete game.military!.planned;
  beginService(game, rng, planned);
}
function beginService(game: GameState, rng: Rng, status: "active" | "sangmu"): void {
  const military = game.military!;
  military.status = status;
  military.startSeason = game.seasonNo;
  military.returnTeam = game.teamCode;
  // 복무 두 시즌은 원소속 계약의 잔여 기간에서 빼지 않는다. 프로 연봉도 지급하지 않는다.
  for (const contract of game.contracts) {
    if (contract.endSeason >= game.seasonNo) {
      contract.endSeason += MILITARY.seasons;
      if (contract.startSeason > game.seasonNo) contract.startSeason += MILITARY.seasons;
    }
  }
  if (status === "sangmu") { game.teamCode = "sangmu_phoenix"; game.level = "futures"; }
  const previous = game.season;
  game.season = newSeasonProgress(rng, leagueOf(game.teamCode), game.level);
  if (status === "sangmu") {
    game.season.items = previous.items;
    game.season.goal = previous.goal;
    game.season.goalBonus = previous.goalBonus;
  }
  game.season.service = status;
  game.trainingsLeft = status === "sangmu" ? game.trainingsLeft : 0;
  game.specialTrainingsLeft = 0;
  game.transferOffers = [];
  game.pendingDecision = null;
}
export function applySangmu(game: GameState, rng: Rng): void {
  if (!canApplySangmu(game)) throw new EngineError("상무 지원은 미필 선수의 만 21~28세 시즌 시작 전에 한 번만 가능해요.");
  const probability = sangmuChance(game);
  const accepted = chance(rng, probability);
  game.military!.applications.push({ seasonNo: game.seasonNo, chance: probability, accepted });
  if (accepted) {
    if (game.phase === "wrap_up") game.military!.planned = "sangmu";
    else beginService(game, rng, "sangmu");
  }
}
export function enlist(game: GameState, rng: Rng): void {
  if (militaryDecisionDue(game) && !game.military!.planned) { game.military!.planned = "active"; return; }
  if (game.careerStatus !== "active" || game.seasonNo === 0 || game.phase !== "preseason" || game.military?.status !== "pending" || game.age < MILITARY.minAge) throw new EngineError("지금은 입영을 선택할 수 없어요.");
  beginService(game, rng, "active");
}
export function advanceService(game: GameState): void {
  if (!serving(game)) return;
  if (game.seasonNo >= game.military!.startSeason! + MILITARY.seasons) {
    game.teamCode = game.military!.returnTeam!;
    game.military!.status = "completed";
  } else if (game.military!.status === "sangmu") game.teamCode = "sangmu_phoenix";
}
export function finishActiveSeason(game: GameState): void {
  game.history.push({ seasonNo: game.seasonNo, year: game.year, age: game.age, teamCode: game.teamCode,
    level: game.level, ovrEnd: game.ovr, team: { wins: 0, losses: 0 }, postseason: false, champion: false,
    bracket: [], rank: null, salary: 0, injuries: [], gamesMissed: 0, awards: [], items: [], service: "active" });
  game.phase = "wrap_up";
  game.trainingsLeft = 0;
  game.specialTrainingsLeft = 0;
  game.injury = null;
}
export function nationalLabel(record: NationalRecord): string {
  return record.competition === "olympics" ? "올림픽" : "아시안게임";
}
export function selectNational(game: GameState): void {
  if (game.seasonNo === 0 || schoolCountry(game.player.school) !== "KR" || serving(game) || game.season.national) return;
  // 사용자 기획 일정: 올림픽 2028/2032, 아시안게임 2030/2034부터 4년마다 열린다.
  const competition = game.year >= 2028 && game.year % 4 === 0 ? "olympics" : game.year >= 2030 && game.year % 4 === 2 ? "asian_games" : null;
  if (!competition) return;
  const score = Math.round((game.ovr + performance(game, game.season) * MILITARY.nationalPerformanceWeight) * 10) / 10;
  const games = game.player.playerType === "batter" ? regularBatting(game.season).games : regularPitching(game.season).games;
  const prospect = game.military?.status === "pending" && game.age >= START_AGE && game.age <= MILITARY.nationalProspectMaxAge;
  const selected = games > 0 && (prospect || (game.level === "first_team" && score >= MILITARY.nationalMinScore));
  game.season.national = { competition, score, status: !selected ? "unselected" : game.injury ? "injured" : "pending" };
}
export function decideNational(game: GameState, participate: boolean): void {
  const record = game.season.national;
  if (game.careerStatus !== "active" || game.phase !== "allstar" || record?.status !== "pending" || game.pendingEvent || game.pendingDecision) throw new EngineError("국가대표 차출에 지금 답할 수 없어요.");
  if (!participate) { record.status = "declined"; return; }
  if (game.injury) { record.status = "injured"; return; }
  const rng = createRng(seedToState(`${game.seed}:national:${game.year}`));
  // 올림픽 난수·경기 흐름은 그대로 두고 아시안게임만 별도 시드로 우승 경로를 보정한다.
  const supported = record.competition === "asian_games" && chance(createRng(seedToState(`${game.seed}:asian-support:${game.year}`)), MILITARY.asianGoldFloor);
  record.games = [];
  const opponents = ["대만", "일본", "미국", "일본"];
  for (let i = 0; i < 4; i++) {
    const context = { player: game.player, status: game.status, ovr: game.ovr,
      // 짧은 대표팀 대회에서 선발은 조별 첫 경기와 메달전에 등판한다.
      gameNumber: i === 3 ? 5 : i, rotationSlot: 0, edge: MILITARY.nationalEdge, league: "NPB" as const, level: "first_team" as const };
    let result = simulateMatch(rng, context);
    // 승리 경기 자체를 뽑아 개인 기록과 팀 결과를 일치시킨다. 화면에서 결과만 뒤집지 않는다.
    while (supported && i >= 2 && !result.teamWon) result = simulateMatch(rng, context);
    record.games.push({ opponent: opponents[i], stage: i < 2 ? "group" : i === 2 ? "semi" : "medal", won: result.teamWon,
      ...(result.batting ? { batting: result.batting } : {}), ...(result.pitching ? { pitching: result.pitching } : {}) });
  }
  // 압축한 조별리그 다음 준결승과 메달전을 치르는 게임 모형이다.
  const final = record.games[2].won;
  record.medal = record.games[3].won ? final ? "gold" : "bronze" : final ? "silver" : "none";
  record.reviewed = false;
  record.status = "played";
  game.status.popularity = Math.min(100, game.status.popularity + MILITARY.nationalPopularity);
  if (game.military?.status === "pending" && (record.medal === "gold" || (record.competition === "olympics" && record.medal !== "none"))) game.military.status = "exempt";
}

export function acknowledgeNational(game: GameState): void {
  if (game.phase !== "allstar" || game.season.national?.status !== "played" || game.season.national.reviewed) throw new EngineError("확인할 대표팀 경기 결과가 없어요.");
  game.season.national.reviewed = true;
}
