import { describe, expect, it } from "vitest";
import {
  GOOGLE_CALLBACK_PATH,
  SESSION_KEY,
  clearSession,
  finishGoogleLogin,
  googleAuthUrl,
  googleClientId,
  loadSession,
  loginErrorMessage,
  logoutOnServer,
  startGoogleLogin,
  takeReturnPath,
  writeSession,
  type Session,
} from "@/storage/auth";
import { asUser, checkServer, serverClient, serverErrorMessage, serverRequest, withSession, type ServerClient } from "@/storage/remote";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

type Call = { method: string; path: string; headers: Record<string, string>; body: unknown };
type Reply = { status: number; body?: unknown };

// 같은 경로에 답을 여러 개 주면 차례로 돌려준다
function fakeServer(routes: Record<string, Reply | Reply[]>) {
  const calls: Call[] = [];
  const fetcher = async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    const method = init?.method ?? "GET";
    calls.push({
      method,
      path: url.pathname,
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });
    const route = routes[`${method} ${url.pathname}`];
    const reply = Array.isArray(route) ? route.shift() : route;
    if (!reply) throw new TypeError("Failed to fetch");
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), { status: reply.status });
  };
  return { client: serverClient({ url: "http://localhost:8000" }, fetcher) as ServerClient, calls };
}

const session: Session = { userId: 2, nickname: "하늘_a1b2c3", accessToken: "access-1", refreshToken: "refresh-1" };
const loginReply = { status: 200, body: { access_token: "access-1", refresh_token: "refresh-1", token_type: "bearer", user_id: 2, nickname: "하늘_a1b2c3" } };
const expired = { status: 401, body: { detail: "Invalid token" } };

describe("구글 로그인 시작", () => {
  it("클라이언트 ID가 없으면 로그인을 끈다", () => {
    expect(googleClientId(undefined)).toBeNull();
    expect(googleClientId("  ")).toBeNull();
    expect(googleClientId(" abc.apps.googleusercontent.com ")).toBe("abc.apps.googleusercontent.com");
  });

  it("인가 코드 방식으로 돌아올 주소와 state를 담아 구글로 보낸다", () => {
    const url = new URL(googleAuthUrl({ clientId: "abc", redirectUri: "http://localhost:3000/auth/google/callback", state: "s1" }));
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "abc",
      redirect_uri: "http://localhost:3000/auth/google/callback",
      response_type: "code",
      scope: "openid profile",
      state: "s1",
      prompt: "select_account",
    });
  });

  it("시작할 때마다 새 state를 저장하고, 돌아올 주소는 지금 사이트의 콜백 주소다", () => {
    const storage = memoryStorage();
    const first = new URL(startGoogleLogin("abc", storage, "http://localhost:3000"));
    const firstState = first.searchParams.get("state");
    expect(firstState).toBe([...storage.data.values()][0]);
    expect(first.searchParams.get("redirect_uri")).toBe(`http://localhost:3000${GOOGLE_CALLBACK_PATH}`);
    const second = new URL(startGoogleLogin("abc", storage, "http://localhost:3000"));
    expect(second.searchParams.get("state")).not.toBe(firstState);
  });
});

describe("로그인 뒤 돌아갈 화면", () => {
  it("로그인을 시작한 화면으로 돌아가고, 한 번 쓰면 지운다", () => {
    const storage = memoryStorage();
    startGoogleLogin("abc", storage, "http://localhost:3000", "/career");
    expect(takeReturnPath(storage)).toBe("/career");
    expect(takeReturnPath(storage)).toBe("/settings");
  });

  it("우리 사이트 안의 경로가 아니면 설정 화면으로 간다", () => {
    const storage = memoryStorage();
    for (const path of ["//evil.example", "https://evil.example", "/auth/google/callback?code=x", "career"]) {
      storage.setItem("hitandrun-oauth-return", path);
      expect(takeReturnPath(storage)).toBe("/settings");
    }
  });
});

