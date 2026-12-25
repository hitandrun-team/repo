import { describe, expect, it } from "vitest";
import { createCareer, createGame } from "@/engine";
import { createSave, parseSave, type SaveFile } from "@/storage/saveFile";
import {
  careerCreateBody,
  checkServer,
  deleteCareerOnServer,
  pushCareer,
  rankingBoard,
  retiredCareerSave,
  retiredCareers,
  saveFromServer,
  saveUploadBody,
  serverClient,
  serverErrorMessage,
  wakeServer,
  withSession,
  type ServerClient,
} from "@/storage/remote";
import { type Session } from "@/storage/auth";
import { BATTER, STARTER, playCareer } from "../engine/helpers";

type Call = { method: string; path: string; headers: Record<string, string>; body: unknown };
type Reply = { status: number; body?: unknown } | "network_error";

// 경로마다 정해 둔 답을 돌려주는 가짜 서버. 받은 요청은 calls에 쌓는다.
// 같은 경로에 Reply[]를 주면 차례로 소비한다 (토큰 갱신 시나리오 등에 사용).
function fakeServer(routes: Record<string, Reply | Reply[]>) {
  const calls: Call[] = [];
  const fetcher = async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ method, path: url.pathname, headers: (init?.headers ?? {}) as Record<string, string>, body });
    const route = routes[`${method} ${url.pathname}`];
    const reply = Array.isArray(route) ? route.shift() : route;
    if (!reply || reply === "network_error") throw new TypeError("Failed to fetch");
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), { status: reply.status });
  };
  const client = serverClient({ url: "http://localhost:8000/" }, fetcher) as ServerClient;
  return { client, calls, writes: () => calls.filter((call) => call.method !== "GET").map((call) => `${call.method} ${call.path}`) };
}

const notFound = { status: 404, body: { success: false, error: { code: "CAREER_NOT_FOUND", message: "No active career found." } } };
const career = (id: number, seed: string, status = "active") => ({ id, name: "김하늘", status, seed });

function saveOf(state = createCareer("remote-test", BATTER), input = BATTER): SaveFile {
  return createSave(input, [], state);
}

describe("서버 연결 설정", () => {
  it("주소가 없으면 서버 기능을 끄고, 있으면 끝의 / 를 뗀다", () => {
    expect(serverClient({})).toBeNull();
    expect(serverClient({ url: "  " })).toBeNull();
    expect(serverClient({ url: "http://localhost:8000//" })).toMatchObject({ baseUrl: "http://localhost:8000", accessToken: null });
  });
});

describe("서버로 보내는 형식", () => {
  it("커리어 생성 요청은 ERD careers 칸 이름을 쓴다", () => {
    const save = saveOf(createCareer("remote-pitcher", STARTER), STARTER);
    const { player } = save.state;
    expect(careerCreateBody(save)).toEqual({
      name: player.name,
      position: "SP",
      role: "pitcher",
      archetype: player.archetype,
      bats: player.bats,
      throws: player.throws,
      potential: player.potential,
      seed: save.state.seed,
      engine_version: save.state.engineVersion,
      rules_version: save.state.rulesVersion,
    });
  });

  it("세이브는 선택 기록과 나머지로 나눠 보내고, 받으면 원래 세이브로 되돌릴 수 있다", () => {
    const save = createSave(BATTER, [{ type: "advance" }], createGame("remote-roundtrip", BATTER));
    const body = saveUploadBody(save);
    expect(body.save_version).toBe(save.saveVersion);
    expect(body.actions).toEqual(save.actions);
    expect(body.snapshot).not.toHaveProperty("actions");
    const back = parseSave(JSON.stringify(saveFromServer(JSON.parse(JSON.stringify(body)))));
    expect(back).toEqual({ ok: true, save });
  });
});

