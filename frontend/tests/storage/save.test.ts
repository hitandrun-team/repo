import { describe, expect, it } from "vitest";
import { createGame, step, type Action, type GameState } from "@/engine";
import { INITIAL_STORE, gameReducer } from "@/store/gameReducer";
import { SAVE_KEY, clearSave, loadSave, writeSave, type SaveStorage } from "@/storage/local";
import { createSave, parseSave, type SaveFile } from "@/storage/saveFile";
import { MAX_SAVE_BYTES, exportSave, importSave } from "@/storage/transfer";
import { BATTER, RELIEVER, STARTER, nextAction, playCareer, playToWrapUp } from "../engine/helpers";

function memoryStorage(): SaveStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const brokenStorage: SaveStorage = {
  getItem: () => {
    throw new Error("차단됨");
  },
  setItem: () => {
    throw new Error("저장 공간 부족");
  },
  removeItem: () => {
    throw new Error("차단됨");
  },
};

function seasonSave(): SaveFile {
  const actions: Action[] = [];
  const state = playToWrapUp(createGame("save-season", BATTER), actions);
  return createSave(BATTER, actions, state);
}

// 세이브를 글자로 바꾼 뒤 일부를 고쳐서 다시 읽는다
function parseEdited(edit: (raw: any) => void) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const raw = JSON.parse(JSON.stringify(seasonSave()));
  edit(raw);
  return parseSave(JSON.stringify(raw));
}

// 올스타 브레이크를 넘겨서 치료 중인 상태
function injuredAtAllstar(): GameState {
  for (let i = 0; i < 500; i++) {
    const state = step(createGame(`allstar-injury-${i}`, BATTER), { type: "advance" });
    if (state.injury) return state;
  }
  throw new Error("치료 중인 상태를 찾지 못했습니다.");
}

describe("저장과 불러오기", () => {
  it("저장한 그대로 불러온다", () => {
    const storage = memoryStorage();
    const save = seasonSave();
    expect(writeSave(storage, save)).toBe(true);

    const loaded = loadSave(storage);
    expect(loaded?.ok).toBe(true);
    if (loaded?.ok) expect(loaded.save).toEqual(save);
  });

  it("저장된 게임이 없으면 null이다", () => {
    expect(loadSave(memoryStorage())).toBeNull();
  });

  it("저장했다가 이어 해도 끊지 않은 것과 결과가 같다 (치료 중인 부상 포함)", () => {
    const state = injuredAtAllstar();
    const storage = memoryStorage();
    writeSave(storage, createSave(BATTER, [], state));
    const loaded = loadSave(storage);
    if (!loaded?.ok) throw new Error("불러오기 실패");

    expect(loaded.save.state.injury).toEqual(state.injury);
    expect(playToWrapUp(loaded.save.state)).toEqual(playToWrapUp(state));
  });

  it("타자·선발·불펜 모두 은퇴까지 간 세이브가 검사를 통과하고 크기 제한 안에 든다", () => {
    for (const input of [BATTER, STARTER, RELIEVER]) {
      const actions: Action[] = [];
      const state = playCareer(createGame("save-career", input), undefined, actions);
      const { text } = exportSave(createSave(input, actions, state));

      expect(importSave(text).ok).toBe(true);
      expect(text.length).toBeLessThan(MAX_SAVE_BYTES / 4);
    }
  });

  it("지우면 불러올 게임이 없다", () => {
    const storage = memoryStorage();
    writeSave(storage, seasonSave());
    clearSave(storage);
    expect(loadSave(storage)).toBeNull();
  });
});

describe("저장소에 문제가 생겨도 게임이 죽지 않는다", () => {
  it("저장소가 막혀 있어도 에러를 던지지 않는다", () => {
    expect(writeSave(brokenStorage, seasonSave())).toBe(false);
    expect(loadSave(brokenStorage)?.ok).toBe(false);
    expect(() => clearSave(brokenStorage)).not.toThrow();
  });

  it("저장된 글자가 망가져 있으면 이유를 돌려준다", () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, "{망가진 세이브");
    expect(loadSave(storage)).toEqual({ ok: false, message: "세이브 파일을 읽을 수 없어요." });
  });
});

