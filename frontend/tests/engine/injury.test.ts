import { describe, expect, it } from "vitest";
import { INJURIES } from "@/content/injuries";
import { INJURY, POSTSEASON } from "@/content/tuning";
import {
  GAMES_PER_HALF,
  createGame,
  replay,
  step,
  suggestAction,
  sumBattingLines,
  type Action,
  type CreationInput,
  type GameState,
} from "@/engine";
import { effectiveFatigue, injuryChance } from "@/engine/progression/injury";
import { BATTER, RELIEVER, STARTER, advance, playCareer, playToWrapUp } from "./helpers";

// 한 시즌을 치른다. train이 false면 훈련을 쓰지 않는다
function season(seed: string, input: CreationInput, train: boolean): GameState {
  let state = createGame(seed, input);
  while (state.phase !== "wrap_up") state = train ? step(state, suggestAction(state)) : advance(state);
  return state;
}

function injuriesPerSeason(input: CreationInput, train: boolean, seasons = 300): number {
  let total = 0;
  for (let i = 0; i < seasons; i++) total += season(`rate-${i}`, input, train).history[0].injuries.length;
  return total / seasons;
}

// 부상이 있었던 첫 시즌
function injuredSeason(): GameState {
  for (let i = 0; i < 200; i++) {
    const state = playToWrapUp(createGame(`hurt-${i}`, BATTER));
    if (state.history[0].gamesMissed > 0) return state;
  }
  throw new Error("부상 시즌을 찾지 못했습니다.");
}

describe("부상 확률 (GAME_RULES 3.6)", () => {
  it("피로가 높을수록 올라가고, 내구성이 높을수록 내려간다", () => {
    expect(injuryChance(50, 50, "batter")).toBeGreaterThan(injuryChance(20, 50, "batter"));
    expect(injuryChance(30, 80, "batter")).toBeLessThan(injuryChance(30, 40, "batter"));
  });

  it("피로와 내구성을 합친 유효 피로로 계산한다", () => {
    const { referenceDurability: base, durabilityOffset } = INJURY;
    expect(effectiveFatigue(40, base)).toBe(40);
    expect(effectiveFatigue(40, base + 20)).toBe(40 - 20 * durabilityOffset);
    // 내구성이 높은 선수는 피로가 조금 더 쌓여도 같은 위험이다
    expect(injuryChance(40 + 20 * durabilityOffset, base + 20, "batter")).toBeCloseTo(injuryChance(40, base, "batter"), 10);
  });

  it("피로가 fatigueDoubling만큼 오르면 2배가 된다", () => {
    const ratio = injuryChance(30 + INJURY.fatigueDoubling, 50, "batter") / injuryChance(30, 50, "batter");
    expect(ratio).toBeCloseTo(2, 5);
  });

  it("아무리 지쳐도 상한을 넘지 않는다", () => {
    expect(injuryChance(100, 20, "starter")).toBe(INJURY.maxChance);
  });

  it("한 번 나갈 때의 부담은 선발이 가장 크다", () => {
    expect(injuryChance(30, 50, "starter")).toBeGreaterThan(injuryChance(30, 50, "reliever"));
    expect(injuryChance(30, 50, "reliever")).toBeGreaterThan(injuryChance(30, 50, "batter"));
  });
});

describe("부상과 결장", () => {
  it("훈련을 다 쓰면 쉴 때보다 훨씬 자주 다친다", () => {
    const rested = injuriesPerSeason(BATTER, false);
    const trained = injuriesPerSeason(BATTER, true);
    // 첫 시즌 기준이다. 어리고 내구성이 높아서 커리어 평균(0.7회 안팎)보다 낮다
    expect(rested).toBeLessThan(0.2);
    expect(trained).toBeGreaterThan(0.25);
    expect(trained).toBeLessThan(0.6);
    expect(trained).toBeGreaterThan(rested * 2.5);
  });

  it("선발·불펜도 시즌당 부상이 지나치게 많지 않다", () => {
    for (const input of [STARTER, RELIEVER]) {
      const rate = injuriesPerSeason(input, true);
      expect(rate).toBeGreaterThan(0.25);
      expect(rate).toBeLessThan(1.2);
    }
  });

  it("결장한 경기는 기록에 남지 않고, 팀 경기 수는 그대로다", () => {
    const record = injuredSeason().history[0];
    const played = sumBattingLines(Object.values(record.batting ?? {})).games;
    const scheduled = GAMES_PER_HALF * 2 + (record.postseason ? POSTSEASON.games : 0);

    expect(record.gamesMissed).toBeGreaterThan(0);
    expect(played + record.gamesMissed).toBeLessThanOrEqual(scheduled);
    expect(record.team.wins + record.team.losses).toBe(GAMES_PER_HALF * 2);
  });

  it("부상 기록은 콘텐츠 목록과 기간 범위를 따른다", () => {
    const codes = Object.values(INJURIES.batter)
      .flat()
      .map((injury) => injury.code);
    for (const injury of injuredSeason().history[0].injuries) {
      expect(codes).toContain(injury.code);
      if (!injury.seasonEnding) expect(injury.games).toBeGreaterThanOrEqual(INJURY.games.minor[0]);
      expect(injury.games).toBeLessThanOrEqual(INJURY.games.major[1]);
      expect(injury.gameNumber).toBeGreaterThanOrEqual(1);
    }
  });

  it("시즌이 끝나면 시즌 아웃으로 기록하고, 다음 시즌으로 넘기지 않는다", () => {
    const allstar = advance(createGame("season-out", BATTER));
    const hurt: GameState = {
      ...allstar,
      injury: { code: "knee_ligament", gamesLeft: 100 },
      season: { ...allstar.season, injuries: [{ code: "knee_ligament", gameNumber: 72, games: 100 }] },
    };
    const wrapUp = advance(hurt);
    const record = wrapUp.history[0];

    expect(wrapUp.injury).toBeNull();
    expect(record.injuries[0]).toEqual({ code: "knee_ligament", gameNumber: 72, games: GAMES_PER_HALF, seasonEnding: true });
    expect(record.gamesMissed).toBeGreaterThanOrEqual(GAMES_PER_HALF);

    const next = step(wrapUp, { type: "advance" });
    expect(next.injury).toBeNull();
    expect(next.season.injuries).toEqual([]);
    expect(next.season.gamesMissed).toBe(0);
  });

  it("부상 기록의 결장 수를 더하면 시즌 결장 수와 같다", () => {
    for (let i = 0; i < 100; i++) {
      const record = playToWrapUp(createGame(`missed-${i}`, BATTER)).history[0];
      const total = record.injuries.reduce((sum, injury) => sum + injury.games, 0);
      expect(total).toBe(record.gamesMissed);
    }
  });

  it("부상이 있어도 선택 기록만으로 커리어를 똑같이 다시 만든다", () => {
    const log: Action[] = [];
    const played = playCareer(createGame("hurt-replay", STARTER), 40, log);
    expect(played.history.some((record) => record.injuries.length > 0)).toBe(true);
    expect(replay("hurt-replay", STARTER, log)).toEqual(played);
  });
});
