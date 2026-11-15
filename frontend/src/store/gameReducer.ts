import { DEFAULT_GEAR, DEFAULT_LOOK } from "@/content/appearance";
import { MLB_CELEBRATION_AWARDS } from "@/content/awards";
import { SCHOOLS, leagueOf } from "@/content/teams";
import {
  BATTER_ARCHETYPES,
  BATTER_POSITIONS,
  ENGINE_VERSION,
  EngineError,
  PITCHER_ARCHETYPES,
  PITCHER_POSITIONS,
  createCareer,
  isHighSchool,
  replay,
  step,
  stepWithLog,
  suggestAction,
  type Action,
  type CreationInput,
  type GameLogEntry,
  type GameState,
  type Level,
  type PlayerType,
} from "@/engine";
import { deepEqual } from "@/lib/deepEqual";
import type { SaveFile } from "@/storage/saveFile";

// 게임 화면 전체가 함께 쓰는 상태. 화면은 사용자 행동을 이벤트로 보내고, 계산은 전부 엔진(step)이 한다.

// 진행 팝업이 보여 줄 내용. 결과는 이미 계산돼서 저장됐고, 팝업은 그것을 천천히 보여 주기만 한다.
// 이벤트에 답하면 남은 경기가 log 뒤에 이어 붙는다
export type Playback = { before: GameState; log: GameLogEntry[] };

// 유형을 바꿨다가 돌아와도 그 유형에서 고른 값이 남는다
type RoleDraft = Pick<CreationInput, "position" | "archetype">;

export type GameStore = {
  // 브라우저 저장소를 읽기 전에는 화면을 그리지 않는다 (새 선수 폼이 잠깐 보이는 것을 막는다)
  ready: boolean;
  input: CreationInput;
  roleDrafts: Partial<Record<PlayerType, RoleDraft>>;
  // 커리어를 만들 때 쓴 입력과 시드. 선택 기록과 함께 있으면 언제든 다시 계산할 수 있다
  createdWith: CreationInput | null;
  game: GameState | null;
  // 바로 전 진행 직전의 능력치. 화면에서 ▲▼ 변화량을 보여 줄 때만 쓴다
  changeFrom: GameState["player"]["attributes"] | null;
  playback: Playback | null;
  // 시즌 결산 팝업을 띄울지
  seasonSummary: boolean;
  // 시즌이 바뀌며 1군·퓨처스가 달라졌을 때 알릴 새 소속
  levelChange: Level | null;
  // 메이저리그 주요 수상 축하 팝업. 닫으면 시즌 결산 팝업이 뜬다
  celebration: boolean;
  // 방금 새 커리어를 만들었다. 경기 화면에서 로그인 권유 팝업을 한 번 띄운다 (FE.md 5.3)
  welcome: boolean;
  actions: Action[];
  message: string | null;
  replayCheck: "same" | "different" | "other_engine" | null;
};

export type GameEvent =
  | { type: "ready"; message: string | null }
  | { type: "restore"; save: SaveFile }
  | { type: "notice"; message: string }
  | { type: "edit"; input: Partial<CreationInput> }
  | { type: "edit_reset" }
  | { type: "create"; seed: string }
  | { type: "act"; action: Action }
  // 경기가 없는 선택을 한 번에 처리한다. 훈련 확인에서 쓴다
  | { type: "act_all"; actions: Action[] }
  | { type: "auto"; stopAt: "wrap_up" | "decision" }
  | { type: "playback_end" }
  | { type: "summary_open" }
  | { type: "summary_close" }
  | { type: "level_change_close" }
  | { type: "celebration_close" }
  | { type: "welcome_close" }
  | { type: "verify" }
  | { type: "reset" };

const INITIAL_INPUT: CreationInput = {
  name: "",
  playerType: "batter",
  position: "SS",
  archetype: "contact",
  throws: "right",
  bats: "right",
  school: SCHOOLS[0].code,
  look: DEFAULT_LOOK,
  gear: DEFAULT_GEAR,
};

