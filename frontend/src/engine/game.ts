import { PRO_TEAMS } from "@/content/teams";
import { AGING, ECONOMY, INITIAL_STATUS, TRAINING } from "@/content/tuning";
import { EngineError } from "./errors";
import { ENGINE_VERSION, FORCED_RETIREMENT_AGE, GAMES_PER_HALF, RULES_VERSION, START_AGE } from "./model/rules";
import type { Action, CreationInput, GameLogEntry, GameState } from "./model/types";
import { calculateOvr } from "./player/attributes";
import { createPlayer, validateCreationInput } from "./player/createPlayer";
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
import { decideTransfer, offerTransfers } from "./season/transfer";

// 엔진의 진입점. 모든 진행은 "현재 상태 + 선택 → 다음 상태" 하나로 처리한다.
// 같은 시드와 같은 선택 기록이면 언제 다시 계산해도 같은 결과가 나온다.

export function createGame(seed: string, input: CreationInput): GameState {
  const errors = validateCreationInput(input);
  if (errors.length > 0) throw new EngineError(errors.join(" "));

  const rng = createRng(seedToState(seed));
  const player = createPlayer(input, rng);
  const teamCode = pick(rng, PRO_TEAMS).code;
  const ovr = calculateOvr(player);
  const level = levelFor(ovr, "KBO");
  const season = newSeasonProgress(rng, "KBO");

  return {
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
    contracts: [{ type: "rookie", teamCode, startSeason: 1, endSeason: 1, salary: salaryFor(ovr, level, "KBO") }],
    trainingsLeft: TRAINING.perHub,
    specialTrainingsLeft: 0,
    retirementRefusals: 0,
    pendingDecision: null,
    transferOffers: [],
    pendingEvent: null,
    season,
    history: [],
  };
}

// 지금 구간의 남은 경기를 치른다. 이벤트가 나오면 그 경기에서 멈추고, 답하면 이 함수로 돌아온다
function playPhase(draft: GameState, rng: Rng, log: GameLogEntry[]): void {
  if (draft.phase === "first_half") {
    playSplit(draft, "first_half", GAMES_PER_HALF, rng, log);
    if (draft.pendingEvent) return;
    draft.status = statusAtAllstar(draft.status);
    draft.phase = "allstar";
    draft.trainingsLeft = TRAINING.perHub;
    draft.specialTrainingsLeft = TRAINING.specialAtAllstar;
    return;
  }
  playSplit(draft, "second_half", GAMES_PER_HALF, rng, log);
  if (draft.pendingEvent) return;
  draft.season.postseason = qualifiesForPostseason(draft);
  if (draft.season.postseason) playPostseason(draft, rng, log);
  finishSeason(draft);
  offerTransfers(draft, rng);
  draft.phase = "wrap_up";
  draft.trainingsLeft = 0;
  draft.specialTrainingsLeft = 0;
}

// 허브에서 다음으로 넘어가면 그 사이의 진행 단계 경기를 치른다.
// 스프링캠프 → (전반기 72경기) → 올스타 브레이크 → (후반기 72경기, 포스트시즌) → 시즌 결산 → 다음 시즌
function advance(draft: GameState, rng: Rng, log: GameLogEntry[]): void {
  if (draft.pendingDecision === "retirement") {
    throw new EngineError("은퇴 권고에 먼저 답해 주세요.");
  }
  if (draft.pendingDecision === "transfer") throw new EngineError("이적 제안에 먼저 답해 주세요.");
  if (draft.pendingEvent) throw new EngineError("이벤트에 먼저 답해 주세요.");
  switch (draft.phase) {
    case "preseason":
      draft.phase = "first_half";
      playPhase(draft, rng, log);
      return;
    case "allstar":
      draft.phase = "second_half";
      playPhase(draft, rng, log);
      return;
    case "wrap_up":
      if (draft.age + 1 >= FORCED_RETIREMENT_AGE) {
        retire(draft, "forced_age");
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

// step과 같고, 이번 행동으로 치른 경기별 기록도 함께 돌려준다. 진행 화면에서 쓴다
export function stepWithLog(state: GameState, action: Action): { state: GameState; log: GameLogEntry[] } {
  if (state.careerStatus === "retired") {
    throw new EngineError("은퇴한 커리어는 더 진행할 수 없습니다.");
  }
  // 원본은 건드리지 않고 복사본(draft)을 고친 뒤 돌려준다
  const draft = structuredClone(state);
  const rng = createRng(state.rngState);
  const log: GameLogEntry[] = [];

  switch (action.type) {
    case "train":
      train(draft, action.attribute, rng, false);
      break;
    case "special_training":
      train(draft, action.attribute, rng, true);
      break;
    case "buy_item":
      buyItem(draft, action.item);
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
  }

  draft.rngState = rng.state;
  return { state: draft, log };
}

export function step(state: GameState, action: Action): GameState {
  return stepWithLog(state, action).state;
}

// 시드와 선택 기록만으로 커리어를 처음부터 다시 만든다 (버그 재현, 세이브 검사)
export function replay(seed: string, input: CreationInput, actions: Action[]): GameState {
  return actions.reduce(step, createGame(seed, input));
}