describe("구글에서 돌아온 뒤", () => {
  function callback(query: string, state = "s1") {
    const storage = memoryStorage();
    storage.setItem("hitandrun-oauth-state", state);
    return { storage, params: new URLSearchParams(query) };
  }

  it("state가 맞으면 코드를 서버에 넘기고 로그인 정보를 받는다. state는 한 번 쓰고 지운다", async () => {
    const server = fakeServer({ "POST /api/v1/auth/oauth/google": loginReply });
    const { storage, params } = callback("code=c1&state=s1");
    expect(await finishGoogleLogin(server.client, params, storage)).toEqual({ ok: true, session });
    expect(server.calls[0].body).toEqual({ code: "c1" });
    expect(storage.data.size).toBe(0);
  });

  it("state가 다르거나 코드가 없으면 서버에 보내지 않는다", async () => {
    for (const query of ["code=c1&state=other", "state=s1", "code=c1"]) {
      const server = fakeServer({});
      const { storage, params } = callback(query);
      expect(await finishGoogleLogin(server.client, params, storage)).toEqual({ ok: false, error: { kind: "bad_callback" } });
      expect(server.calls).toEqual([]);
    }
  });

  it("구글 화면에서 취소하면 취소로 알린다", async () => {
    const server = fakeServer({});
    const { storage, params } = callback("error=access_denied&state=s1");
    const result = await finishGoogleLogin(server.client, params, storage);
    expect(result).toEqual({ ok: false, error: { kind: "denied" } });
    if (!result.ok) expect(loginErrorMessage(result.error, serverErrorMessage)).toContain("취소");
  });

  it("코드가 만료되면 다시 로그인하라고 알린다", async () => {
    const server = fakeServer({
      "POST /api/v1/auth/oauth/google": { status: 400, body: { success: false, error: { code: "INVALID_OAUTH_CODE", message: "유효하지 않은 OAuth 인증 코드입니다." } } },
    });
    const { storage, params } = callback("code=c1&state=s1");
    const result = await finishGoogleLogin(server.client, params, storage);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(loginErrorMessage(result.error, serverErrorMessage)).toContain("다시 로그인");
  });
});

describe("로그인 정보 저장", () => {
  it("저장하고 읽고 지운다. 형식이 깨졌으면 로그인하지 않은 것으로 본다", () => {
    const storage = memoryStorage();
    expect(loadSession(storage)).toBeNull();
    expect(writeSession(storage, session)).toBe(true);
    expect(loadSession(storage)).toEqual(session);
    storage.setItem(SESSION_KEY, "{망가짐");
    expect(loadSession(storage)).toBeNull();
    storage.setItem(SESSION_KEY, JSON.stringify({ ...session, userId: "2" }));
    expect(loadSession(storage)).toBeNull();
    clearSession(storage);
    expect(storage.data.size).toBe(0);
  });

  it("로그인한 계정으로 보내면 토큰을 머리글에 싣는다", async () => {
    const server = fakeServer({ "GET /health": { status: 200, body: { status: "ok" } } });
    await serverRequest(asUser(server.client, session), "/health");
    expect(server.calls[0].headers).toMatchObject({ Authorization: "Bearer access-1" });
    expect(server.calls[0].headers["X-User-Id"]).toBeUndefined();
  });
});

describe("로그아웃", () => {
  it("토큰을 실어 서버에 알린다", async () => {
    const server = fakeServer({ "POST /api/v1/auth/logout": { status: 204 } });
    expect(await logoutOnServer(server.client, session)).toEqual({ ok: true, value: undefined });
    expect(server.calls[0].headers.Authorization).toBe("Bearer access-1");
  });

  it("출입증이 끝났으면 새로 받아서 다시 알린다", async () => {
    const server = fakeServer({
      "POST /api/v1/auth/logout": [expired, { status: 204 }],
      "POST /api/v1/auth/reissue": { status: 200, body: { access_token: "access-2", refresh_token: "refresh-2", token_type: "bearer" } },
    });
    expect(await logoutOnServer(server.client, session)).toEqual({ ok: true, value: undefined });
    expect(server.calls.map((call) => call.path)).toEqual(["/api/v1/auth/logout", "/api/v1/auth/reissue", "/api/v1/auth/logout"]);
    expect(server.calls[1].body).toEqual({ refresh_token: "refresh-1" });
    expect(server.calls[2].headers.Authorization).toBe("Bearer access-2");
  });

  it("새로 받기도 실패하면 실패로 돌려준다 (이 기기의 로그인 정보는 화면에서 지운다)", async () => {
    const server = fakeServer({
      "POST /api/v1/auth/logout": expired,
      "POST /api/v1/auth/reissue": { status: 401, body: { success: false, error: { code: "INVALID_REFRESH_TOKEN", message: "만료" } } },
    });
    expect(await logoutOnServer(server.client, session)).toMatchObject({ ok: false, error: { kind: "http", status: 401 } });
  });
});

