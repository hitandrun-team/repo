import { DEFAULT_GEAR, DEFAULT_LOOK } from "@/content/appearance";
import { createGame, step, suggestAction, type Action, type CreationInput, type GameState, type SeasonRecord } from "@/engine";
import { calculateOvr } from "@/engine/player/attributes";

export const BATTER: CreationInput = {
  name: "김히트",
  playerType: "batter",
  position: "SS",
  archetype: "contact",
  throws: "right",
  bats: "left",
  school: "duksu_hs",
  look: DEFAULT_LOOK,
  gear: DEFAULT_GEAR,
};

export const STARTER: CreationInput = {
  name: "박에이스",
  playerType: "pitcher",
  position: "SP",
  archetype: "fastball",
  throws: "right",
  bats: "right",
  school: "duksu_hs",
  look: DEFAULT_LOOK,
  gear: DEFAULT_GEAR,
};

export const RELIEVER: CreationInput = {
  name: "이마무리",
  playerType: "pitcher",
  position: "RP",
  archetype: "control",
  throws: "left",
  bats: "left",
  school: "duksu_hs",
  look: DEFAULT_LOOK,
  gear: DEFAULT_GEAR,
};

export const nextAction = suggestAction;

// 이벤트가 남아 있으면 첫 번째 선택지로 답한다
export function answerEvents(state: GameState, log: Action[] = []): GameState {
  let current = state;
  while (current.pendingEvent) {
    const action: Action = { type: "event_choice", option: 0 };
    log.push(action);
    current = step(current, action);
  }
  return current;
}

// 이 구단이 포스트시즌에서 치른 경기 수
export function postseasonGames(record: SeasonRecord): number {
  return record.bracket
    .filter((series) => series.high === record.teamCode || series.low === record.teamCode)
    .reduce((games, series) => games + series.highWins + series.lowWins, 0);
}

// 다음 허브까지 진행한다. 도중에 나온 이벤트에는 첫 번째 선택지로 답한다
export function advance(state: GameState, log: Action[] = []): GameState {
  if (state.pendingDecision === "transfer") {
    const choice: Action = { type: "transfer_decision", offer: null };
    log.push(choice);
    state = step(state, choice);
  }
  log.push({ type: "advance" });
  return answerEvents(step(state, { type: "advance" }), log);
}

// 부상 없이 끝난 첫 시즌. 출전 수처럼 부상이 끼어들면 안 되는 검사에 쓴다
export function healthySeason(input: CreationInput, seedPrefix: string): GameState {
  for (let i = 0; i < 200; i++) {
    const state = playToWrapUp(createGame(`${seedPrefix}-${i}`, input));
    if (state.history[0].injuries.length === 0) return state;
  }
  throw new Error("부상 없는 시즌을 찾지 못했습니다.");
}

// 모든 능력치가 value인 1군 선수. 실력별 결과를 비교할 때 쓴다
export function fixedFirstTeamPlayer(input: CreationInput, seed: string, value: number): GameState {
  const base = createGame(seed, input);
  const attributes = Object.fromEntries(Object.keys(base.player.attributes).map((key) => [key, value]));
  const player = { ...base.player, attributes } as GameState["player"];
  return { ...base, player, ovr: calculateOvr(player), level: "first_team" };
}

// 시즌 결산(wrap_up)까지 진행한다
export function playToWrapUp(state: GameState, log: Action[] = []): GameState {
  let current = state;
  do {
    const action = nextAction(current);
    log.push(action);
    current = step(current, action);
  } while (current.phase !== "wrap_up");
  return current;
}

// 은퇴할 때까지 진행한다. retireAt을 주면 그 나이 이후 첫 은퇴 권고에서 은퇴한다
export function playCareer(state: GameState, retireAt?: number, log: Action[] = []): GameState {
  let current = state;
  while (current.careerStatus === "active") {
    const action = nextAction(current, retireAt);
    log.push(action);
    current = step(current, action);
  }
  return current;
}
