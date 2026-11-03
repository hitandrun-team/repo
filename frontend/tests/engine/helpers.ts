import { step, suggestAction, type Action, type CreationInput, type GameState } from "@/engine";

export const BATTER: CreationInput = {
  name: "김히트",
  playerType: "batter",
  position: "SS",
  archetype: "contact",
  throws: "right",
  bats: "left",
};

export const STARTER: CreationInput = {
  name: "박에이스",
  playerType: "pitcher",
  position: "SP",
  archetype: "fastball",
  throws: "right",
  bats: "right",
};

export const RELIEVER: CreationInput = {
  name: "이마무리",
  playerType: "pitcher",
  position: "RP",
  archetype: "control",
  throws: "left",
  bats: "left",
};

export const nextAction = suggestAction;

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
