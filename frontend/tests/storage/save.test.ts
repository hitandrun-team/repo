import { describe, expect, it, vi } from "vitest";
import { createCareer, createGame, step, type Action, type GameLogEntry, type GameState } from "@/engine";
import { emptyPitchingLine, sumPitchingLines } from "@/engine/model/lines";
import { INITIAL_STORE, gameReducer } from "@/store/gameReducer";
import { browserSaveStorage, SAVE_KEY, clearSave, loadSave, writeSave, type SaveStorage } from "@/storage/local";
import { HAIR_STYLES } from "@/content/appearance";
import { JAPAN_TEAMS, USA_TEAMS } from "@/content/teams";
import { SAVE_VERSION } from "@/storage/migrate";
import { createSave, parseSave, type SaveFile } from "@/storage/saveFile";
import { MAX_SAVE_BYTES, exportSave, importSave } from "@/storage/transfer";
import { BATTER, RELIEVER, STARTER, advance, nextAction, playCareer, playToWrapUp } from "../engine/helpers";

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

const USA_CODES = USA_TEAMS.map((team) => team.code);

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
  return { ...advance(createGame("allstar-injury", BATTER)), injury: { code: "wrist_soreness", gamesLeft: 6 } };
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

describe("localStorage 속성 접근 제한", () => {
  it("시크릿 창에서 저장소 속성이 예외를 던져도 실패 결과로 처리한다", () => {
    vi.stubGlobal("window", { get localStorage() { throw new Error("storage blocked"); } });
    try {
      expect(loadSave(browserSaveStorage)?.ok).toBe(false);
      expect(writeSave(browserSaveStorage, createSave(BATTER, [], createGame("blocked", BATTER)))).toBe(false);
      expect(() => clearSave(browserSaveStorage)).not.toThrow();
    } finally { vi.unstubAllGlobals(); }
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

  it("복원한 헤어(4~7번)의 번호를 보존하고 알 수 없는 번호만 기본으로 읽는다", () => {
    const result = parseEdited((raw) => {
      raw.state.player.look.hair = 5;
      raw.createdWith.look.hair = 7;
    });
    expect(result.ok && result.save.state.player.look.hair).toBe(5);
    expect(result.ok && result.save.createdWith.look.hair).toBe(7);
    expect(parseEdited((raw) => (raw.state.player.look.hair = -1)).ok).toBe(false);
    const unknown = parseEdited(raw => { raw.state.player.look.hair = 999; });
    expect(unknown.ok && unknown.save.state.player.look.hair).toBe(0);
  });

  it("14종 헤어의 생성 입력과 현재 외형은 저장·복원 뒤에도 같다", () => {
    expect(HAIR_STYLES).toHaveLength(14);
    for (let hair = 0; hair < HAIR_STYLES.length; hair++) {
      const saved = parseEdited(raw => { raw.state.player.look.hair = hair; raw.createdWith.look.hair = hair; });
      expect(saved.ok).toBe(true);
      if (saved.ok) {
        expect(saved.save.state.player.look.hair).toBe(hair);
        expect(saved.save.createdWith.look.hair).toBe(hair);
      }
    }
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

  it("MLB에서 오래 뛰어 돈과 연봉이 100억 원을 넘어도 읽는다", () => {
    const rich = parseEdited((raw) => {
      raw.state.money = 1_179_600;
      raw.state.contracts[0].salary = 1_200_000;
      raw.state.history[0].salary = 1_200_000;
    });
    expect(rich.ok).toBe(true);
    expect(parseEdited((raw) => (raw.state.money = -1)).ok).toBe(false);
    expect(parseEdited((raw) => (raw.state.money = 1.5)).ok).toBe(false);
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

describe("옛 세이브 (형식 v2)", () => {
  function saveV2(): string {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 2;
    delete raw.createdWith.look;
    delete raw.createdWith.gear;
    delete raw.state.player.look;
    delete raw.state.player.gear;
    return JSON.stringify(raw);
  }

  it("v2 세이브를 불러오면 기본 외형을 넣는다", () => {
    const result = parseSave(saveV2());
    if (!result.ok) throw new Error(result.message);
    expect(result.save.saveVersion).toBe(SAVE_VERSION);
    expect(result.save.state.player.look).toEqual(BATTER.look);
    expect(result.save.state.player.gear).toEqual(BATTER.gear.batter);
    expect(result.save.createdWith.gear).toEqual(BATTER.gear);
  });
});

describe("옛 세이브 (형식 v3)", () => {
  it("없어진 웃는 눈을 고른 선수는 차분한 눈으로 바꾼다", () => {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 3;
    raw.state.player.look.face = 2;
    raw.createdWith.look.face = 2;

    const result = parseSave(JSON.stringify(raw));
    if (!result.ok) throw new Error(result.message);
    expect(result.save.state.player.look.face).toBe(0);
    expect(result.save.createdWith.look.face).toBe(0);
  });
});

describe("옛 세이브 (형식 v4)", () => {
  it("이적 제안 칸이 없는 세이브는 제안 없이 이어 간다", () => {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 4;
    delete raw.state.transferOffers;

    const result = parseSave(JSON.stringify(raw));
    if (!result.ok) throw new Error(result.message);
    expect(result.save.saveVersion).toBe(SAVE_VERSION);
    expect(result.save.state.transferOffers).toEqual([]);
  });
});

describe("옛 세이브 (형식 v5)", () => {
  it("우승 칸이 없는 세이브는 우승 없이 이어 간다", () => {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 5;
    delete raw.state.season.champion;
    for (const season of raw.state.history) delete season.champion;

    const result = parseSave(JSON.stringify(raw));
    if (!result.ok) throw new Error(result.message);
    expect(result.save.saveVersion).toBe(SAVE_VERSION);
    expect(result.save.state.season.champion).toBe(false);
    expect(result.save.state.history.every((season) => season.champion === false)).toBe(true);
  });
});

describe("옛 세이브 (형식 v6)", () => {
  it("대진표 칸이 없는 세이브는 대진 없이 이어 간다", () => {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 6;
    delete raw.state.season.bracket;
    for (const season of raw.state.history) delete season.bracket;

    const result = parseSave(JSON.stringify(raw));
    if (!result.ok) throw new Error(result.message);
    expect(result.save.saveVersion).toBe(SAVE_VERSION);
    expect(result.save.state.season.bracket).toEqual([]);
    expect(result.save.state.history.every((season) => season.bracket.length === 0)).toBe(true);
  });
});

describe("옛 세이브 (형식 v7)", () => {
  it("타격폼을 지우고 구단 코드를 새 코드로 바꾼다", () => {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 7;
    raw.createdWith.gear.batter = { stance: "open", bat: 1 };
    raw.state.player.gear = { stance: "open", bat: 1 };
    raw.state.teamCode = "seoul_comets";
    raw.state.contracts[0].teamCode = "seoul_comets";
    raw.state.season.standings[0].teamCode = "seoul_comets";
    raw.state.history[0].teamCode = "seoul_comets";

    const result = parseSave(JSON.stringify(raw));
    if (!result.ok) throw new Error(result.message);
    const { state, createdWith } = result.save;
    expect(result.save.saveVersion).toBe(SAVE_VERSION);
    expect(createdWith.gear.batter).toEqual({ bat: 1 });
    expect(state.player.gear).toEqual({ bat: 1 });
    expect(state.teamCode).toBe("seoul_twins");
    expect(state.contracts[0].teamCode).toBe("seoul_twins");
    expect(state.season.standings[0].teamCode).toBe("seoul_twins");
    expect(state.history[0].teamCode).toBe("seoul_twins");
  });
});

describe("옛 세이브 (형식 v8)", () => {
  it("출신 학교를 입력으로 옮기고 바뀐 학교와 구단 코드를 새로 쓴다", () => {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 8;
    delete raw.createdWith.school;
    raw.state.player.school = "hanbit_hs";
    raw.state.teamCode = "georgia_braves";
    raw.state.contracts[0].teamCode = "georgia_braves";
    raw.state.history[0].teamCode = "georgia_braves";
    // 당시 해외 순위표는 10팀이었다. 현재 12팀 퓨처스 편성과 별도로 옛 형식을 만든다.
    raw.state.season.standings = raw.state.season.standings.slice(0, 10);
    for (const [index, row] of raw.state.season.standings.entries()) row.teamCode = USA_CODES[index];

    const result = parseSave(JSON.stringify(raw));
    if (!result.ok) throw new Error(result.message);
    expect(result.save.saveVersion).toBe(SAVE_VERSION);
    expect(result.save.createdWith.school).toBe("duksu_hs");
    expect(result.save.state.player.school).toBe("duksu_hs");
    expect(result.save.state.teamCode).toBe("ontario_bluejays");
  });
});

describe("고3 시즌 세이브 (형식 v10)", () => {
  // 드래프트까지 마친 고3 세이브
  function schoolSave(): SaveFile {
    const actions: Action[] = [];
    let state = createCareer("save-school", BATTER);
    while (state.phase !== "wrap_up") {
      const action = nextAction(state);
      actions.push(action);
      state = step(state, action);
    }
    return createSave(BATTER, actions, state);
  }

  it("고3 시즌의 대회 기록과 드래프트 결과를 저장한 그대로 불러온다", () => {
    const save = schoolSave();
    const result = parseSave(JSON.stringify(save));
    if (!result.ok) throw new Error(result.message);
    expect(result.save.state).toEqual(save.state);
    expect(result.save.state.highSchool?.tournaments).toHaveLength(4);
  });

  it("v9 세이브는 고교 기록 없이 이어 간다", () => {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 9;
    delete raw.state.highSchool;
    const result = parseSave(JSON.stringify(raw));
    if (!result.ok) throw new Error(result.message);
    expect(result.save.saveVersion).toBe(SAVE_VERSION);
    expect(result.save.state.highSchool).toBeNull();
  });

  it("v10 세이브의 타격 기록은 수비 칸을 0으로 채워 읽는다", () => {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 10;
    const strip = (value: unknown): void => {
      if (typeof value !== "object" || value === null) return;
      if ("chances" in value) for (const key of ["chances", "errors", "greatPlays"]) delete (value as Record<string, unknown>)[key];
      Object.values(value).forEach(strip);
    };
    strip(raw.state);
    const result = parseSave(JSON.stringify(raw));
    if (!result.ok) throw new Error(result.message);
    expect(result.save.saveVersion).toBe(SAVE_VERSION);
    expect(result.save.state.season.batting?.first_half).toMatchObject({ chances: 0, errors: 0, greatPlays: 0 });
  });

  it("v12 세이브의 자금 강화 기록은 성공 단계로 바꾸고, 5회가 넘으면 5단계로 읽는다", () => {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 12;
    const { potentialLevel, potentialTries, potentialFails, potentialLog, ...state } = raw.state;
    void [potentialLevel, potentialTries, potentialFails, potentialLog];
    raw.state = { ...state, potentialRaises: [1, 1, 1, 1, 1, 1, 1] };
    const result = parseSave(JSON.stringify(raw));
    if (!result.ok) throw new Error(result.message);
    expect(result.save.saveVersion).toBe(SAVE_VERSION);
    expect(result.save.state.potentialLevel).toBe(5);
    expect(result.save.state.potentialTries).toHaveLength(7);
    expect(result.save.state.player.potentialCap).toBe(raw.state.player.potentialCap);
    expect(result.save.state.money).toBe(raw.state.money);
    // v14: 실패 횟수와 쿠폰 사용 기록은 추정하지 않는다
    expect(result.save.state.potentialFails).toBe(0);
    expect(result.save.state.potentialLog).toEqual([]);
  });

  it("없는 대회, 프로가 아닌 지명 구단, 범위를 벗어난 대회 기록을 막는다", () => {
    const edited = (edit: (raw: any) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const raw = JSON.parse(JSON.stringify(schoolSave()));
      edit(raw);
      return parseSave(JSON.stringify(raw)).ok;
    };
    expect(edited(() => undefined)).toBe(true);
    expect(edited((raw) => (raw.state.highSchool.tournaments[0].code = "world_cup"))).toBe(false);
    expect(edited((raw) => (raw.state.highSchool.draft.teamCode = "tokyo_giants"))).toBe(false);
    expect(edited((raw) => (raw.state.highSchool.tournaments[0].wins = 9))).toBe(false);
    expect(edited((raw) => (raw.state.highSchool.tournaments[0].awards = ["mvp_batter"]))).toBe(false);
  });
});

describe("이적 제안 검사", () => {
  it("없는 구단의 제안을 막는다", () => {
    expect(parseEdited((raw) => (raw.state.transferOffers = [{ teamCode: "no_team", years: 2, salary: 100 }])).ok).toBe(false);
  });

  it("받은 제안과 답이 든 세이브를 불러온다", () => {
    const offers = [{ teamCode: "tokyo_giants", years: 2, salary: 30000 }];
    const result = parseEdited((raw) => {
      raw.state.transferOffers = offers;
      raw.state.pendingDecision = "transfer";
    });
    if (!result.ok) throw new Error(result.message);
    expect(result.save.state.transferOffers).toEqual(offers);
  });
});

describe("선수 외형 검사", () => {
  it("범위를 벗어난 외형을 막는다", () => {
    expect(parseEdited((raw) => (raw.state.player.look.skin = 99)).ok).toBe(false);
    expect(parseEdited((raw) => (raw.state.player.look.number = 100)).ok).toBe(false);
    expect(parseEdited((raw) => (raw.state.player.gear.bat = 99)).ok).toBe(false);
    expect(parseEdited((raw) => (raw.createdWith.look.hair = -1)).ok).toBe(false);
  });
});

describe("옛 세이브 (형식 v1)", () => {
  // v2에서 생긴 칸을 지워 v1 세이브를 만든다
  function saveV1(): string {
    const raw = JSON.parse(JSON.stringify(seasonSave()));
    raw.saveVersion = 1;
    delete raw.createdWith.look;
    delete raw.createdWith.gear;
    delete raw.state.player.look;
    delete raw.state.player.gear;
    delete raw.state.pendingEvent;
    for (const key of ["standings", "events", "items"]) delete raw.state.season[key];
    for (const season of raw.state.history) {
      for (const key of ["rank", "awards", "items"]) delete season[key];
    }
    return JSON.stringify(raw);
  }

  it("v1 세이브를 불러오면 지금 형식으로 바꾼다", () => {
    const result = parseSave(saveV1());
    if (!result.ok) throw new Error(result.message);

    const { state } = result.save;
    expect(result.save.saveVersion).toBe(SAVE_VERSION);
    expect(state.pendingEvent).toBeNull();
    expect(state.history[0]).toMatchObject({ rank: null, awards: [], items: [] });
    const mine = state.season.standings.find((row) => row.teamCode === state.teamCode);
    expect(mine).toMatchObject(state.season.team);
  });

  it("바꾼 세이브로 다음 시즌을 이어 할 수 있다", () => {
    const result = parseSave(saveV1());
    if (!result.ok) throw new Error(result.message);
    expect(playToWrapUp(advance(result.save.state)).history).toHaveLength(2);
  });
});

describe("이벤트와 아이템이 들어간 세이브", () => {
  function waitingForEvent(): GameState {
    for (let i = 0; i < 200; i++) {
      const state = step(createGame(`save-event-${i}`, BATTER), { type: "advance" });
      if (state.pendingEvent) return state;
    }
    throw new Error("이벤트를 찾지 못했습니다.");
  }

  it("이벤트에 답하기 전에 저장해도 그대로 불러와 이어 간다", () => {
    const state = waitingForEvent();
    const parsed = parseSave(JSON.stringify(createSave(BATTER, [{ type: "advance" }], state)));
    if (!parsed.ok) throw new Error(parsed.message);

    expect(parsed.save.state.pendingEvent).toEqual(state.pendingEvent);
    const next = step(parsed.save.state, { type: "event_choice", option: 0 });
    expect(next).toEqual(step(state, { type: "event_choice", option: 0 }));
  });

  it("불러오면 답을 기다리던 이벤트를 다시 띄운다", () => {
    const state = waitingForEvent();
    const save = createSave(BATTER, [{ type: "advance" }], state);
    const restored = gameReducer(INITIAL_STORE, { type: "restore", save });
    expect(restored.playback).toEqual({ before: state, log: [] satisfies GameLogEntry[] });
  });

  it("없는 이벤트를 기다리는 세이브를 막는다", () => {
    const raw = JSON.parse(JSON.stringify(createSave(BATTER, [], waitingForEvent())));
    raw.state.pendingEvent.code = "no_such_event";
    expect(parseSave(JSON.stringify(raw)).ok).toBe(false);
  });

  it("순위표 줄 수가 맞지 않는 세이브를 막는다", () => {
    expect(parseEdited((raw) => raw.state.season.standings.pop()).ok).toBe(false);
  });

  it("아이템 구매와 이벤트 선택도 선택 기록으로 저장된다", () => {
    const actions: Action[] = [{ type: "buy_item", item: "custom_bat_basic" }, { type: "event_choice", option: 1 }];
    const parsed = parseSave(JSON.stringify(createSave(BATTER, actions, createGame("save-actions", BATTER))));
    if (!parsed.ok) throw new Error(parsed.message);
    expect(parsed.save.actions).toEqual(actions);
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

    let next = gameReducer(restored, { type: "act", action: nextAction(save.state) });
    if (next.game?.phase === "wrap_up") next = gameReducer(next, { type: "act", action: nextAction(next.game) });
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

describe("v17 투구 집계 이전", () => {
  it("예전 투수 기록은 새 집계를 0으로 만들지 않고 null로 보존한다", () => {
    const game=createGame("old-pitching",STARTER);
    const old={...emptyPitchingLine(),games:2,gs:2,outs:36,so:12};
    delete old.qs;delete old.cg;delete old.bf;
    game.season.pitching={first_half:old};
    game.season.allStar={ovr:80,popularity:70,score:77,selection:"starter",status:"played",pitching:old};
    const parsed=parseSave(JSON.stringify({...createSave(STARTER,[],game),saveVersion:16}));
    expect(parsed.ok).toBe(true);
    if(!parsed.ok)return;
    const line=parsed.save.state.season.pitching!.first_half!;
    expect(line).toMatchObject({qs:null,cg:null,bf:null,outs:36,so:12});
    const sum=sumPitchingLines([line,{...emptyPitchingLine(),qs:1,cg:1,bf:30}]);
    expect(sum.qs).toBeNull();expect(sum.cg).toBeNull();expect(sum.bf).toBeNull();
    expect(sum.outs).toBe(36);
    expect(parsed.save.state.season.allStar?.pitching).toMatchObject({qs:null,cg:null,bf:null,outs:36});
    expect(parseSave(JSON.stringify(parsed.save))).toEqual(parsed);
  });
});

describe("v18 일본 리그 편성 이전", () => {
  it("v17 통합 표에 소속 조를 만들어 넣지 않고 승패·진행 상태를 보존한다", () => {
    const game=createGame("old-japan-save",BATTER);
    game.teamCode="tokyo_giants";
    game.season.standings=JAPAN_TEAMS.map((team,i)=>({teamCode:team.code,wins:40-i,losses:32+i,strength:0}));
    const raw={...createSave(BATTER,[],game),saveVersion:17};
    const parsed=parseSave(JSON.stringify(raw));
    expect(parsed.ok).toBe(true);
    if(!parsed.ok)return;
    expect(parsed.save.saveVersion).toBe(21);
    expect(parsed.save.state).toEqual(game);
    expect(parsed.save.state.season.standings.some(row=>row.group)).toBe(false);
  });
});