describe("요청과 오류", () => {
  it("로그인하지 않은 상태에서는 Authorization 머리글 없이 요청을 보낸다", async () => {
    const server = fakeServer({ "GET /health": { status: 200, body: { status: "ok" } } });
    expect(await checkServer(server.client)).toEqual({ ok: true, value: { status: "ok" } });
    expect(server.calls[0].headers["X-User-Id"]).toBeUndefined();
    expect(server.calls[0].headers["Authorization"]).toBeUndefined();
  });

  it("서버에 닿지 못하면 offline, 서버 오류 형식은 코드와 메시지를 읽고, 형식이 다르면 invalid", async () => {
    expect(await checkServer(fakeServer({ "GET /health": "network_error" }).client)).toEqual({ ok: false, error: { kind: "offline" } });
    expect(await checkServer(fakeServer({ "GET /health": { status: 200, body: { status: "down" } } }).client)).toEqual({
      ok: false,
      error: { kind: "invalid" },
    });
    expect(await checkServer(fakeServer({ "GET /health": { status: 422, body: { detail: [{ msg: "Field required" }] } } }).client)).toEqual({
      ok: false,
      error: { kind: "http", status: 422, code: "VALIDATION_ERROR", message: "" },
    });
    expect(await checkServer(fakeServer({ "GET /health": notFound }).client)).toEqual({
      ok: false,
      error: { kind: "http", status: 404, code: "CAREER_NOT_FOUND", message: "No active career found." },
    });
  });

  it("오류마다 화면 문구가 있다", () => {
    expect(serverErrorMessage({ kind: "offline" })).toContain("백엔드 서버");
    expect(serverErrorMessage({ kind: "other_career", careerId: 4 })).toContain("4번");
    expect(serverErrorMessage({ kind: "http", status: 500, code: "HTTP_500", message: "" })).toContain("500");
  });
});

