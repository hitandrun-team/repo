import { describe, expect, it } from "vitest";
import { POTENTIAL_CAP_RANGE } from "@/content/tuning";
import { EngineError, START_AGE, createGame, validateCreationInput, type CreationInput } from "@/engine";
import { createPlayer } from "@/engine/player/createPlayer";
import { createRng, seedToState } from "@/engine/rng/rng";
import { BATTER, STARTER } from "./helpers";

describe("선수 생성 입력 검사", () => {
  it("올바른 입력은 통과한다", () => {
    expect(validateCreationInput(BATTER)).toEqual([]);
    expect(validateCreationInput(STARTER)).toEqual([]);
  });

  it("이름이 비어 있으면 막는다", () => {
    expect(validateCreationInput({ ...BATTER, name: "   " })).toHaveLength(1);
  });

  it("타자가 투수 포지션을, 투수가 타자 아키타입을 고르면 막는다", () => {
    expect(validateCreationInput({ ...BATTER, position: "SP" })).toHaveLength(1);
    expect(validateCreationInput({ ...STARTER, archetype: "power" })).toHaveLength(1);
  });

  it("잘못된 입력으로 커리어를 만들면 EngineError가 난다", () => {
    expect(() => createGame("seed", { ...BATTER, name: "" })).toThrow(EngineError);
  });
});

describe("선수 생성", () => {
  it("같은 시드와 입력이면 똑같은 선수가 나온다", () => {
    expect(createGame("same-seed", BATTER)).toEqual(createGame("same-seed", BATTER));
  });

  it("만 19세, 1시즌 스프링캠프에서 시작한다 (GAME_RULES 1.2, 2.1)", () => {
    const state = createGame("start", STARTER);
    expect(state.age).toBe(START_AGE);
    expect(state.seasonNo).toBe(1);
    expect(state.phase).toBe("preseason");
    expect(state.contracts[0].type).toBe("rookie");
  });

  it("잠재력은 S 2% · A 15% · B~C 60% · D 23% 확률로 나온다 (GAME_RULES 3.3)", () => {
    const total = 20000;
    const counts = { S: 0, A: 0, B: 0, C: 0, D: 0 };
    for (let i = 0; i < total; i++) {
      const player = createPlayer(BATTER, createRng(seedToState(`potential-${i}`)));
      counts[player.potential]++;
      const [capMin, capMax] = POTENTIAL_CAP_RANGE[player.potential];
      expect(player.potentialCap).toBeGreaterThanOrEqual(capMin);
      expect(player.potentialCap).toBeLessThanOrEqual(capMax);
    }
    expect(counts.S / total).toBeCloseTo(0.02, 2);
    expect(counts.A / total).toBeCloseTo(0.15, 1);
    expect((counts.B + counts.C) / total).toBeCloseTo(0.6, 1);
    expect(counts.D / total).toBeCloseTo(0.23, 1);
  });

  it("아키타입이 달라도 초기 OVR은 비슷하다 (GAME_RULES 3.1)", () => {
    const inputs: CreationInput[] = [
      ...(["contact", "power", "speed", "plate_discipline"] as const).map((archetype) => ({ ...BATTER, archetype })),
      ...(["fastball", "breaking", "control", "management"] as const).map((archetype) => ({ ...STARTER, archetype })),
    ];
    const averages = inputs.map((input) => {
      let sum = 0;
      for (let i = 0; i < 200; i++) sum += createGame(`ovr-${i}`, input).ovr;
      return sum / 200;
    });
    expect(Math.max(...averages) - Math.min(...averages)).toBeLessThanOrEqual(3);
  });

  it("주 능력치가 가장 높게 시작한다", () => {
    const state = createGame("focus", { ...BATTER, archetype: "power" });
    const attributes = state.player.attributes as Record<string, number>;
    expect(Math.max(...Object.values(attributes))).toBe(attributes.power);
  });
});
