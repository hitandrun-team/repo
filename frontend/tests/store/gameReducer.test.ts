import { describe, expect, it } from "vitest";
import { INITIAL_STORE, gameReducer, type GameEvent, type GameStore } from "@/store/gameReducer";

function run(events: GameEvent[], start: GameStore = INITIAL_STORE): GameStore {
  return events.reduce(gameReducer, start);
}

describe("게임 화면 상태", () => {
  it("이름 없이 시작하면 화면에 오류 문구를 띄운다", () => {
    const state = run([{ type: "create", seed: "no-name" }]);
    expect(state.game).toBeNull();
    expect(state.message).toBe("이름을 입력해 주세요.");
  });

  it("투수로 바꾸면 포지션과 아키타입이 투수 값으로 바뀐다", () => {
    const state = run([{ type: "edit", input: { playerType: "pitcher" } }]);
    expect(state.input.position).toBe("SP");
    expect(state.input.archetype).toBe("fastball");
  });

  it("버튼으로 진행한 커리어를 시드와 선택 기록만으로 똑같이 다시 계산한다", () => {
    const state = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "preview" },
      { type: "act", action: { type: "train", attribute: "contact" } },
      { type: "auto", stopAt: "wrap_up" },
      { type: "act", action: { type: "advance" } },
      { type: "auto", stopAt: "wrap_up" },
      { type: "verify" },
    ]);
    expect(state.game?.history).toHaveLength(2);
    expect(state.actions.length).toBeGreaterThan(5);
    expect(state.replayCheck).toBe("same");
  });

  it("훈련하면 바로 전 능력치를 기억해서 ▲ 변화량을 보여 줄 수 있다", () => {
    const created = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "change" },
    ]);
    expect(created.changeFrom).toBeNull();

    const trained = gameReducer(created, { type: "act", action: { type: "train", attribute: "contact" } });
    const before = (trained.changeFrom as Record<string, number>).contact;
    const after = (trained.game!.player.attributes as Record<string, number>).contact;
    expect(before).toBe((created.game!.player.attributes as Record<string, number>).contact);
    expect(after).toBeGreaterThan(before);
  });

  it("할 수 없는 행동은 상태를 그대로 두고 이유를 보여 준다", () => {
    const created = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "blocked" },
    ]);
    const state = gameReducer(created, { type: "act", action: { type: "special_training", attribute: "contact" } });
    expect(state.game).toBe(created.game);
    expect(state.message).toBe("특별 훈련은 올스타 브레이크에서만 할 수 있습니다.");
  });

  it("경기를 치르면 진행 팝업에 넘길 기록이 생기고, 닫으면 사라진다", () => {
    const created = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "playback" },
    ]);
    expect(created.playback).toBeNull();

    const trained = gameReducer(created, { type: "act", action: { type: "train", attribute: "contact" } });
    expect(trained.playback).toBeNull();

    const played = gameReducer(trained, { type: "act", action: { type: "advance" } });
    expect(played.playback?.log).toHaveLength(72);
    expect(played.playback?.before).toBe(trained.game);
    expect(played.game?.phase).toBe("allstar");

    expect(gameReducer(played, { type: "playback_end" }).playback).toBeNull();
  });

  it("자동 진행은 팝업 없이 바로 끝난다", () => {
    const state = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "auto-no-popup" },
      { type: "auto", stopAt: "wrap_up" },
    ]);
    expect(state.game?.phase).toBe("wrap_up");
    expect(state.playback).toBeNull();
  });

  it("은퇴 권고까지 자동 진행하면 만 40세 결산에서 멈춘다", () => {
    const state = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "decision" },
      { type: "auto", stopAt: "decision" },
    ]);
    expect(state.game?.pendingDecision).toBe("retirement");
    expect(state.game?.age).toBe(40);
  });
});
