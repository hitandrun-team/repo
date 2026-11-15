import { describe, expect, it } from "vitest";
import type { GameState } from "@/engine";
import { shownPhase } from "@/lib/timeline";
import { INITIAL_STORE, gameReducer, type GameEvent, type GameStore } from "@/store/gameReducer";

function run(events: GameEvent[], start: GameStore = INITIAL_STORE): GameStore {
  return events.reduce(gameReducer, start);
}

// 고3 시즌과 드래프트를 자동으로 넘기고 프로 1시즌 스프링캠프에 선 상태
function proStart(seed: string): GameStore {
  const drafted = run([
    { type: "edit", input: { name: "시험선수" } },
    { type: "create", seed },
    { type: "auto", stopAt: "wrap_up" },
    { type: "summary_close" },
  ]);
  return gameReducer(drafted, { type: "act", action: { type: "advance" } });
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

  it("유형을 바꿔도 공통 외형은 남고, 돌아오면 그 유형에서 고른 값이 남아 있다", () => {
    const look = { ...INITIAL_STORE.input.look, skin: 3 };
    const state = run([
      { type: "edit", input: { look, position: "C", archetype: "power" } },
      { type: "edit", input: { playerType: "pitcher" } },
      { type: "edit", input: { position: "RP" } },
      { type: "edit", input: { playerType: "batter" } },
    ]);
    expect(state.input.look).toEqual(look);
    expect(state.input.position).toBe("C");
    expect(state.input.archetype).toBe("power");

    const back = gameReducer(state, { type: "edit", input: { playerType: "pitcher" } });
    expect(back.input.position).toBe("RP");
  });

  it("변화구형을 고르면 언더핸드가 기본이 되고, 바꿀 수도 있다", () => {
    const pitcher = run([
      { type: "edit", input: { playerType: "pitcher" } },
      { type: "edit", input: { archetype: "breaking" } },
    ]);
    expect(pitcher.input.gear.pitcher.delivery).toBe("underhand");

    const sidearm = { ...pitcher.input.gear, pitcher: { ...pitcher.input.gear.pitcher, delivery: "sidearm" as const } };
    const changed = gameReducer(pitcher, { type: "edit", input: { gear: sidearm } });
    expect(changed.input.gear.pitcher.delivery).toBe("sidearm");

    const back = gameReducer(pitcher, { type: "edit", input: { archetype: "control" } });
    expect(back.input.gear.pitcher.delivery).toBe("overhand");
  });

  it("초기화하면 지금 유형은 두고 나머지를 처음 값으로 돌린다", () => {
    const state = run([
      { type: "edit", input: { playerType: "pitcher" } },
      { type: "edit", input: { name: "시험선수", position: "RP", look: { ...INITIAL_STORE.input.look, skin: 3 } } },
      { type: "edit_reset" },
    ]);
    expect(state.input.playerType).toBe("pitcher");
    expect(state.input.position).toBe("SP");
    expect(state.input.name).toBe("");
    expect(state.input.look).toEqual(INITIAL_STORE.input.look);
  });

  it("새 선수는 고3 시즌부터 시작하고, 봄 대회를 치르면 대회 경기가 진행 팝업에 쌓인다", () => {
    const created = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "school" },
    ]);
    expect(created.game?.seasonNo).toBe(0);
    expect(created.game?.teamCode).toBe(INITIAL_STORE.input.school);
    const played = gameReducer(created, { type: "act", action: { type: "advance" } });
    expect(played.game?.phase).toBe("allstar");
    expect(played.playback?.log.length).toBeGreaterThanOrEqual(2);
    expect(played.playback?.log.every((game) => game.tournament)).toBe(true);
  });

  it("가을 대회가 끝나면 드래프트 결과 팝업이 뜨고, 프로로 넘어갈 때 승격 팝업은 따로 뜨지 않는다", () => {
    const drafted = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "draft" },
      { type: "auto", stopAt: "wrap_up" },
    ]);
    expect(drafted.game?.phase).toBe("wrap_up");
    expect(drafted.game?.highSchool?.draft).not.toBeNull();
    expect(drafted.seasonSummary).toBe(true);
    const pro = gameReducer(drafted, { type: "act", action: { type: "advance" } });
    expect(pro.game?.seasonNo).toBe(1);
    expect(pro.game?.teamCode).toBe(drafted.game?.highSchool?.draft?.teamCode);
    expect(pro.levelChange).toBeNull();
  });

  it("새 커리어를 만들면 로그인 권유 팝업을 한 번 띄우고, 닫거나 세이브를 불러오면 사라진다", () => {
    expect(INITIAL_STORE.welcome).toBe(false);
    const created = run([{ type: "edit", input: { name: "시험선수" } }, { type: "create", seed: "welcome" }]);
    expect(created.welcome).toBe(true);
    expect(gameReducer(created, { type: "welcome_close" }).welcome).toBe(false);
    const save = { saveVersion: 21 as const, savedAt: "", createdWith: created.createdWith!, actions: [], state: created.game! };
    expect(gameReducer(created, { type: "restore", save }).welcome).toBe(false);
    expect(gameReducer(created, { type: "reset" }).welcome).toBe(false);
  });

  it("상무 입단과 복무 중에는 승강 팝업을 띄우지 않고 일반 강등은 유지한다", () => {
    const store = proStart("sangmu-popup");
    const game = { ...store.game!, phase: "wrap_up" as const, age: 27, level: "first_team" as const, pendingDecision: null,
      military: { status: "pending" as const, planned: "sangmu" as const, decisionSeason: store.game!.seasonNo, applications: [] } };
    const entered = gameReducer({ ...store, game }, { type: "act", action: { type: "advance" } });
    expect(entered.game).toMatchObject({ teamCode: "sangmu_phoenix", level: "futures", military: { status: "sangmu" } });
    expect(entered.levelChange).toBeNull();
    const ordinary = gameReducer({ ...store, game: { ...game, age: 19, ovr: 45, military: { status: "not_required", applications: [] } } }, { type: "act", action: { type: "advance" } });
    expect(ordinary.levelChange).toBe("futures");
  });

  it("버튼으로 진행한 커리어를 시드와 선택 기록만으로 똑같이 다시 계산한다", () => {
    const firstSeason = run(
      [
        { type: "act", action: { type: "train", attribute: "contact" } },
        { type: "auto", stopAt: "wrap_up" },
      ],
      proStart("preview"),
    );
    // 시즌 결산에 이적 제안이 와 있으면 거절하고 넘어간다 (제안이 오는지는 시드와 엔진 버전에 따라 다르다)
    const answered =
      firstSeason.game?.pendingDecision === "transfer"
        ? gameReducer(firstSeason, { type: "act", action: { type: "transfer_decision", offer: null } })
        : firstSeason;
    const state = run(
      [
        { type: "act", action: { type: "advance" } },
        { type: "auto", stopAt: "wrap_up" },
        { type: "verify" },
      ],
      answered,
    );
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
    const created = proStart("playback");
    expect(created.playback).toBeNull();

    const trained = gameReducer(created, { type: "act", action: { type: "train", attribute: "contact" } });
    expect(trained.playback).toBeNull();

    let played = gameReducer(trained, { type: "act", action: { type: "advance" } });
    while (played.game?.pendingEvent) {
      played = gameReducer(played, { type: "act", action: { type: "event_choice", option: 0 } });
    }
    expect(played.playback?.log).toHaveLength(72);
    expect(played.playback?.before).toBe(trained.game);
    expect(played.game?.phase).toBe("allstar");

    expect(gameReducer(played, { type: "playback_end" }).playback).toBeNull();
  });

  it("이벤트에 답해도 팝업이 이어지고, 시작 전 상태와 ▲ 기준을 유지한다", () => {
    for (let i = 0; i < 200; i++) {
      const created = proStart(`popup-event-${i}`);
      const paused = gameReducer(created, { type: "act", action: { type: "advance" } });
      if (!paused.game?.pendingEvent) continue;

      const count = paused.playback?.log.length ?? 0;
      const resumed = gameReducer(paused, { type: "act", action: { type: "event_choice", option: 0 } });
      expect(resumed.playback?.before).toBe(created.game);
      expect(resumed.playback?.log.length).toBeGreaterThan(count);
      expect(resumed.changeFrom).toBe(paused.changeFrom);
      return;
    }
    throw new Error("이벤트를 찾지 못했습니다.");
  });

  it("자동 진행은 경기 팝업 없이 바로 시즌 결산 팝업을 띄운다", () => {
    const state = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "auto-no-popup" },
      { type: "auto", stopAt: "wrap_up" },
    ]);
    expect(state.game?.phase).toBe("wrap_up");
    expect(state.playback).toBeNull();
    expect(state.seasonSummary).toBe(true);
    expect(gameReducer(state, { type: "summary_close" }).seasonSummary).toBe(false);
  });

  it("후반기 팝업을 닫으면 시즌 결산 팝업이 뜨고, 전반기 뒤에는 뜨지 않는다", () => {
    let state = proStart("summary");
    const play = () => {
      state = gameReducer(state, { type: "act", action: { type: "advance" } });
      while (state.game?.pendingEvent) {
        state = gameReducer(state, { type: "act", action: { type: "event_choice", option: 0 } });
      }
      state = gameReducer(state, { type: "playback_end" });
    };

    play();
    expect(state.game?.phase).toBe("allstar");
    expect(state.seasonSummary).toBe(false);

    play();
    expect(state.game?.phase).toBe("wrap_up");
    expect(state.seasonSummary).toBe(true);

    if (state.game?.pendingDecision === "transfer") state = gameReducer(state, { type: "act", action: { type: "transfer_decision", offer: null } });
    state = gameReducer(state, { type: "act", action: { type: "advance" } });
    expect(state.game?.phase).toBe("preseason");
    expect(state.seasonSummary).toBe(false);
  });

  it("은퇴 권고까지 자동 진행하면 만 40세 결산에서 멈춘다", () => {
    let state = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "decision" },
      { type: "auto", stopAt: "decision" },
    ]);
    // 이적 제안이 오면 거기서도 멈춘다. 거절하고 이어서 돌린다
    while (state.game?.pendingDecision === "transfer") {
      state = gameReducer(state, { type: "act", action: { type: "transfer_decision", offer: null } });
      state = gameReducer(state, { type: "auto", stopAt: "decision" });
    }
    expect(state.game?.pendingDecision).toBe("retirement");
    expect(state.game?.age).toBe(40);
  });

  it("훈련을 한 번에 확인하면 모두 적용되고 변화는 처음 값과 비교한다", () => {
    const start = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "plan" },
    ]);
    if (!start.game) throw new Error("게임이 없다");
    const state = gameReducer(start, {
      type: "act_all",
      actions: [
        { type: "train", attribute: "contact" },
        { type: "train", attribute: "power" },
      ],
    });
    expect(state.game?.trainingsLeft).toBe(start.game.trainingsLeft - 2);
    expect(state.changeFrom).toEqual(start.game.player.attributes);
    expect(state.actions).toHaveLength(start.actions.length + 2);
  });

  it("시즌이 바뀌며 1군으로 올라가면 알리고, 닫으면 사라진다", () => {
    const start = proStart("promote");
    if (!start.game) throw new Error("게임이 없다");
    const attributes = Object.fromEntries(Object.keys(start.game.player.attributes).map((key) => [key, 75]));
    const game = {
      ...start.game,
      phase: "wrap_up" as const,
      level: "futures" as const,
      ovr: 75,
      player: { ...start.game.player, attributes } as GameState["player"],
    };
    const promoted = gameReducer({ ...start, game }, { type: "act", action: { type: "advance" } });
    expect(promoted.levelChange).toBe("first_team");
    expect(gameReducer(promoted, { type: "level_change_close" }).levelChange).toBeNull();
  });

  it("메이저리그 MVP를 받은 시즌에는 축하 팝업이 먼저 뜨고, 닫으면 결산 팝업이 뜬다", () => {
    const start = proStart("mvp");
    if (!start.game) throw new Error("게임이 없다");
    const record = { ...(start.game.history[0] ?? {}), seasonNo: 1, teamCode: "bronx_yankees", awards: ["mvp_batter"] } as GameState["history"][number];
    const game = { ...start.game, phase: "wrap_up" as const, history: [record] };
    const ended = gameReducer({ ...start, game, playback: { before: game, log: [] } }, { type: "playback_end" });
    expect(ended.celebration).toBe(true);
    expect(ended.seasonSummary).toBe(false);
    const closed = gameReducer(ended, { type: "celebration_close" });
    expect(closed.celebration).toBe(false);
    expect(closed.seasonSummary).toBe(true);

    const korean = { ...game, history: [{ ...record, teamCode: "seoul_twins" }] };
    expect(gameReducer({ ...start, game: korean, playback: { before: korean, log: [] } }, { type: "playback_end" }).celebration).toBe(false);
  });

  it("이적 제안이 오면 자동 진행이 멈춘다", () => {
    let state = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "decision" },
    ]);
    if (!state.game) throw new Error("게임이 없다");
    const pending = { ...state.game, pendingDecision: "transfer" as const, transferOffers: [{ teamCode: "tokyo_giants", years: 2, salary: 30000 }] };
    state = gameReducer({ ...state, game: pending }, { type: "auto", stopAt: "decision" });
    expect(state.game).toBe(pending);
  });
});

