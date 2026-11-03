import {
  BATTER_ARCHETYPES,
  BATTER_POSITIONS,
  EngineError,
  PITCHER_ARCHETYPES,
  PITCHER_POSITIONS,
  createGame,
  replay,
  step,
  suggestAction,
  type Action,
  type CreationInput,
  type GameState,
} from "@/engine";

// 엔진 미리보기 화면의 상태. 화면은 사용자 행동을 이벤트로 보내고, 계산은 전부 엔진(step)이 한다.

export type PreviewState = {
  input: CreationInput;
  // 커리어를 만들 때 쓴 입력과 시드. 선택 기록과 함께 있으면 언제든 다시 계산할 수 있다
  createdWith: CreationInput | null;
  game: GameState | null;
  // 바로 전 진행 직전의 능력치. 화면에서 ▲▼ 변화량을 보여 줄 때만 쓴다
  changeFrom: GameState["player"]["attributes"] | null;
  actions: Action[];
  message: string | null;
  replayCheck: "same" | "different" | null;
};

export type PreviewEvent =
  | { type: "edit"; input: Partial<CreationInput> }
  | { type: "create"; seed: string }
  | { type: "act"; action: Action }
  | { type: "auto"; stopAt: "wrap_up" | "decision" }
  | { type: "verify" }
  | { type: "reset" };

export const INITIAL_PREVIEW: PreviewState = {
  input: { name: "", playerType: "batter", position: "SS", archetype: "contact", throws: "right", bats: "right" },
  createdWith: null,
  game: null,
  changeFrom: null,
  actions: [],
  message: null,
  replayCheck: null,
};

// 한 번에 너무 오래 돌지 않게 막는 안전장치 (한 시즌은 10걸음 안팎)
const AUTO_STEP_LIMIT = 400;

function withError(state: PreviewState, error: unknown): PreviewState {
  if (error instanceof EngineError) return { ...state, message: error.message };
  throw error;
}

// 유형을 바꾸면 그 유형의 첫 포지션·아키타입으로 맞춘다
function editInput(input: CreationInput, change: Partial<CreationInput>): CreationInput {
  const next = { ...input, ...change };
  if (change.playerType && change.playerType !== input.playerType) {
    const isBatter = change.playerType === "batter";
    next.position = isBatter ? BATTER_POSITIONS[0] : PITCHER_POSITIONS[0];
    next.archetype = isBatter ? BATTER_ARCHETYPES[0] : PITCHER_ARCHETYPES[0];
  }
  return next;
}

// 추천 선택으로 여러 걸음을 진행한다. 결산에 닿거나, 은퇴 권고가 나오거나, 은퇴하면 멈춘다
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

export function previewReducer(state: PreviewState, event: PreviewEvent): PreviewState {
  try {
    switch (event.type) {
      case "edit":
        return { ...state, input: editInput(state.input, event.input), message: null };
      case "create":
        return {
          ...state,
          createdWith: state.input,
          game: createGame(event.seed, state.input),
          changeFrom: null,
          actions: [],
          message: null,
          replayCheck: null,
        };
      case "act":
        if (!state.game) return state;
        return {
          ...state,
          game: step(state.game, event.action),
          changeFrom: state.game.player.attributes,
          actions: [...state.actions, event.action],
          message: null,
          replayCheck: null,
        };
      case "auto":
        if (!state.game) return state;
        return {
          ...state,
          ...runAuto(state.game, state.actions, event.stopAt),
          changeFrom: state.game.player.attributes,
          message: null,
          replayCheck: null,
        };
      case "verify": {
        if (!state.game || !state.createdWith) return state;
        const replayed = replay(state.game.seed, state.createdWith, state.actions);
        const same = JSON.stringify(replayed) === JSON.stringify(state.game);
        return { ...state, replayCheck: same ? "same" : "different" };
      }
      case "reset":
        return { ...INITIAL_PREVIEW, input: state.input };
    }
  } catch (error) {
    return withError(state, error);
  }
}