describe("커리어 올리기", () => {
  it("서버에 커리어가 없으면 새로 만들고 세이브를 올린다", async () => {
    const save = saveOf();
    const server = fakeServer({
      "GET /api/v1/careers/me": notFound,
      "POST /api/v1/careers": { status: 201, body: career(12, save.state.seed) },
      "PUT /api/v1/careers/me/save": { status: 204 },
    });
    expect(await pushCareer(server.client, save)).toEqual({ ok: true, value: { careerId: 12, created: true, retired: false } });
    expect(server.writes()).toEqual(["POST /api/v1/careers", "PUT /api/v1/careers/me/save"]);
    expect(server.calls[1].body).toEqual(careerCreateBody(save));
    expect(server.calls[2].body).toEqual(saveUploadBody(save));
  });

  it("서버에 같은 커리어가 있으면 세이브만 덮어쓴다", async () => {
    const save = saveOf();
    const server = fakeServer({
      "GET /api/v1/careers/me": { status: 200, body: career(12, save.state.seed) },
      "PUT /api/v1/careers/me/save": { status: 204 },
    });
    expect(await pushCareer(server.client, save)).toEqual({ ok: true, value: { careerId: 12, created: false, retired: false } });
    expect(server.writes()).toEqual(["PUT /api/v1/careers/me/save"]);
  });

  it("서버에 다른 커리어가 있으면 아무것도 쓰지 않는다", async () => {
    const server = fakeServer({ "GET /api/v1/careers/me": { status: 200, body: career(5, "other-seed") } });
    expect(await pushCareer(server.client, saveOf())).toEqual({ ok: false, error: { kind: "other_career", careerId: 5 }, failedAt: "save" });
    expect(server.writes()).toEqual([]);
  });

  it("커리어 조회가 404가 아닌 오류면 거기서 멈춘다", async () => {
    const server = fakeServer({ "GET /api/v1/careers/me": { status: 500, body: null } });
    const result = await pushCareer(server.client, saveOf());
    expect(result).toMatchObject({ ok: false, error: { kind: "http", status: 500 }, failedAt: "save" });
    expect(server.writes()).toEqual([]);
  });

  it("은퇴한 커리어는 만들고 세이브를 올린 뒤 은퇴 처리까지 한다", async () => {
    const retired = playCareer(createGame("remote-retired", BATTER), 40);
    expect(retired.careerStatus).toBe("retired");
    const save = saveOf(retired);
    const server = fakeServer({
      "GET /api/v1/careers/me": notFound,
      "GET /api/v1/careers/me/retired": { status: 200, body: [] },
      "POST /api/v1/careers": { status: 201, body: career(20, save.state.seed) },
      "PUT /api/v1/careers/me/save": { status: 204 },
      "POST /api/v1/seasons/records": { status: 201 },
      "POST /api/v1/careers/me/retirement": { status: 200, body: career(20, save.state.seed, "retired") },
    });
    expect(await pushCareer(server.client, save)).toEqual({ ok: true, value: { careerId: 20, created: true, retired: true } });
    expect(server.writes()).toEqual(["POST /api/v1/careers", "PUT /api/v1/careers/me/save", ...retired.history.filter(record => !record.service).map(() => "POST /api/v1/seasons/records"), "POST /api/v1/careers/me/retirement"]);
    expect(server.calls.at(-1)?.body).toEqual({ retire_reason: retired.retireReason });
  });

  it("은퇴 처리에서만 실패하면 세이브는 올라갔다고 알리고, 다시 누르면 같은 커리어로 이어서 은퇴 처리한다", async () => {
    const retired = playCareer(createGame("remote-retired", BATTER), 40);
    const save = saveOf(retired);
    const first = fakeServer({
      "GET /api/v1/careers/me": notFound,
      "GET /api/v1/careers/me/retired": { status: 200, body: [] },
      "POST /api/v1/careers": { status: 201, body: career(20, save.state.seed) },
      "PUT /api/v1/careers/me/save": { status: 204 },
      "POST /api/v1/seasons/records": { status: 201 },
      "POST /api/v1/careers/me/retirement": "network_error",
    });
    expect(await pushCareer(first.client, save)).toEqual({ ok: false, error: { kind: "offline" }, failedAt: "retirement" });

    const again = fakeServer({
      "GET /api/v1/careers/me": { status: 200, body: career(20, save.state.seed) },
      "PUT /api/v1/careers/me/save": { status: 204 },
      "POST /api/v1/seasons/records": { status: 201 },
      "POST /api/v1/careers/me/retirement": { status: 200, body: career(20, save.state.seed, "retired") },
    });
    expect(await pushCareer(again.client, save)).toEqual({ ok: true, value: { careerId: 20, created: false, retired: true } });
    expect(again.writes()).toEqual(["PUT /api/v1/careers/me/save", ...retired.history.filter(record => !record.service).map(() => "POST /api/v1/seasons/records"), "POST /api/v1/careers/me/retirement"]);
  });

  it("은퇴 기록이 이미 서버에 있으면 다시 만들지 않는다", async () => {
    const retired = playCareer(createGame("remote-retired", BATTER), 40);
    const save = saveOf(retired);
    const server = fakeServer({
      "GET /api/v1/careers/me": notFound,
      "GET /api/v1/careers/me/retired": { status: 200, body: [career(20, save.state.seed, "retired")] },
    });
    expect(await pushCareer(server.client, save)).toEqual({ ok: true, value: { careerId: 20, created: false, retired: true } });
    expect(server.writes()).toEqual([]);
  });
});