export const INITIAL_STORE: GameStore = {
  ready: false,
  input: INITIAL_INPUT,
  roleDrafts: {},
  createdWith: null,
  game: null,
  changeFrom: null,
  playback: null,
  seasonSummary: false,
  levelChange: null,
  celebration: false,
  welcome: false,
  actions: [],
  message: null,
  replayCheck: null,
};

// 한 번에 너무 오래 돌지 않게 막는 안전장치 (한 시즌은 10걸음 안팎)
const AUTO_STEP_LIMIT = 400;

function withError(state: GameStore, error: unknown): GameStore {
  if (error instanceof EngineError) return { ...state, message: error.message };
  throw error;
}

function firstRoleDraft(playerType: PlayerType): RoleDraft {
  return playerType === "batter"
    ? { position: BATTER_POSITIONS[0], archetype: BATTER_ARCHETYPES[0] }
    : { position: PITCHER_POSITIONS[0], archetype: PITCHER_ARCHETYPES[0] };
}

// 변화구형은 언더핸드로 던지는 모습을 기본으로 한다. 다른 유형으로 바꾸면 오버핸드로 돌아온다
function withArchetypeDelivery(input: CreationInput, next: CreationInput): CreationInput {
  if (next.archetype === input.archetype) return next;
  const { pitcher } = next.gear;
  if (next.archetype === "breaking") {
    return { ...next, gear: { ...next.gear, pitcher: { ...pitcher, delivery: "underhand" } } };
  }
  if (input.archetype === "breaking" && pitcher.delivery === "underhand") {
    return { ...next, gear: { ...next.gear, pitcher: { ...pitcher, delivery: "overhand" } } };
  }
  return next;
}

// 유형을 바꾸면 지금 값을 맡겨 두고, 그 유형에서 고른 값이나 첫 값을 꺼낸다. 외형은 그대로 둔다
function editInput(state: GameStore, change: Partial<CreationInput>): GameStore {
  const { input, roleDrafts } = state;
  const next = withArchetypeDelivery(input, { ...input, ...change });
  if (!change.playerType || change.playerType === input.playerType) return { ...state, input: next };

  const { position, archetype } = input;
  const drafts = { ...roleDrafts, [input.playerType]: { position, archetype } };
  const draft = drafts[change.playerType] ?? firstRoleDraft(change.playerType);
  return { ...state, input: { ...next, ...draft }, roleDrafts: drafts };
}

// 예전 투수 MVP도 기록을 보존해 축하한다. 새 시즌의 MLB 투수 대표상은 사이영상이다.
export function celebratesMvp(game: GameState | null): boolean {
  const record = game?.history[game.history.length - 1];
  if (!game || !record || record.seasonNo !== game.seasonNo) return false;
  return leagueOf(record.teamCode) === "MLB" && record.awards.some((code) => MLB_CELEBRATION_AWARDS.has(code));
}

// 고교에서 프로로 넘어갈 때는 드래프트 팝업이 소속을 알려 주므로 따로 띄우지 않는다
function levelChangeOf(before: GameState, after: GameState): Level | null {
  if (isHighSchool(before) || before.military?.status === "sangmu" || after.military?.status === "sangmu") return null;
  return after.seasonNo !== before.seasonNo && after.level !== before.level ? after.level : null;
}

// 추천 선택으로 여러 걸음을 진행한다. 결산에 닿거나, 은퇴 권고나 이적 제안이 나오거나, 은퇴하면 멈춘다
function runAuto(game: GameState, actions: Action[], stopAt: "wrap_up" | "decision") {
  let current = game;
  const log = [...actions];
  for (let i = 0; i < AUTO_STEP_LIMIT; i++) {
    if (current.careerStatus === "retired" || current.pendingDecision) break;
    const action = suggestAction(current);
    current = step(current, action);
    log.push(action);
    if (stopAt === "wrap_up" && current.phase === "wrap_up") break;
  }
  return { game: current, actions: log };
}

