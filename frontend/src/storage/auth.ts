// 구글 로그인 (FE.md 5.3). 팀원 서버(/auth/oauth/google)는 "인가 코드" 방식을 쓴다.
//  1. 게임이 구글 로그인 화면으로 보낸다 (startGoogleLogin)
//  2. 구글이 1회용 코드를 붙여 GOOGLE_CALLBACK_PATH로 돌려보낸다
//  3. 게임이 코드를 서버에 넘기면, 서버가 비밀 값으로 구글에 확인하고 로그인 토큰을 준다 (finishGoogleLogin)
// 클라이언트 ID(NEXT_PUBLIC_GOOGLE_CLIENT_ID)는 공개 값이다. 클라이언트 보안 비밀은 서버 .env에만 둔다.

import { z } from "zod";
import { API_PREFIX, serverRequest, type ServerClient, type ServerError, type ServerResult } from "./remote";

export const GOOGLE_CALLBACK_PATH = "/auth/google/callback";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
// openid는 계정 번호(sub), profile은 이름. 팀원 서버가 이름으로 닉네임을 만든다 (💬E26)
const GOOGLE_SCOPE = "openid profile";

export const SESSION_KEY = "hitandrun-session-v1";
const STATE_KEY = "hitandrun-oauth-state";
// 로그인을 마치고 돌아갈 화면
const RETURN_KEY = "hitandrun-oauth-return";

type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function googleClientId(value = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID): string | null {
  return value?.trim() || null;
}

// ── 로그인 정보 (localStorage) ──
// 토큰을 localStorage에 두면 페이지에서 도는 모든 스크립트가 읽을 수 있다. 외부 스크립트를 넣지 않는 지금은 이렇게 두고,
// 배포 전에 서버가 httpOnly 쿠키로 주는 방식을 검토한다 (💬E26)

const sessionSchema = z.object({
  userId: z.int().positive(),
  nickname: z.string(),
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
});
export type Session = z.infer<typeof sessionSchema>;

// 저장된 글자를 로그인 정보로 바꾼다. 없거나 형식이 깨졌으면 로그인하지 않은 것으로 본다
export function parseSession(text: string | null): Session | null {
  if (text === null) return null;
  try {
    const parsed = sessionSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function loadSession(storage: KeyValueStorage): Session | null {
  try {
    return parseSession(storage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function writeSession(storage: KeyValueStorage, session: Session): boolean {
  try {
    storage.setItem(SESSION_KEY, JSON.stringify(session));
    return true;
  } catch {
    return false;
  }
}

export function clearSession(storage: KeyValueStorage): void {
  try {
    storage.removeItem(SESSION_KEY);
  } catch {
    // 지우지 못해도 다음 로그인이 덮어쓴다
  }
}

// ── 1단계: 구글 로그인 화면 주소 ──

export function googleAuthUrl({ clientId, redirectUri, state }: { clientId: string; redirectUri: string; state: string }): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPE,
    state,
    // 여러 계정을 쓰는 사람이 고를 수 있게
    prompt: "select_account",
  });
  return `${GOOGLE_AUTH_URL}?${params}`;
}

// state는 "이 로그인은 우리 게임이 시작했다"는 표시다. 돌아왔을 때 같은 값인지 확인해서,
// 다른 사이트가 꾸며 보낸 로그인 응답을 받지 않는다. 탭 하나에서만 쓰면 되므로 sessionStorage에 둔다
export function startGoogleLogin(clientId: string, stateStorage: KeyValueStorage, origin: string, returnTo = "/settings"): string {
  const state = crypto.randomUUID();
  stateStorage.setItem(STATE_KEY, state);
  stateStorage.setItem(RETURN_KEY, returnTo);
  return googleAuthUrl({ clientId, redirectUri: `${origin}${GOOGLE_CALLBACK_PATH}`, state });
}

// 로그인 뒤 돌아갈 화면. 우리 사이트 안의 경로만 받는다 (//다른사이트 같은 주소로 보내지 않게)
export function takeReturnPath(stateStorage: KeyValueStorage): string {
  const path = stateStorage.getItem(RETURN_KEY);
  stateStorage.removeItem(RETURN_KEY);
  const safe = path !== null && path.startsWith("/") && !path.startsWith("//") && !path.startsWith(GOOGLE_CALLBACK_PATH);
  return safe ? path : "/settings";
}

// ── 2·3단계: 돌아온 코드를 서버에 넘기기 ──

export type LoginError = ServerError | { kind: "denied" } | { kind: "bad_callback" };

const loginResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  user_id: z.int().positive(),
  nickname: z.string(),
});

export async function finishGoogleLogin(
  client: ServerClient,
  params: URLSearchParams,
  stateStorage: KeyValueStorage,
): Promise<{ ok: true; session: Session } | { ok: false; error: LoginError }> {
  const expected = stateStorage.getItem(STATE_KEY);
  stateStorage.removeItem(STATE_KEY);
  // 사용자가 구글 화면에서 취소하면 error=access_denied로 돌아온다
  if (params.get("error")) return { ok: false, error: { kind: "denied" } };
  const code = params.get("code");
  if (!code || !expected || params.get("state") !== expected) return { ok: false, error: { kind: "bad_callback" } };

  const result = await serverRequest(client, `${API_PREFIX}/auth/oauth/google`, {
    method: "POST",
    body: { code },
    schema: loginResponseSchema,
  });
  if (!result.ok) return result;
  const { access_token, refresh_token, user_id, nickname } = result.value;
  return { ok: true, session: { userId: user_id, nickname, accessToken: access_token, refreshToken: refresh_token } };
}

// ── 토큰 다시 받기와 로그아웃 ──

const reissueSchema = z.object({ access_token: z.string().min(1), refresh_token: z.string().min(1) });

// 출입증(access token)은 30분이면 끝난다. 7일짜리 refresh token으로 새 출입증을 받는다
export async function reissueSession(client: ServerClient, session: Session): Promise<ServerResult<Session>> {
  const result = await serverRequest(client, `${API_PREFIX}/auth/reissue`, {
    method: "POST",
    body: { refresh_token: session.refreshToken },
    schema: reissueSchema,
  });
  if (!result.ok) return result;
  return { ok: true, value: { ...session, accessToken: result.value.access_token, refreshToken: result.value.refresh_token } };
}

// 서버에 저장된 refresh token을 지운다. 출입증이 끝났으면 한 번 새로 받아서 다시 한다.
// 실패해도 이 기기의 로그인 정보는 부르는 쪽에서 지운다
export async function logoutOnServer(client: ServerClient, session: Session): Promise<ServerResult<undefined>> {
  const logout = (accessToken: string) =>
    serverRequest({ ...client, accessToken }, `${API_PREFIX}/auth/logout`, { method: "POST" });
  const first = await logout(session.accessToken);
  if (first.ok || !(first.error.kind === "http" && first.error.status === 401)) return first;
  const renewed = await reissueSession(client, session);
  if (!renewed.ok) return renewed;
  return logout(renewed.value.accessToken);
}

export function loginErrorMessage(error: LoginError, describe: (error: ServerError) => string): string {
  if (error.kind === "denied") return "구글 로그인을 취소했어요.";
  if (error.kind === "bad_callback") return "로그인 응답이 올바르지 않아요. 설정 화면에서 다시 로그인해 주세요.";
  if (error.kind === "http" && error.code === "INVALID_OAUTH_CODE") return "구글 로그인 코드가 만료됐어요. 다시 로그인해 주세요.";
  return describe(error);
}