describe("은퇴 선수 불러오기 (내 구단)", () => {
  const row = (id: number, seed: string, role = "batter", position = "SS") => ({ ...career(id, seed, "retired"), role, position });

  it("은퇴 목록은 타자·투수와 포지션까지 읽는다", async () => {
    const server = fakeServer({ "GET /api/v1/careers/me/retired": { status: 200, body: [row(3, "a"), row(4, "b", "pitcher", "SP")] } });
    const result = await retiredCareers(server.client);
    expect(result).toEqual({ ok: true, value: [row(3, "a"), row(4, "b", "pitcher", "SP")] });
  });

  it("은퇴한 커리어의 세이브를 받아서 형식 검사를 거친 세이브로 돌려준다", async () => {
    const retired = playCareer(createGame("remote-retired", BATTER), 40);
    const save = saveOf(retired);
    const server = fakeServer({ "GET /api/v1/careers/me/retired/20/save": { status: 200, body: saveUploadBody(save) } });
    const result = await retiredCareerSave(server.client, 20);
    expect(result.ok && result.value.state.player.name).toBe(retired.player.name);
    expect(result.ok && result.value.state.careerStatus).toBe("retired");
  });

  it("서버에 아직 엔드포인트가 없으면 404로, 세이브가 망가졌으면 invalid로 실패한다", async () => {
    const missing = fakeServer({});
    missing.client.fetch = async () => new Response(JSON.stringify({ detail: "Not Found" }), { status: 404 });
    const notThere = await retiredCareerSave(missing.client, 20);
    expect(notThere.ok === false && notThere.error).toMatchObject({ kind: "http", status: 404 });

    const broken = fakeServer({
      "GET /api/v1/careers/me/retired/20/save": { status: 200, body: { save_version: 10, actions: [], snapshot: { state: {} } } },
    });
    expect(await retiredCareerSave(broken.client, 20)).toMatchObject({ ok: false, error: { kind: "unreadable" } });
  });
});

describe("서버 커리어 삭제", () => {
  it("seed 없이 호출하면 무조건 DELETE를 보낸다", async () => {
    const server = fakeServer({ "DELETE /api/v1/careers/me": { status: 204 } });
    expect(await deleteCareerOnServer(server.client)).toEqual({ ok: true, value: undefined });
    expect(server.writes()).toEqual(["DELETE /api/v1/careers/me"]);
  });

  it("seed가 일치하면 DELETE를 보낸다", async () => {
    const server = fakeServer({
      "GET /api/v1/careers/me": { status: 200, body: career(3, "my-seed") },
      "DELETE /api/v1/careers/me": { status: 204 },
    });
    expect(await deleteCareerOnServer(server.client, undefined, undefined, "my-seed")).toEqual({ ok: true, value: undefined });
    expect(server.writes()).toEqual(["DELETE /api/v1/careers/me"]);
  });

  it("seed가 다르면 DELETE를 보내지 않는다", async () => {
    const server = fakeServer({
      "GET /api/v1/careers/me": { status: 200, body: career(5, "other-seed") },
    });
    expect(await deleteCareerOnServer(server.client, undefined, undefined, "my-seed")).toEqual({ ok: true, value: undefined });
    expect(server.writes()).toEqual([]);
  });
});

describe("전체 랭킹", () => {
  const board = {
    category: "best_ovr",
    updated_at: "2026-11-10T12:30:00Z",
    entries: [
      { rank: 1, career_id: 9, player_name: "김한결", nickname: null, role: "batter", position: "CF", last_team_code: "queens_mets", value: 97 },
      { rank: 2, career_id: 4, player_name: "이도윤", nickname: "도윤", role: "pitcher", position: "SP", last_team_code: null, value: 95 },
    ],
  };

  it("부문과 개수를 물어서 순위표를 받는다", async () => {
    const server = fakeServer({ "GET /api/v1/rankings": { status: 200, body: board } });
    expect(await rankingBoard(server.client, "best_ovr", 20)).toEqual({ ok: true, value: board });
  });

  it("주소 뒤에 부문과 개수를 붙인다", async () => {
    const urls: string[] = [];
    const server = fakeServer({});
    server.client.fetch = async (input) => {
      urls.push(input);
      return new Response(JSON.stringify(board), { status: 200 });
    };
    await rankingBoard(server.client, "mlb_mvp");
    expect(urls).toEqual(["http://localhost:8000/api/v1/rankings?category=mlb_mvp&limit=50"]);
  });

  it("서버에 아직 없으면 404로, 순위가 0 이하이면 형식 오류로 실패한다", async () => {
    const missing = fakeServer({ "GET /api/v1/rankings": { status: 404, body: { detail: "Not Found" } } });
    const result = await rankingBoard(missing.client, "best_ovr");
    expect(result.ok === false && result.error).toMatchObject({ kind: "http", status: 404 });

    const broken = fakeServer({ "GET /api/v1/rankings": { status: 200, body: { ...board, entries: [{ ...board.entries[0], rank: 0 }] } } });
    expect(await rankingBoard(broken.client, "best_ovr")).toEqual({ ok: false, error: { kind: "invalid" } });
  });
});

