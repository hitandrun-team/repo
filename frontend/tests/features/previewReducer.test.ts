import { describe, expect, it } from "vitest";
import { INITIAL_PREVIEW, previewReducer, type PreviewEvent, type PreviewState } from "@/features/preview/previewReducer";

function run(events: PreviewEvent[], start: PreviewState = INITIAL_PREVIEW): PreviewState {
  return events.reduce(previewReducer, start);
}

describe("엔진 미리보기 화면 상태", () => {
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
      { type: "edit", input: { name: "미리보기" } },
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
      { type: "edit", input: { name: "미리보기" } },
      { type: "create", seed: "change" },
    ]);
    expect(created.changeFrom).toBeNull();

    const trained = previewReducer(created, { type: "act", action: { type: "train", attribute: "contact" } });
    const before = (trained.changeFrom as Record<string, number>).contact;
    const after = (trained.game!.player.attributes as Record<string, number>).contact;
    expect(before).toBe((created.game!.player.attributes as Record<string, number>).contact);
    expect(after).toBeGreaterThan(before);
  });

  it("할 수 없는 행동은 상태를 그대로 두고 이유를 보여 준다", () => {
    const created = run([
      { type: "edit", input: { name: "미리보기" } },
      { type: "create", seed: "blocked" },
    ]);
    const state = previewReducer(created, { type: "act", action: { type: "special_training", attribute: "contact" } });
    expect(state.game).toBe(created.game);
    expect(state.message).toBe("특별 훈련은 올스타 브레이크에서만 할 수 있습니다.");
  });

  it("은퇴 권고까지 자동 진행하면 만 40세 결산에서 멈춘다", () => {
    const state = run([
      { type: "edit", input: { name: "미리보기" } },
      { type: "create", seed: "decision" },
      { type: "auto", stopAt: "decision" },
    ]);
    expect(state.game?.pendingDecision).toBe("retirement");
    expect(state.game?.age).toBe(40);
  });
});
