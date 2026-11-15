import { initialMilitary, applySangmu, enlist, selectNational, decideNational, acknowledgeNational, deferMilitary, militaryDecisionDue, finishActiveSeason } from "./season/military";
import { MILITARY } from "@/content/tuning";
import { JAPAN_TEAMS, PRO_TEAMS, schoolLeague } from "@/content/teams";
import { AGING, ECONOMY, INITIAL_STATUS, TRAINING } from "@/content/tuning";
import { EngineError } from "./errors";
import { ENGINE_VERSION, FORCED_RETIREMENT_AGE, GAMES_PER_HALF, RULES_VERSION, START_AGE } from "./model/rules";
import type { Action, CreationInput, GameLogEntry, GameState } from "./model/types";
import { calculateOvr } from "./player/attributes";
import { createPlayer, validateCreationInput } from "./player/createPlayer";
import { raisePotential } from "./progression/potential";
import { chooseGoal } from "./season/goals";
import { choosePath } from "./season/postCareer";
import { buyItem } from "./progression/shop";
import { train } from "./progression/training";
import { createRng, pick, seedToState, type Rng } from "./rng/rng";
import {
  finishSeason,
  levelFor,
  newSeasonProgress,
  playSplit,
  qualifiesForPostseason,
  retire,
  salaryFor,
  startNextSeason,
} from "./season/seasonSimulator";
import { resolveEvent } from "./season/events";
import { playPostseason } from "./season/postseason";
import { statusAtAllstar } from "./season/status";
import { decideTransfer, offerTransfers, requestTrade } from "./season/transfer";
import { decideAllStar, selectAllStar } from "./season/allStar";
import { holdDraft, isHighSchool, playTournaments, startProCareer } from "./season/highSchool";

// 엔진의 진입점. 모든 진행은 "현재 상태 + 선택 → 다음 상태" 하나로 처리한다.
// 같은 시드와 같은 선택 기록이면 언제 다시 계산해도 같은 결과가 나온다.

// 프로 1시즌부터 시작하는 커리어. 구단은 무작위다. 고교 시즌이 생기기 전의 시작 방식이고, 테스트에서 프로 경기만 볼 때 쓴다
export function createGame(seed: string, input: CreationInput): GameState {
  const errors = validateCreationInput(input);
  if (errors.length > 0) throw new EngineError(errors.join(" "));

  const rng = createRng(seedToState(seed));
  const player = createPlayer(input, rng);
  const league = schoolLeague(input.school);
  const teamCode = pick(rng, league === "NPB" ? JAPAN_TEAMS : PRO_TEAMS).code;
  const ovr = calculateOvr(player);
  const level = levelFor(ovr, league);
  const season = newSeasonProgress(rng, league, level);

  return {
    military: initialMilitary(input.school),
    formatVersion: 1,
    engineVersion: ENGINE_VERSION,
    rulesVersion: RULES_VERSION,
    seed,
    rngState: rng.state,
    player,
    status: { ...INITIAL_STATUS },
    ovr,
    injury: null,
    careerStatus: "active",
    retireReason: null,
    seasonNo: 1,
    year: ECONOMY.startYear,
    age: START_AGE,
    phase: "preseason",
    teamCode,
    level,
    money: ECONOMY.startMoney,
    contracts: [{ type: "rookie", teamCode, startSeason: 1, endSeason: 1, salary: salaryFor(ovr, level, league) }],
    trainingsLeft: TRAINING.perHub,
    specialTrainingsLeft: 0,
    retirementRefusals: 0,
    coupons: 0,
    potentialLevel: 0,
    potentialFails: 0,
    potentialTries: [],
    potentialLog: [],
    pendingDecision: null,
    transferOffers: [],
    pendingEvent: null,
    season,
    history: [],
    highSchool: null,
  };
}

// 고3 시즌부터 시작하는 커리어 (화면에서 새 선수를 만들 때). 출신 학교 소속으로 대회를 치르고,
// 신인 드래프트에서 뽑힌 구단으로 프로에 들어간다. 계약은 드래프트 뒤에 맺는다
export function createCareer(seed: string, input: CreationInput): GameState {
  const errors = validateCreationInput(input);
  if (errors.length > 0) throw new EngineError(errors.join(" "));

  const rng = createRng(seedToState(seed));
  const player = createPlayer(input, rng);
  const ovr = calculateOvr(player);
  // 고교 시절에는 순위표를 쓰지 않지만 형식을 맞추려고 그해 프로 순위표를 둔다
  const season = newSeasonProgress(rng, schoolLeague(input.school));

  return {
    military: initialMilitary(input.school),
    formatVersion: 1,
    engineVersion: ENGINE_VERSION,
    rulesVersion: RULES_VERSION,
    seed,
    rngState: rng.state,
    player,
    status: { ...INITIAL_STATUS },
    ovr,
    injury: null,
    careerStatus: "active",
    retireReason: null,
    seasonNo: 0,
    year: ECONOMY.startYear - 1,
    age: START_AGE - 1,
    phase: "preseason",
    teamCode: input.school,
    level: "futures",
    money: ECONOMY.startMoney,
    contracts: [],
    trainingsLeft: TRAINING.perHub,
    specialTrainingsLeft: 0,
    retirementRefusals: 0,
    coupons: 0,
    potentialLevel: 0,
    potentialFails: 0,
    potentialTries: [],
    potentialLog: [],
    pendingDecision: null,
    transferOffers: [],
    pendingEvent: null,
    season,
    history: [],
    highSchool: { school: input.school, tournaments: [], draft: null },
  };
}

