// GAME_RULES에서 확정된 숫자. 기획 문서가 바뀌면 RULES_VERSION도 함께 올린다.
// 아직 TBD인 숫자는 여기가 아니라 content/tuning.ts에 임시값으로 둔다.

export const ENGINE_VERSION = "0.1.0";
export const RULES_VERSION = "0.3";

export const START_AGE = 19; // GAME_RULES 1.2
export const RETIREMENT_RECOMMEND_AGE = 40; // GAME_RULES 2.4
export const FORCED_RETIREMENT_AGE = 45; // GAME_RULES 2.4

export const GAMES_PER_HALF = 72; // GAME_RULES 2.2: 정규시즌 144경기 = 전반기 72 + 후반기 72
