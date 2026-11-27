import { leagueOf } from "@/content/teams";
import { ALL_STAR, ALL_STAR_EVENTS, type AllStarEventId, LEAGUE_RULES, leagueOvr } from "@/content/tuning";
import { EngineError } from "../errors";
import { plateAppearanceRates } from "../match/batting";
import { battersFacedRates, pitchOuting } from "../match/pitching";
import { emptyBattingLine, emptyPitchingLine } from "../model/lines";
import type { AllStarEvent, AllStarRecord, GameState } from "../model/types";
import { createRng, seedToState, weightedPick } from "../rng/rng";

const clampStatus = (value: number): number => Math.min(100, Math.max(0, value));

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

// 친선 경기 뒤 벌어지는 브레이크 이벤트 한 장면을 고른다. 참여 여부·순서가 정규시즌 난수를 건드리지 않도록 전용 시드를 쓴다.
// highlight(MVP·홈런왕)는 좋은 성적, flop(홈런레이스 꼴찌)은 부진, pitch(스피드건)는 투수에게만 열리고, fun 퍼포먼스는 누구에게나 뜬다.
function pickAllStarEvent(draft: GameState, record: AllStarRecord): AllStarEvent {
  const rng = createRng(seedToState(`${draft.seed}:allstar-event:${draft.seasonNo}`));
  const bat = record.batting, pit = record.pitching;
  const type = draft.player.playerType === "batter" ? "batter" : "pitcher";
  const greatBatting = !!bat && bat.hr >= 1;
  const solidBatting = !!bat && bat.hits >= 2;
  const greatPitching = !!pit && pit.runsAllowed === 0 && pit.so >= 1;
  const weights = {} as Record<AllStarEventId, number>;
  for (const ev of ALL_STAR_EVENTS) {
    if (ev.only && ev.only !== type) continue;
    let open = false;
    if (ev.tier === "fun") open = true;
    else if (ev.tier === "pitch") open = !!pit;
    else if (ev.tier === "flop") open = !!bat && bat.hits === 0;
    else if (ev.tier === "highlight") open = ev.id === "mvp" ? greatBatting || solidBatting || greatPitching : greatBatting;
    if (open) weights[ev.id] = ev.weight;
  }
  const picked = weightedPick(rng, weights);
  const def = ALL_STAR_EVENTS.find((ev) => ev.id === picked)!;
  return { id: def.id, image: def.image, title: def.title, popularity: def.popularity, morale: def.morale };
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
  // 이벤트 효과가 기본 참가 보상을 대신한다. 홈런레이스 꼴찌·망한 퍼포먼스는 사기가 깎일 수 있어 하한을 둔다.
  const event = pickAllStarEvent(draft, record);
  record.event = event;
  draft.status.popularity = clampStatus(draft.status.popularity + event.popularity);
  draft.status.morale = clampStatus(draft.status.morale + event.morale);
}