describe("세이브 검사 (FE.md 9장)", () => {
  it("세이브가 아닌 파일을 막는다", () => {
    expect(parseSave("[1, 2, 3]").ok).toBe(false);
    expect(parseSave("null").ok).toBe(false);
    expect(parseSave('{"hello":"world"}').ok).toBe(false);
  });

  it("더 새로운 버전의 세이브를 막는다", () => {
    const result = parseEdited((raw) => (raw.saveVersion = 99));
    expect(result).toEqual({ ok: false, message: "더 새로운 버전의 게임에서 만든 세이브예요. 게임을 새로고침해 주세요." });
  });

  it("빠진 값이나 틀린 자료형을 막는다", () => {
    expect(parseEdited((raw) => delete raw.state.status).ok).toBe(false);
    expect(parseEdited((raw) => (raw.state.ovr = "99")).ok).toBe(false);
    expect(parseEdited((raw) => (raw.state.age = 19.5)).ok).toBe(false);
  });

  it("허용 범위를 벗어난 값을 막는다", () => {
    expect(parseEdited((raw) => (raw.state.player.attributes.contact = 500)).ok).toBe(false);
    expect(parseEdited((raw) => (raw.state.status.fatigue = -1)).ok).toBe(false);
    expect(parseEdited((raw) => (raw.state.history[0].batting.first_half.hits = 9999)).ok).toBe(false);
    expect(parseEdited((raw) => (raw.state.player.name = "가".repeat(100))).ok).toBe(false);
    expect(parseEdited((raw) => (raw.state.player.name = "<b>해킹</b>")).ok).toBe(false);
    expect(parseEdited((raw) => (raw.createdWith.name = "김")).ok).toBe(false);
  });

  it("없는 값 목록과 없는 행동을 막는다", () => {
    expect(parseEdited((raw) => (raw.state.player.position = "DH")).ok).toBe(false);
    expect(parseEdited((raw) => (raw.state.phase = "playoffs")).ok).toBe(false);
    expect(parseEdited((raw) => raw.actions.push({ type: "cheat" })).ok).toBe(false);
  });

  it("타자 세이브에 투수 능력치를 섞으면 막는다", () => {
    expect(parseEdited((raw) => (raw.state.player.playerType = "pitcher")).ok).toBe(false);
  });

  it("모르는 칸은 버린다", () => {
    const result = parseEdited((raw) => {
      raw.evil = "<script>";
      raw.state.evil = true;
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.save).not.toHaveProperty("evil");
      expect(result.save.state).not.toHaveProperty("evil");
    }
  });
});

describe("내보내기와 가져오기", () => {
  it("내보낸 파일을 가져오면 똑같다", () => {
    const save = seasonSave();
    const result = importSave(exportSave(save).text);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.save).toEqual(save);
  });

  it("파일 이름에 선수 이름을 넣지 않는다", () => {
    const save = seasonSave();
    expect(exportSave(save).filename).toBe(`hitandrun-save-${save.state.year}.json`);
  });

  it("너무 큰 파일은 읽지 않는다", () => {
    expect(importSave("x".repeat(MAX_SAVE_BYTES + 1)).ok).toBe(false);
  });
});

describe("화면에서 불러오기", () => {
  it("불러온 뒤에도 시드와 선택 기록으로 다시 계산할 수 있고, 이어서 진행된다", () => {
    // 실제 흐름과 같게 글자로 저장했다가 읽어 온 세이브로 확인한다 (검사를 거치면 칸 순서가 바뀐다)
    const parsed = parseSave(JSON.stringify(seasonSave()));
    if (!parsed.ok) throw new Error("불러오기 실패");
    const { save } = parsed;

    const restored = gameReducer(INITIAL_STORE, { type: "restore", save });
    expect(restored.ready).toBe(true);
    expect(restored.game).toEqual(save.state);

    const verified = gameReducer(restored, { type: "verify" });
    expect(verified.replayCheck).toBe("same");

    const next = gameReducer(restored, { type: "act", action: nextAction(save.state) });
    expect(next.game?.seasonNo).toBe(2);
  });

  it("다른 엔진 버전의 세이브는 재계산 대신 안내만 한다", () => {
    const save = seasonSave();
    const old = { ...save, state: { ...save.state, engineVersion: "0.0.1" } };
    const restored = gameReducer(INITIAL_STORE, { type: "restore", save: old });
    expect(gameReducer(restored, { type: "verify" }).replayCheck).toBe("other_engine");
  });

  it("저장된 게임이 없으면 새 선수 화면으로 간다", () => {
    const state = gameReducer(INITIAL_STORE, { type: "ready", message: null });
    expect(state.ready).toBe(true);
    expect(state.game).toBeNull();
  });
});
