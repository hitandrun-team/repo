import { leagueOf } from "@/content/teams";
import { ALL_STAR, LEAGUE_RULES, leagueOvr } from "@/content/tuning";
import { EngineError } from "../errors";
import { plateAppearanceRates } from "../match/batting";
import { battersFacedRates, pitchOuting } from "../match/pitching";
import { emptyBattingLine, emptyPitchingLine } from "../model/lines";
import type { AllStarRecord, GameState } from "../model/types";
import { createRng, seedToState, weightedPick } from "../rng/rng";

export function selectAllStar(draft: GameState): void {
  if (draft.seasonNo === 0 || draft.season.allStar) return;
  const ovr = draft.ovr, popularity = draft.status.popularity;
  const score = Math.min(100, Math.max(0, Math.round(((ovr - LEAGUE_RULES[leagueOf(draft.teamCode)].ovrBonus) * ALL_STAR.ovrWeight + popularity * ALL_STAR.popularityWeight) * 10) / 10));
  const games = draft.player.playerType === "batter" ? draft.season.batting?.first_half?.games ?? 0 : draft.season.pitching?.first_half?.games ?? 0;
  const minGames = draft.player.playerType === "batter" ? ALL_STAR.minBatterGames : ALL_STAR.minPitcherGames;
  const eligible = draft.level === "first_team" && games >= minGames;
  const selection = !eligible || score < ALL_STAR.reserveScore ? "none" : score >= ALL_STAR.starterScore ? "starter" : "reserve";
  draft.season.allStar = { ovr, popularity, score, selection, status: selection === "none" ? "unselected" : draft.injury ? "injured" : "pending" };
}

function exhibition(draft: GameState): Pick<AllStarRecord, "batting" | "pitching"> {
  // 참여 여부가 다음 정규시즌 타석의 난수 순서를 바꾸지 않도록 친선 경기 전용 시드를 쓴다.
  const rng = createRng(seedToState(`${draft.seed}:allstar:${draft.seasonNo}`));
  const league = leagueOvr(leagueOf(draft.teamCode), "first_team");
  if (draft.player.playerType === "pitcher") {
    const outing = pitchOuting(rng, battersFacedRates(draft.player.attributes, league), ALL_STAR.pitchingOuts, ALL_STAR.maxPitchingRuns);
    return { pitching: { ...emptyPitchingLine(), ...outing, games: 1 } };
  }
  const batting = emptyBattingLine();
  batting.games = 1;
  const rates = plateAppearanceRates(draft.player.attributes, league);
  for (let i = 0; i < ALL_STAR.battingAppearances; i++) {
    const outcome = weightedPick(rng, rates);
    batting.pa++;
    if (outcome === "bb") { batting.bb++; continue; }
    batting.ab++;
    if (outcome === "so") batting.so++;
    if (["single", "double", "triple", "hr"].includes(outcome)) batting.hits++;
    if (outcome === "double") batting.doubles++;
    if (outcome === "triple") batting.triples++;
    if (outcome === "hr") { batting.hr++; batting.runs++; batting.rbi++; }
  }
  return { batting };
}

export function decideAllStar(draft: GameState, participate: boolean): void {
  if (draft.careerStatus !== "active" || draft.phase !== "allstar" || draft.seasonNo === 0 || draft.pendingDecision || draft.pendingEvent) {
    throw new EngineError("올스타 브레이크에서 참여를 결정해 주세요.");
  }
  selectAllStar(draft);
  const record = draft.season.allStar!;
  if (record.status !== "pending") throw new EngineError("이미 올스타 참여가 정해졌어요.");
  if (draft.injury) { record.status = "injured"; return; }
  if (!participate) { record.status = "declined"; return; }
  Object.assign(record, exhibition(draft), { status: "played" });
  draft.status.popularity = Math.min(100, draft.status.popularity + ALL_STAR.participationPopularity);
  draft.status.morale = Math.min(100, draft.status.morale + ALL_STAR.participationMorale);
}