// 지금 구간의 남은 경기를 치른다. 이벤트가 나오면 그 경기에서 멈추고, 답하면 이 함수로 돌아온다
function playPhase(draft: GameState, rng: Rng, log: GameLogEntry[]): void {
  if (draft.phase === "first_half") {
    if (isHighSchool(draft)) playTournaments(draft, "first_half", rng, log);
    else playSplit(draft, "first_half", GAMES_PER_HALF, rng, log);
    if (draft.pendingEvent) return;
    draft.status = statusAtAllstar(draft.status);
    draft.phase = "allstar";
    selectAllStar(draft);
    selectNational(draft);
    draft.trainingsLeft = TRAINING.perHub;
    draft.specialTrainingsLeft = TRAINING.specialAtAllstar;
    return;
  }
  if (isHighSchool(draft)) {
    playTournaments(draft, "second_half", rng, log);
    holdDraft(draft, rng);
  } else {
    playSplit(draft, "second_half", GAMES_PER_HALF, rng, log);
    if (draft.pendingEvent) return;
    draft.season.postseason = qualifiesForPostseason(draft);
    if (draft.season.postseason) playPostseason(draft, rng, log);
    finishSeason(draft);
    offerTransfers(draft, rng);
  }
  draft.phase = "wrap_up";
  draft.trainingsLeft = 0;
  draft.specialTrainingsLeft = 0;
}

// 허브에서 다음으로 넘어가면 그 사이의 진행 단계 경기를 치른다.
// 스프링캠프 → (전반기 72경기) → 올스타 브레이크 → (후반기 72경기, 포스트시즌) → 시즌 결산 → 다음 시즌
function advance(draft: GameState, rng: Rng, log: GameLogEntry[]): void {
  if (draft.phase === "wrap_up" && !isHighSchool(draft) && draft.age >= FORCED_RETIREMENT_AGE) {
    retire(draft, "forced_age");
    return;
  }
  if (draft.pendingDecision === "retirement") {
    throw new EngineError("은퇴 권고에 먼저 답해 주세요.");
  }
  if (draft.pendingDecision === "transfer") throw new EngineError("이적 제안에 먼저 답해 주세요.");
  if (draft.pendingEvent) throw new EngineError("이벤트에 먼저 답해 주세요.");
  if (draft.phase === "preseason" && draft.military?.status === "pending" && draft.age >= MILITARY.deadline) enlist(draft, rng);
  if (draft.military?.status === "active" && draft.phase === "preseason") {
    finishActiveSeason(draft);
    return;
  }
  if (draft.season.national?.status === "played" && draft.season.national.reviewed === false) throw new EngineError("대표팀 경기 결과를 먼저 확인해 주세요.");
  if (draft.phase === "allstar" && draft.season.national?.status === "pending") decideNational(draft, false);
  if (militaryDecisionDue(draft)) {
    // 예전 advance 행동도 재생 가능하게 한다. 화면은 팝업으로 명시적 선택을 받는다.
    if (draft.age + 1 >= MILITARY.deadline && !draft.military?.planned) enlist(draft, rng);
    deferMilitary(draft);
  }
  switch (draft.phase) {
    case "preseason":
      draft.phase = "first_half";
      playPhase(draft, rng, log);
      return;
    case "allstar":
      // 후반기로 바로 넘어가는 선택은 남아 있는 친선 경기 참여를 사양한 것으로 남긴다.
      if (!isHighSchool(draft)) {
        if (draft.season.allStar?.status === "pending") decideAllStar(draft, false);
      }
      draft.phase = "second_half";
      playPhase(draft, rng, log);
      return;
    case "wrap_up":
      if (isHighSchool(draft)) {
        startProCareer(draft, rng);
        return;
      }
      startNextSeason(draft, rng);
      return;
    default:
      throw new EngineError("지금 단계에서는 진행할 수 없습니다.");
  }
}

