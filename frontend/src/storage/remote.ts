// 백엔드(FastAPI, backend/)와 주고받는 부분 (FE.md 6.4).
// 서버 주소는 환경 변수 NEXT_PUBLIC_API_URL로 정하고, 없으면 서버 기능을 아예 끈다. 정적 빌드에 주소가 박히므로
// NEXT_PUBLIC_ 값은 누구나 볼 수 있다. 비밀 값은 여기에 넣지 않는다.
// 커리어 API는 아직 X-User-Id 머리글로 사용자를 정한다 (FE.md E22). 구글로 로그인했으면 그 계정 번호를, 아니면
// 개발용 NEXT_PUBLIC_DEV_USER_ID를 보낸다. 로그인 토큰도 Authorization 머리글로 함께 보내 둔다.
// 서버 응답도 바깥에서 온 데이터라서, Zod 스키마를 통과한 것만 쓴다.

import { z } from "zod";
import { parseSave, type SaveFile } from "./saveFile";

export const API_PREFIX = "/api/v1";
const TIMEOUT_MS = 8000;

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export type ServerClient = {
  baseUrl: string;
  // X-User-Id로 보낼 사용자 번호. 로그인 전에는 개발용 번호, 없으면 null
  userId: number | null;
  // 로그인 토큰 (Authorization: Bearer)
  accessToken: string | null;
  fetch: Fetcher;
};

export type ServerError =
  // 서버에 닿지 못했다. 서버가 꺼져 있거나 주소가 틀렸거나, 브라우저가 CORS로 막았다
  | { kind: "offline" }
  | { kind: "timeout" }
  // 서버가 오류로 답했다. code는 서버의 오류 코드 (예: CAREER_NOT_FOUND)
  | { kind: "http"; status: number; code: string; message: string }
  // 답은 왔는데 형식이 예상과 다르다
  | { kind: "invalid" }
  // 서버 계정에 다른 커리어가 이미 있다. 계정당 커리어는 하나라 덮어쓰지 않는다 (FE.md 5.3, 💬G2)
  | { kind: "other_career"; careerId: number };

export type ServerResult<T> = { ok: true; value: T } | { ok: false; error: ServerError };

type Env = { url?: string; devUserId?: string };

// 환경 변수에서 서버 연결 정보를 만든다. 주소가 없으면 null (서버 기능 끔).
// Next.js는 process.env.NEXT_PUBLIC_... 를 글자 그대로 쓴 곳만 빌드할 때 값으로 바꿔 주므로 기본값에 그대로 적는다.
export function serverClient(
  env: Env = { url: process.env.NEXT_PUBLIC_API_URL, devUserId: process.env.NEXT_PUBLIC_DEV_USER_ID },
  fetcher: Fetcher = (input, init) => globalThis.fetch(input, init),
): ServerClient | null {
  const baseUrl = env.url?.trim().replace(/\/+$/, "");
  if (!baseUrl) return null;
  const id = Number(env.devUserId);
  return { baseUrl, userId: Number.isInteger(id) && id > 0 ? id : null, accessToken: null, fetch: fetcher };
}

// 로그인한 계정으로 보내는 클라이언트
export function asUser(client: ServerClient, user: { userId: number; accessToken: string }): ServerClient {
  return { ...client, userId: user.userId, accessToken: user.accessToken };
}

// 서버 오류 응답: 팀원 코드의 AppException은 {success, error: {code, message}}, FastAPI 기본 오류는 {detail}
const appErrorBody = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const fastApiErrorBody = z.object({ detail: z.unknown() });

async function errorFrom(response: Response): Promise<ServerError> {
  const body: unknown = await response.json().catch(() => null);
  const app = appErrorBody.safeParse(body);
  if (app.success) return { kind: "http", status: response.status, ...app.data.error };
  const fastApi = fastApiErrorBody.safeParse(body);
  const detail = fastApi.success && typeof fastApi.data.detail === "string" ? fastApi.data.detail : "";
  // 422는 요청 형식 검사(Pydantic)에서 떨어진 것
  const code = response.status === 422 ? "VALIDATION_ERROR" : `HTTP_${response.status}`;
  return { kind: "http", status: response.status, code, message: detail };
}

type RequestOptions<T> = {
  method?: "GET" | "POST" | "PUT";
  body?: unknown;
  // 없으면 응답 본문을 읽지 않는다 (204 No Content)
  schema?: z.ZodType<T>;
};

export async function serverRequest<T = undefined>(
  client: ServerClient,
  path: string,
  options: RequestOptions<T> = {},
): Promise<ServerResult<T>> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (client.userId !== null) headers["X-User-Id"] = String(client.userId);
  if (client.accessToken !== null) headers.Authorization = `Bearer ${client.accessToken}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await client.fetch(`${client.baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
  } catch {
    return { ok: false, error: controller.signal.aborted ? { kind: "timeout" } : { kind: "offline" } };
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) return { ok: false, error: await errorFrom(response) };
  if (!options.schema) return { ok: true, value: undefined as T };
  const parsed = options.schema.safeParse(await response.json().catch(() => null));
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: { kind: "invalid" } };
}