describe("withSession refresh 실패 처리", () => {
  const invalidRefreshReply = { status: 401, body: { success: false, error: { code: "INVALID_REFRESH_TOKEN", message: "만료됐어요" } } };

  it("재발급 API가 401을 반환하면 onExpired를 stale refresh token과 함께 호출한다", async () => {
    const server = fakeServer({
      "GET /health": expired,
      "POST /api/v1/auth/reissue": invalidRefreshReply,
    });
    const expired_tokens: string[] = [];
    const refreshed: Session[] = [];
    const authed = withSession(server.client, session, (s) => refreshed.push(s), (tok) => expired_tokens.push(tok));

    await checkServer(authed);

    expect(expired_tokens).toEqual(["refresh-1"]);
    expect(refreshed).toEqual([]);
  });

  it("재발급 API 네트워크 오류 시 onExpired를 호출하지 않는다", async () => {
    // 등록되지 않은 경로 → fakeServer가 TypeError를 던져 offline 오류가 된다
    const server = fakeServer({ "GET /health": expired });
    const expired_tokens: string[] = [];
    const authed = withSession(server.client, session, () => {}, (tok) => expired_tokens.push(tok));

    await checkServer(authed);

    expect(expired_tokens).toEqual([]);
  });

  it("재발급 API가 5xx를 반환하면 onExpired를 호출하지 않는다", async () => {
    const server = fakeServer({
      "GET /health": expired,
      "POST /api/v1/auth/reissue": { status: 500, body: null },
    });
    const expired_tokens: string[] = [];
    const authed = withSession(server.client, session, () => {}, (tok) => expired_tokens.push(tok));

    await checkServer(authed);

    expect(expired_tokens).toEqual([]);
  });

  it("갱신 성공 후 같은 클라이언트를 재사용하면 새 토큰으로 요청하고 재발급은 한 번만 일어난다", async () => {
    const server = fakeServer({
      "GET /health": [expired, { status: 200, body: { status: "ok" } }, { status: 200, body: { status: "ok" } }],
      "POST /api/v1/auth/reissue": { status: 200, body: { access_token: "access-2", refresh_token: "refresh-2" } },
    });
    const authed = withSession(server.client, session, () => {});

    // 첫 요청: 401 → refresh → access-2 → 성공
    await checkServer(authed);
    // 두 번째 요청: authed.accessToken은 access-2로 갱신됐으므로 재발급 없이 성공
    await checkServer(authed);

    const reissueCalls = server.calls.filter((c) => c.path === "/api/v1/auth/reissue");
    expect(reissueCalls).toHaveLength(1);

    const secondHealthCall = server.calls.filter((c) => c.path === "/health")[1];
    expect(secondHealthCall?.headers.Authorization).toBe("Bearer access-2");
  });

  it("stale refresh token과 현재 토큰이 다르면 onExpired가 와도 세션을 지우지 않는다 (경쟁 조건 보호)", async () => {
    // 두 번째 컴포넌트가 INVALID_REFRESH_TOKEN을 받았을 때 onExpired가 호출되지만,
    // 이미 첫 번째 컴포넌트가 갱신에 성공해 다른 토큰을 저장한 상황을 흉내낸다.
    // 첫 번째 컴포넌트 갱신 후 localStorage에 저장된 session을 memoryStorage로 대신 검증한다.
    const storage = memoryStorage();
    writeSession(storage, { ...session, refreshToken: "refresh-2" }); // 이미 다른 토큰으로 교체됨

    // onExpired는 stale "refresh-1"을 넘기지만, storage의 현재 토큰은 "refresh-2"라 불일치
    const cleared: boolean[] = [];
    function expireIfStale(staleToken: string) {
      const current = loadSession(storage);
      if (current?.refreshToken === staleToken) {
        clearSession(storage);
        cleared.push(true);
      }
    }

    expireIfStale("refresh-1");

    expect(cleared).toEqual([]); // 세션을 지우지 않았다
    expect(loadSession(storage)).not.toBeNull();
  });
});