// 은퇴 권고에 대한 답: "은퇴한다" 또는 "더 뛸 수 있다" (GAME_RULES 2.4)
function decideRetirement(draft: GameState, wantsToRetire: boolean): void {
  if (draft.pendingDecision !== "retirement") {
    throw new EngineError("지금은 은퇴 권고가 없습니다.");
  }
  if (draft.age >= FORCED_RETIREMENT_AGE) {
    if (!wantsToRetire) throw new EngineError("만 40세 시즌을 마치면 은퇴해야 해요.");
    retire(draft, "forced_age");
    return;
  }
  if (wantsToRetire) {
    retire(draft, "voluntary");
    return;
  }
  draft.retirementRefusals++;
  if (draft.retirementRefusals === 1) {
    draft.status = { ...draft.status, morale: Math.min(100, draft.status.morale + AGING.refusalMoraleBonus) };
  }
  draft.pendingDecision = null;
}

// 자진 은퇴를 할 수 있는지. 프로 5시즌 이상 마친 시즌 결산에서만 된다 (시즌 도중에는 그 시즌 기록이 남지 않으므로 막는다)
export function canRetire(state: GameState): boolean {
  return state.careerStatus === "active" && state.phase === "wrap_up" && !isHighSchool(state) && state.history.length >= 5;
}

// 자진 은퇴 (FE.md 💬G28). 은퇴 권고나 이적 제안에 답하지 않았어도 그만둘 수 있다
function retireNow(draft: GameState): void {
  if (!canRetire(draft)) throw new EngineError("은퇴는 프로 5시즌 이상 마친 시즌 결산에서만 할 수 있습니다.");
  draft.transferOffers = [];
  retire(draft, draft.age >= FORCED_RETIREMENT_AGE ? "forced_age" : "voluntary");
}

// step과 같고, 이번 행동으로 치른 경기별 기록도 함께 돌려준다. 진행 화면에서 쓴다
export function stepWithLog(state: GameState, action: Action): { state: GameState; log: GameLogEntry[] } {
  // 은퇴한 커리어는 은퇴 후 진로 고르기만 할 수 있다 (💬G39)
  if (state.careerStatus === "retired" && action.type !== "choose_path") {
    throw new EngineError("은퇴한 커리어는 더 진행할 수 없습니다.");
  }
  // 예전 세이브에 이적 제안이 남아 있어도 의무 은퇴 나이에는 계약을 더 맺지 않는다.
  if (state.careerStatus === "active" && state.phase === "wrap_up" && state.age >= FORCED_RETIREMENT_AGE && !["retire", "retirement_decision", "advance"].includes(action.type)) {
    throw new EngineError("만 40세 시즌을 마치면 은퇴해야 해요.");
  }
  // 원본은 건드리지 않고 복사본(draft)을 고친 뒤 돌려준다
  const draft = structuredClone(state);
  const rng = createRng(state.rngState);
  const log: GameLogEntry[] = [];

  if (draft.military?.status === "active" && !["advance", "retire"].includes(action.type)) throw new EngineError("현역 복무 중에는 경기에 참여하거나 훈련할 수 없어요.");
  switch (action.type) {
    case "defer_military": deferMilitary(draft); break;
    case "national_acknowledge": acknowledgeNational(draft); break;
    case "apply_sangmu": applySangmu(draft, rng); break;
    case "enlist": enlist(draft, rng); break;
    case "national_decision": decideNational(draft, action.participate); break;
    case "allstar_decision":
      decideAllStar(draft, action.participate);
      break;
    case "request_trade":
      requestTrade(draft, rng);
      break;
    case "train":
      train(draft, action.attribute, rng, false);
      break;
    case "special_training":
      train(draft, action.attribute, rng, true);
      break;
    case "buy_item":
      buyItem(draft, action.item);
      break;
    case "choose_path":
      choosePath(draft, action.path);
      break;
    case "choose_goal":
      chooseGoal(draft, action.goal);
      break;
    case "raise_potential":
      raisePotential(draft, action.method, rng);
      break;
    case "advance":
      advance(draft, rng, log);
      break;
    case "event_choice":
      resolveEvent(draft, action.option, rng);
      playPhase(draft, rng, log);
      break;
    case "retirement_decision":
      decideRetirement(draft, action.retire);
      break;
    case "transfer_decision":
      decideTransfer(draft, action.offer);
      break;
    case "retire":
      retireNow(draft);
      break;
  }

  draft.rngState = rng.state;
  return { state: draft, log };
}

export function step(state: GameState, action: Action): GameState {
  return stepWithLog(state, action).state;
}

// 시드와 선택 기록만으로 커리어를 처음부터 다시 만든다 (버그 재현, 세이브 검사).
// highSchool이면 고3 시즌부터, 아니면 프로 1시즌부터 시작한 커리어로 본다
export function replay(seed: string, input: CreationInput, actions: Action[], highSchool = false): GameState {
  return actions.reduce(step, highSchool ? createCareer(seed, input) : createGame(seed, input));
}