// ── 서버가 돌려주는 형식 (backend/app/schemas) ──

const healthSchema = z.object({ status: z.literal("ok") });

const careerSchema = z.object({
  id: z.int(),
  name: z.string(),
  status: z.string(),
  seed: z.string(),
});
export type ServerCareer = z.infer<typeof careerSchema>;

// ── 서버로 보내는 형식 ──

// POST /careers. 칸 이름은 ERD careers와 같다. 투수 포지션은 SP·RP를 그대로 보낸다 (💬E4)
export function careerCreateBody(save: SaveFile) {
  const { player, seed, engineVersion, rulesVersion } = save.state;
  return {
    name: player.name,
    position: player.position,
    role: player.playerType,
    archetype: player.archetype,
    bats: player.bats,
    throws: player.throws,
    potential: player.potential,
    seed,
    engine_version: engineVersion,
    rules_version: rulesVersion,
  };
}

// PUT /careers/me/save. 선택 기록은 actions 칸에 따로 있으니 snapshot에는 나머지만 넣는다.
// 받을 때는 saveFromServer로 다시 합친다
export function saveUploadBody(save: SaveFile) {
  const { saveVersion, actions, ...snapshot } = save;
  return { save_version: saveVersion, actions, snapshot };
}

// saveUploadBody의 반대. 결과는 parseSave로 형식 검사를 거친 뒤에 쓴다
export function saveFromServer(body: ReturnType<typeof saveUploadBody>): unknown {
  return { ...body.snapshot, saveVersion: body.save_version, actions: body.actions };
}

// ── 엔드포인트 ──

export function checkServer(client: ServerClient): Promise<ServerResult<unknown>> {
  return serverRequest(client, "/health", { schema: healthSchema });
}

function myCareer(client: ServerClient) {
  return serverRequest(client, `${API_PREFIX}/careers/me`, { schema: careerSchema });
}

function myRetiredCareers(client: ServerClient) {
  return serverRequest(client, `${API_PREFIX}/careers/me/retired`, { schema: z.array(careerSchema) });
}

export type PushResult = {
  careerId: number;
  // 이번에 서버 커리어를 새로 만들었는지
  created: boolean;
  // 은퇴한 커리어라 은퇴 처리까지 했거나, 이미 서버에 은퇴 기록이 있었는지
  retired: boolean;
};

// 실패했을 때 uploaded는 세이브까지는 서버에 들어갔는지. 은퇴 처리에서만 실패하면 true다
export type PushOutcome = { ok: true; value: PushResult } | { ok: false; error: ServerError; uploaded: boolean };

const fail = (error: ServerError, uploaded = false): PushOutcome => ({ ok: false, error, uploaded });

const notFound = (error: ServerError) => error.kind === "http" && error.status === 404;

// 지금 커리어를 서버에 올린다. 서버에 같은 커리어(같은 시드)가 있으면 세이브만 덮어쓰고, 없으면 새로 만든다.
// 은퇴한 커리어는 세이브를 올린 뒤 은퇴 처리까지 한다. 서버는 진행 중인 커리어에만 세이브를 받기 때문이다.
// 은퇴 처리에서 실패해도 다시 누르면 같은 커리어로 찾아서 세이브를 덮어쓰고 은퇴 처리를 다시 한다
export async function pushCareer(client: ServerClient, save: SaveFile): Promise<PushOutcome> {
  const { seed, careerStatus, retireReason } = save.state;

  const current = await myCareer(client);
  if (current.ok && current.value.seed !== seed) {
    return fail({ kind: "other_career", careerId: current.value.id });
  }
  if (!current.ok && !notFound(current.error)) return fail(current.error);

  let careerId: number;
  let created = false;
  if (current.ok) {
    careerId = current.value.id;
  } else {
    if (careerStatus === "retired") {
      const retired = await myRetiredCareers(client);
      if (!retired.ok) return fail(retired.error);
      const same = retired.value.find((career) => career.seed === seed);
      if (same) return { ok: true, value: { careerId: same.id, created: false, retired: true } };
    }
    const made = await serverRequest(client, `${API_PREFIX}/careers`, { method: "POST", body: careerCreateBody(save), schema: careerSchema });
    if (!made.ok) return fail(made.error);
    careerId = made.value.id;
    created = true;
  }

  const uploaded = await serverRequest(client, `${API_PREFIX}/careers/me/save`, { method: "PUT", body: saveUploadBody(save) });
  if (!uploaded.ok) return fail(uploaded.error);

  if (careerStatus === "retired") {
    const done = await serverRequest(client, `${API_PREFIX}/careers/me/retirement`, {
      method: "POST",
      body: { retire_reason: retireReason ?? "voluntary" },
      schema: careerSchema,
    });
    if (!done.ok) return fail(done.error, true);
  }
  return { ok: true, value: { careerId, created, retired: careerStatus === "retired" } };
}

// ── 은퇴 선수 (내 구단) ──