describe("잠든 서버 깨우기", () => {
  it("/health를 한 번 부르고, 실패해도 오류를 던지지 않는다", async () => {
    const { client, calls } = fakeServer({});
    wakeServer(client);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(calls.map((call) => call.path)).toEqual(["/health"]);
  });
});

describe("withSession 토큰 갱신 후 재사용 (회귀)", () => {
  // useRetiredPlayers에서 목록 조회 → 토큰 갱신 → 선수별 세이브 조회 시나리오.
  // 과거 버그: snapshot으로 복사한 accessToken을 쓰면 갱신 후에도 헌 토큰으로 요청해 불필요한 재갱신 발생.
  // 수정 후: withSession 클라이언트를 직접 쓰면 갱신된 accessToken을 바로 반영한다.

  const session: Session = { userId: 1, nickname: "테스트", accessToken: "access-1", refreshToken: "refresh-1" };
  const retiredRow = (id: number) => ({ id, name: "테스터", status: "retired", seed: `seed-${id}`, role: "batter", position: "SS" });

  function retiredSaveBody() {
    const state = playCareer(createGame("stale-token-retired", BATTER), 40);
    return saveUploadBody(saveOf(state));
  }

  function saveOf(state = createCareer("stale-token-test", BATTER)) {
    return createSave(BATTER, [], state);
  }

  it("목록 조회에서 토큰이 갱신되면 선수별 세이브 조회는 갱신된 토큰으로 보낸다", async () => {
    const retiredBody = retiredSaveBody();
    const server = fakeServer({
      "GET /api/v1/careers/me/retired": [
        { status: 401, body: { detail: "expired" } },
        { status: 200, body: [retiredRow(5)] },
      ],
      "POST /api/v1/auth/reissue": { status: 200, body: { access_token: "access-2", refresh_token: "refresh-2" } },
      "GET /api/v1/careers/me/retired/5/save": { status: 200, body: retiredBody },
    });
    const refreshed: Session[] = [];
    const authed = withSession(server.client, session, (s) => refreshed.push(s));

    await retiredCareers(authed);
    await retiredCareerSave(authed, 5);

    // 재발급은 단 한 번만 일어났어야 한다
    expect(server.calls.filter((c) => c.path === "/api/v1/auth/reissue")).toHaveLength(1);

    // 세이브 조회는 갱신된 토큰으로 갔어야 한다
    const saveCall = server.calls.find((c) => c.path === "/api/v1/careers/me/retired/5/save");
    expect(saveCall?.headers.Authorization).toBe("Bearer access-2");
  });

  it("목록 조회 성공 후 세이브 조회가 401이 나도 한 번 더 갱신하고 재시도한다", async () => {
    const retiredBody = retiredSaveBody();
    const server = fakeServer({
      "GET /api/v1/careers/me/retired": { status: 200, body: [retiredRow(7)] },
      "GET /api/v1/careers/me/retired/7/save": [
        { status: 401, body: { detail: "expired" } },
        { status: 200, body: retiredBody },
      ],
      "POST /api/v1/auth/reissue": { status: 200, body: { access_token: "access-2", refresh_token: "refresh-2" } },
    });
    const authed = withSession(server.client, session, () => {});

    const list = await retiredCareers(authed);
    expect(list.ok).toBe(true);

    const save = await retiredCareerSave(authed, 7);
    expect(save.ok).toBe(true);

    expect(server.calls.filter((c) => c.path === "/api/v1/auth/reissue")).toHaveLength(1);
  });
});