export function gameReducer(state: GameStore, event: GameEvent): GameStore {
  try {
    switch (event.type) {
      case "ready":
        return { ...state, ready: true, message: event.message };
      case "restore":
        return {
          ...state,
          ready: true,
          createdWith: event.save.createdWith,
          game: event.save.state,
          changeFrom: null,
          // 이벤트에 답하기 전에 닫았다면 그 이벤트부터 이어 간다
          playback: event.save.state.pendingEvent ? { before: event.save.state, log: [] } : null,
          seasonSummary: false,
          welcome: false,
          actions: event.save.actions,
          message: null,
          replayCheck: null,
        };
      case "notice":
        return { ...state, message: event.message };
      case "edit":
        return { ...editInput(state, event.input), message: null };
      case "edit_reset": {
        const { playerType } = state.input;
        return {
          ...state,
          input: { ...INITIAL_INPUT, playerType, ...firstRoleDraft(playerType) },
          roleDrafts: {},
          message: null,
        };
      }
      case "create":
        return {
          ...state,
          createdWith: state.input,
          game: createCareer(event.seed, state.input),
          changeFrom: null,
          playback: null,
          seasonSummary: false,
          welcome: true,
          actions: [],
          message: null,
          replayCheck: null,
        };
      case "act": {
        if (!state.game) return state;
        const { state: game, log } = stepWithLog(state.game, event.action);
        const running = state.playback;
        const played = running ? [...running.log, ...log] : log;
        return {
          ...state,
          game,
          playback: played.length > 0 || game.pendingEvent ? { before: running?.before ?? state.game, log: played } : null,
          seasonSummary: false,
          levelChange: levelChangeOf(state.game, game),
          changeFrom: running ? state.changeFrom : state.game.player.attributes,
          actions: [...state.actions, event.action],
          message: null,
          replayCheck: null,
        };
      }
      case "act_all": {
        if (!state.game) return state;
        return {
          ...state,
          game: event.actions.reduce(step, state.game),
          changeFrom: state.game.player.attributes,
          actions: [...state.actions, ...event.actions],
          message: null,
          replayCheck: null,
        };
      }
      case "playback_end": {
        const wrapUp = state.game?.phase === "wrap_up";
        const celebrate = wrapUp && celebratesMvp(state.game);
        return { ...state, playback: null, celebration: celebrate, seasonSummary: wrapUp && !celebrate };
      }
      case "welcome_close":
        return { ...state, welcome: false };
      case "celebration_close":
        return { ...state, celebration: false, seasonSummary: state.game?.phase === "wrap_up" };
      case "summary_open":
        return { ...state, seasonSummary: true };
      case "summary_close":
        return { ...state, seasonSummary: false };
      case "level_change_close":
        return { ...state, levelChange: null };
      case "auto": {
        if (!state.game) return state;
        const result = runAuto(state.game, state.actions, event.stopAt);
        return {
          ...state,
          ...result,
          seasonSummary: result.game.phase === "wrap_up" && result.game.careerStatus === "active" && !celebratesMvp(result.game),
          celebration: result.game.phase === "wrap_up" && celebratesMvp(result.game),
          levelChange: levelChangeOf(state.game, result.game),
          changeFrom: state.game.player.attributes,
          message: null,
          replayCheck: null,
        };
      }
      case "verify": {
        if (!state.game || !state.createdWith) return state;
        // 만든 뒤 엔진이 바뀐 세이브는 공식이 달라서 다시 계산해도 같은 값이 나오지 않는다
        if (state.game.engineVersion !== ENGINE_VERSION) return { ...state, replayCheck: "other_engine" };
        const replayed = replay(state.game.seed, state.createdWith, state.actions, state.game.highSchool !== null);
        return { ...state, replayCheck: deepEqual(replayed, state.game) ? "same" : "different" };
      }
      case "reset":
        return { ...INITIAL_STORE, ready: true, input: state.input, roleDrafts: state.roleDrafts };
    }
  } catch (error) {
    return withError(state, error);
  }
}