// 은퇴 목록은 커리어 기본 칸만 준다. 내 구단은 타자·투수와 포지션까지 쓴다
const retiredCareerSchema = careerSchema.extend({ role: z.string(), position: z.string() });
export type ServerRetiredCareer = z.infer<typeof retiredCareerSchema>;

export function retiredCareers(client: ServerClient): Promise<ServerResult<ServerRetiredCareer[]>> {
  return serverRequest(client, `${API_PREFIX}/careers/me/retired`, { schema: z.array(retiredCareerSchema) });
}

// PUT /careers/me/save로 올린 것과 같은 모양 (saveUploadBody)
const saveBodySchema = z.object({ save_version: z.int(), actions: z.array(z.unknown()), snapshot: z.record(z.string(), z.unknown()) });

// 은퇴한 커리어 하나의 세이브. 팀원에게 요청한 엔드포인트다 (FE.md 💬E28). 서버에 아직 없으면 404로 실패한다.
// 받은 세이브도 parseSave로 형식 검사를 거친 것만 쓴다
export async function retiredCareerSave(client: ServerClient, careerId: number): Promise<ServerResult<SaveFile>> {
  const body = await serverRequest(client, `${API_PREFIX}/careers/me/retired/${careerId}/save`, { schema: saveBodySchema });
  if (!body.ok) return body;
  const parsed = parseSave(JSON.stringify(saveFromServer(body.value as ReturnType<typeof saveUploadBody>)));
  return parsed.ok ? { ok: true, value: parsed.save } : { ok: false, error: { kind: "invalid" } };
}

// ── 전체 랭킹 ──

// GET /rankings?category=…: 서버가 모든 계정의 은퇴 커리어로 30분마다 만드는 순위. 팀원에게 요청한 엔드포인트다 (FE.md 💬E30).
// 서버에 아직 없으면 404로 실패하고, 화면은 "준비 중"으로 보여 준다. 로그인하지 않아도 볼 수 있다
const rankingRowSchema = z.object({
  rank: z.int().positive(),
  career_id: z.int(),
  player_name: z.string(),
  // 계정 닉네임. 공개하지 않기로 하면 null
  nickname: z.string().nullable(),
  role: z.string(),
  position: z.string(),
  // 은퇴할 때 뛰던 구단 코드
  last_team_code: z.string().nullable(),
  value: z.number(),
});
const rankingBoardSchema = z.object({
  category: z.string(),
  // 순위를 만든 시각 (ISO 8601)
  updated_at: z.string(),
  entries: z.array(rankingRowSchema),
});
export type ServerRankingBoard = z.infer<typeof rankingBoardSchema>;

export function rankingBoard(client: ServerClient, category: string, limit = 50): Promise<ServerResult<ServerRankingBoard>> {
  const query = new URLSearchParams({ category, limit: String(limit) });
  return serverRequest(client, `${API_PREFIX}/rankings?${query}`, { schema: rankingBoardSchema });
}

// 올리기 결과를 화면 문구로
export function describePush(outcome: PushOutcome): { ok: boolean; text: string } {
  if (!outcome.ok) {
    const message = serverErrorMessage(outcome.error);
    return { ok: false, text: outcome.uploaded ? `커리어와 세이브는 서버에 올렸는데, 은퇴 처리에서 막혔어요. ${message}` : message };
  }
  const { careerId, created, retired } = outcome.value;
  const what = created ? `서버에 ${careerId}번 커리어를 새로 만들고 세이브를 올렸어요.` : `서버 ${careerId}번 커리어에 세이브를 올렸어요.`;
  return { ok: true, text: retired ? `${what} 은퇴 기록도 서버에 남아 있어요.` : what };
}

// 화면에 보여 줄 문구
export function serverErrorMessage(error: ServerError): string {
  switch (error.kind) {
    case "offline":
      // 서버 안에서 처리하지 못한 오류(500)도 CORS 머리글 없이 돌아와서 브라우저에는 연결 실패로 보인다
      return "서버에 연결하지 못했어요. 백엔드 서버가 꺼져 있거나, 서버 안에서 처리하지 못한 오류가 났을 수 있어요. 백엔드 터미널을 확인해 주세요.";
    case "timeout":
      return "서버가 너무 오래 답하지 않아요. 잠시 뒤에 다시 해 주세요.";
    case "invalid":
      return "서버 응답 형식이 예상과 달라요. 프론트와 백엔드 버전이 맞는지 확인해 주세요.";
    case "other_career":
      return `서버 계정에 다른 커리어(${error.careerId}번)가 이미 있어요. 계정당 커리어는 하나라서 덮어쓰지 않았어요.`;
    case "http":
      if (error.status === 401) return "로그인이 필요해요.";
      if (error.status === 422) return "서버가 보낸 값의 형식을 받아들이지 않았어요.";
      if (error.status >= 500) return `서버에서 오류가 났어요 (${error.status}). 백엔드 터미널의 에러를 확인해 주세요.`;
      return `서버가 요청을 거절했어요 (${error.status} ${error.code}).${error.message ? ` ${error.message}` : ""}`;
  }
}