describe("경기 화면 위쪽 단계 표시", () => {
  it("고3 봄 대회를 치르는 동안에는 이미 넘어간 여름 훈련이 아니라 봄 대회를 칠한다", () => {
    const created = run([
      { type: "edit", input: { name: "시험선수" } },
      { type: "create", seed: "timeline-school" },
    ]);
    const playing = gameReducer(created, { type: "act", action: { type: "advance" } });
    expect(playing.playback).not.toBeNull();
    expect(playing.game?.phase).toBe("allstar");
    expect(shownPhase(playing.game as GameState, playing.playback)).toBe("first_half");

    const done = gameReducer(playing, { type: "playback_end" });
    expect(shownPhase(done.game as GameState, done.playback)).toBe("allstar");
  });

  it("프로 후반기를 치르는 동안에는 결산이 아니라 후반기를 칠한다", () => {
    // 이벤트가 나오면 첫 번째 선택지로 답하고, 진행 팝업을 닫는다
    const settle = (state: GameStore): GameStore => {
      let current = state;
      while (current.game?.pendingEvent) current = gameReducer(current, { type: "act", action: { type: "event_choice", option: 0 } });
      return gameReducer(current, { type: "playback_end" });
    };
    const allstar = settle(gameReducer(proStart("timeline-pro"), { type: "act", action: { type: "advance" } }));
    expect(allstar.game?.phase).toBe("allstar");

    const playing = gameReducer(allstar, { type: "act", action: { type: "advance" } });
    expect(playing.playback).not.toBeNull();
    expect(shownPhase(playing.game as GameState, playing.playback)).toBe("second_half");
  });
});
