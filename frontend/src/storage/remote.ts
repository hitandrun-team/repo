// 백엔드(FastAPI, backend/)와 주고받는 부분 (FE.md 6.4).
// 서버 주소는 환경 변수 NEXT_PUBLIC_API_URL로 정하고, 없으면 서버 기능을 아예 끈다. 정적 빌드에 주소가 박히므로
// NEXT_PUBLIC_ 값은 누구나 볼 수 있다. 비밀 값은 여기에 넣지 않는다.
// 인증은 Authorization: Bearer 토큰만 사용한다. 서버 응답도 바깥에서 온 데이터라서, Zod 스키마를 통과한 것만 쓴다.

import { z } from "zod";
import { SPLITS } from "@/engine/model/values";
import type { PitchingLine, SeasonRecord } from "@/engine/model/types";
import { reissueSession, type Session } from "./auth";
import { parseSave, type SaveFile } from "./saveFile";
import { parseMyTeam } from "./myTeam";
import type { MyTeam } from "@/lib/myTeam";

export const API_PREFIX = "/api/v1";
const TIMEOUT_MS = 8000;
// 무료 서버(Render)는 15분 쉬면 잠들고, 깨어나는 데 1분 가까이 걸린다. 로그인 관련 요청만 그만큼 기다린다
export const WAKE_TIMEOUT_MS = 60_000;

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export type ServerClient = {
  baseUrl: string;
  // 로그인 토큰 (Authorization: Bearer)
  accessToken: string | null;
  fetch: Fetcher;
  // 401 시 새 access token을 받아 오는 콜백. 없으면 재시도하지 않는다
  refresh?: () => Promise<string | null>;
};

export type ServerError =
  // 서버에 닿지 못했다. 서버가 꺼져 있거나 주소가 틀렸거나, 브라우저가 CORS로 막았다
  | { kind: "offline" }
  | { kind: "timeout" }
  // 서버가 오류로 답했다. code는 서버의 오류 코드 (예: CAREER_NOT_FOUND)
  | { kind: "http"; status: number; code: string; message: string }
  // 답은 왔는데 형식이 예상과 다르다
  | { kind: "invalid" }
  // 세이브는 받았는데 이 버전의 게임이 읽지 못한다 (마이그레이션/스키마 실패). message는 parseSave가 준 사람이 읽을 이유
  | { kind: "unreadable"; message: string }
  // 서버 계정에 다른 커리어가 이미 있다. 계정당 커리어는 하나라 덮어쓰지 않는다 (FE.md 5.3, 💬G2)
  | { kind: "other_career"; careerId: number };

export type ServerResult<T> = { ok: true; value: T } | { ok: false; error: ServerError };

// 잠든 서버를 미리 깨운다. 답은 쓰지 않고 실패해도 무시한다 (로그인 요청이 길게 기다리므로 깨우기만 하면 된다)
export function wakeServer(client: ServerClient): void {
  void client.fetch(`${client.baseUrl}/health`).catch(() => {});
}

// 환경 변수에서 서버 연결 정보를 만든다. 주소가 없으면 null (서버 기능 끔).
// Next.js는 process.env.NEXT_PUBLIC_... 를 글자 그대로 쓴 곳만 빌드할 때 값으로 바꿔 주므로 기본값에 그대로 적는다.
export function serverClient(
  env: { url?: string } = { url: process.env.NEXT_PUBLIC_API_URL },
  fetcher: Fetcher = (input, init) => globalThis.fetch(input, init),
): ServerClient | null {
  const baseUrl = env.url?.trim().replace(/\/+$/, "");
  if (!baseUrl) return null;
  return { baseUrl, accessToken: null, fetch: fetcher };
}

// 로그인한 계정으로 보내는 클라이언트 (갱신 없음)
export function asUser(client: ServerClient, user: { userId: number; accessToken: string }): ServerClient {
  return { ...client, accessToken: user.accessToken };
}

// 로그인한 계정으로 보내되, 401 시 refresh token으로 자동 갱신한다.
// refreshableClient를 mutable 변수로 선언해서 갱신 후 accessToken을 직접 업데이트한다.
// _pushCareer처럼 serverRequest를 여러 번 호출하는 함수에서 첫 번째 갱신 이후의 요청도
// 새 토큰으로 보낼 수 있도록 하기 위함이다. currentSession도 갱신해 refresh token rotate에 대응한다.
// pendingRefresh: 동시에 여러 요청이 401을 받으면 갱신을 한 번만 실행하고 나머지는 같은 Promise를 기다린다.
// (Strict Mode 이중 effect, pushCareer 내 병렬 요청 등에서 rotating token 경쟁 조건 방지)
//
// onExpired: 재발급 API 자체가 401을 반환하면(INVALID_REFRESH_TOKEN 등) 세션이 영구 무효화된 것이다.
// 호출 측에서 staleRefreshToken을 받아 현재 localStorage의 토큰과 비교한 뒤 forgetSession을 결정한다.
// 네트워크 오류·timeout·5xx는 일시적 장애라서 onExpired를 부르지 않는다.
// 경쟁 조건: 두 컴포넌트가 같은 세션으로 갱신을 시도할 때 한 쪽이 먼저 성공해 토큰을 교체하면,
// 뒤늦게 실패한 쪽의 staleRefreshToken은 localStorage의 현재 토큰과 달라 세션을 지우지 않는다.
export function withSession(
  client: ServerClient,
  session: Session,
  onRefresh: (session: Session) => void,
  onExpired?: (staleRefreshToken: string) => void,
): ServerClient {
  let currentSession = session;
  let pendingRefresh: Promise<string | null> | null = null;
  const refreshableClient: ServerClient = {
    ...asUser(client, session),
    refresh: async () => {
      if (pendingRefresh !== null) return pendingRefresh;
      pendingRefresh = (async () => {
        try {
          const renewed = await reissueSession(client, currentSession);
          if (!renewed.ok) {
            // 401만 세션 영구 무효화로 간주한다. offline·timeout·5xx는 일시적 장애이므로 세션을 보존한다.
            if (renewed.error.kind === "http" && renewed.error.status === 401 && onExpired) {
              onExpired(currentSession.refreshToken);
            }
            return null;
          }
          currentSession = renewed.value;
          refreshableClient.accessToken = renewed.value.accessToken;
          onRefresh(renewed.value);
          return renewed.value.accessToken;
        } finally {
          pendingRefresh = null;
        }
      })();
      return pendingRefresh;
    },
  };
  return refreshableClient;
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
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  // 없으면 응답 본문을 읽지 않는다 (204 No Content)
  schema?: z.ZodType<T>;
  // 기본 8초. 서버가 잠들어 있을 수 있는 요청은 더 길게
  timeoutMs?: number;
};

async function _request<T = undefined>(
  client: ServerClient,
  path: string,
  options: RequestOptions<T> = {},
): Promise<ServerResult<T>> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (client.accessToken !== null) headers.Authorization = `Bearer ${client.accessToken}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? TIMEOUT_MS);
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

// 401이 나고 client.refresh가 있으면 토큰을 갱신한 뒤 한 번 재시도한다
export async function serverRequest<T = undefined>(
  client: ServerClient,
  path: string,
  options: RequestOptions<T> = {},
): Promise<ServerResult<T>> {
  const result = await _request(client, path, options);
  if (result.ok || result.error.kind !== "http" || result.error.status !== 401 || !client.refresh) {
    return result;
  }
  const newToken = await client.refresh();
  if (!newToken) return result;
  return _request({ ...client, accessToken: newToken, refresh: undefined }, path, options);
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

export function getMyCareer(client: ServerClient) {
  return serverRequest(client, `${API_PREFIX}/careers/me`, { schema: careerSchema });
}

export function retireActiveCareer(client: ServerClient, retireReason?: string): Promise<ServerResult<ServerCareer>> {
  return serverRequest(client, `${API_PREFIX}/careers/me/retirement`, {
    method: "POST",
    body: { retire_reason: retireReason ?? "voluntary" },
    schema: careerSchema,
  });
}

export function getRetiredCareers(client: ServerClient) {
  return serverRequest(client, `${API_PREFIX}/careers/me/retired`, { schema: z.array(careerSchema) });
}

// 로컬에서 커리어를 지울 때 서버의 활성 커리어도 함께 삭제한다. 없어도 에러가 아니다.
// seed를 전달하면 서버 커리어와 seed가 일치할 때만 삭제한다 (다른 기기의 커리어 보호).
export async function deleteCareerOnServer(
  client: ServerClient,
  session?: Session,
  onRefresh?: (session: Session) => void,
  seed?: string,
): Promise<ServerResult<void>> {
  const authedClient = session ? withSession(client, session, onRefresh ?? (() => {})) : client;
  if (seed !== undefined) {
    const current = await getMyCareer(authedClient);
    if (current.ok && current.value.seed !== seed) {
      return { ok: true, value: undefined };
    }
  }
  return serverRequest(authedClient, `${API_PREFIX}/careers/me`, { method: "DELETE" });
}

export type PushResult = {
  careerId: number;
  // 이번에 서버 커리어를 새로 만들었는지
  created: boolean;
  // 은퇴한 커리어라 은퇴 처리까지 했거나, 이미 서버에 은퇴 기록이 있었는지
  retired: boolean;
};

export type PushOutcome = { ok: true; value: PushResult } | { ok: false; error: ServerError; failedAt: "save" | "seasons" | "retirement" };

const fail = (error: ServerError, failedAt: "save" | "seasons" | "retirement" = "save"): PushOutcome => ({ ok: false, error, failedAt });

const notFound = (error: ServerError) => error.kind === "http" && error.status === 404;

function pitchingBody(p: PitchingLine) {
  return {
    games: p.games, gs: p.gs, wins: p.wins, losses: p.losses,
    saves: p.saves, holds: p.holds, outs: p.outs,
    hits_allowed: p.hitsAllowed, hr_allowed: p.hrAllowed, bb_allowed: p.bbAllowed,
    so: p.so, runs_allowed: p.runsAllowed, er: p.er,
  };
}

function seasonRecordBody(record: SeasonRecord) {
  const splits = SPLITS.flatMap((split) => {
    const batting = record.batting?.[split];
    const pitching = record.pitching?.[split];
    if (!batting && !pitching) return [];
    return [{ split, batting: batting ?? null, pitching: pitching ? pitchingBody(pitching) : null }];
  });
  return {
    season_no: record.seasonNo,
    year: record.year,
    age: record.age,
    team_code: record.teamCode,
    level: record.level,
    ovr_end: record.ovrEnd,
    is_champion: record.champion,
    postseason: record.postseason,
    salary: record.salary,
    rank: record.rank,
    injury_count: record.injuries.length,
    games_missed: record.gamesMissed,
    splits,
    awards: record.awards.map((code) => ({ award_code: code, detail: null })),
    ...(record.goal
      ? { goal: { code: record.goal, bonus: record.goalBonus ?? 0, achieved: record.goalPaid != null } }
      : {}),
  };
}

async function pushSeasonRecords(client: ServerClient, history: SeasonRecord[]): Promise<ServerError | null> {
  for (const record of history) {
    // 서버 시즌 API에는 군 복무 구분이 아직 없다. 복무 기록은 전체 세이브에만 보존한다.
    if (record.service) continue;
    const result = await serverRequest(client, `${API_PREFIX}/seasons/records`, {
      method: "POST",
      body: seasonRecordBody(record),
    });
    if (!result.ok && !(result.error.kind === "http" && result.error.status === 409)) {
      return result.error;
    }
  }
  return null;
}

async function _pushCareer(client: ServerClient, save: SaveFile): Promise<PushOutcome> {
  const { seed, careerStatus, retireReason } = save.state;

  const current = await getMyCareer(client);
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
      const retired = await getRetiredCareers(client);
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

  if (save.state.history.length > 0) {
    const seasonError = await pushSeasonRecords(client, save.state.history);
    if (seasonError) return fail(seasonError, "seasons");
  }

  if (careerStatus === "retired") {
    const done = await serverRequest(client, `${API_PREFIX}/careers/me/retirement`, {
      method: "POST",
      body: { retire_reason: retireReason ?? "voluntary" },
      schema: careerSchema,
    });
    if (!done.ok) return fail(done.error, "retirement");

    if (save.state.postCareer) {
      await serverRequest(client, `${API_PREFIX}/careers/${careerId}/post-career`, {
        method: "PUT",
        body: { post_career: save.state.postCareer },
      });
    }
  }
  return { ok: true, value: { careerId, created, retired: careerStatus === "retired" } };
}

export const pushCareer = _pushCareer;

// ── 은퇴 선수 (내 구단) ──

// 은퇴 목록은 커리어 기본 칸만 준다. 내 구단은 타자·투수와 포지션까지 쓴다
const retiredCareerSchema = careerSchema.extend({ role: z.string(), position: z.string() });
export type ServerRetiredCareer = z.infer<typeof retiredCareerSchema>;

export function retiredCareers(client: ServerClient): Promise<ServerResult<ServerRetiredCareer[]>> {
  return serverRequest(client, `${API_PREFIX}/careers/me/retired`, { schema: z.array(retiredCareerSchema) });
}

// PUT /careers/me/save로 올린 것과 같은 모양 (saveUploadBody)
const saveBodySchema = z.object({ save_version: z.int(), actions: z.array(z.unknown()), snapshot: z.record(z.string(), z.unknown()) });

// 활성 커리어 세이브. 서버에 없으면 404로 실패한다
export async function activeCareerSave(client: ServerClient): Promise<ServerResult<SaveFile>> {
  const body = await serverRequest(client, `${API_PREFIX}/careers/me/save`, { schema: saveBodySchema });
  if (!body.ok) return body;
  const parsed = parseSave(JSON.stringify(saveFromServer(body.value as ReturnType<typeof saveUploadBody>)));
  return parsed.ok ? { ok: true, value: parsed.save } : { ok: false, error: { kind: "unreadable", message: parsed.message } };
}

// 은퇴한 커리어 하나의 세이브. 팀원에게 요청한 엔드포인트다 (FE.md 💬E28). 서버에 아직 없으면 404로 실패한다.
// 받은 세이브도 parseSave로 형식 검사를 거친 것만 쓴다
export async function retiredCareerSave(client: ServerClient, careerId: number): Promise<ServerResult<SaveFile>> {
  const body = await serverRequest(client, `${API_PREFIX}/careers/me/retired/${careerId}/save`, { schema: saveBodySchema });
  if (!body.ok) return body;
  const parsed = parseSave(JSON.stringify(saveFromServer(body.value as ReturnType<typeof saveUploadBody>)));
  return parsed.ok ? { ok: true, value: parsed.save } : { ok: false, error: { kind: "unreadable", message: parsed.message } };
}

// 누구나 볼 수 있는 공개 커리어 세이브. 은퇴한 커리어라면 소유자 인증 없이 가져올 수 있다
export async function publicCareerSave(client: ServerClient, careerId: number): Promise<ServerResult<SaveFile>> {
  const body = await serverRequest(client, `${API_PREFIX}/careers/${careerId}/save`, { schema: saveBodySchema });
  if (!body.ok) return body;
  const parsed = parseSave(JSON.stringify(saveFromServer(body.value as ReturnType<typeof saveUploadBody>)));
  return parsed.ok ? { ok: true, value: parsed.save } : { ok: false, error: { kind: "unreadable", message: parsed.message } };
}

// ── 전체 랭킹 ──

// GET /rankings?category=…: 서버가 모든 계정의 은퇴 커리어로 30분마다 만드는 순위. 팀원에게 요청한 엔드포인트다 (FE.md 💬E30).
// 서버에 아직 없으면 404로 실패하고, 화면은 "준비 중"으로 보여 준다. 로그인하지 않아도 볼 수 있다
const rankingAvatarSpecSchema = z.object({
  playerType: z.enum(["batter", "pitcher"]),
  look: z.object({
    skin: z.number().int(),
    hair: z.number().int(),
    hairColor: z.number().int(),
    face: z.number().int(),
    body: z.number().int(),
    uniform: z.number().int(),
    number: z.number().int(),
  }),
  gear: z.unknown(),
  left: z.boolean(),
});
export type ServerAvatarSpec = z.infer<typeof rankingAvatarSpecSchema>;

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
  // 선수 아바타 렌더링에 필요한 외형 정보. 오래된 스냅샷에는 없을 수 있다
  avatar_spec: rankingAvatarSpecSchema.nullish(),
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
    if (outcome.failedAt === "seasons") return { ok: false, text: `커리어와 세이브는 올렸는데, 시즌 기록 저장에서 막혔어요. ${message}` };
    if (outcome.failedAt === "retirement") return { ok: false, text: `커리어와 세이브는 올렸는데, 은퇴 처리에서 막혔어요. ${message}` };
    return { ok: false, text: message };
  }
  const { careerId, created, retired } = outcome.value;
  const what = created ? `서버에 ${careerId}번 커리어를 새로 만들고 세이브를 올렸어요.` : `서버 ${careerId}번 커리어에 세이브를 올렸어요.`;
  return { ok: true, text: retired ? `${what} 은퇴 기록도 서버에 남아 있어요.` : what };
}

// ── 내 구단 ──

const serverMyTeamSchema = z.object({
  name: z.string(),
  color: z.string(),
  slots: z.record(z.string(), z.number().int().positive()),
});
export type ServerMyTeam = z.infer<typeof serverMyTeamSchema>;

export function fetchMyTeam(client: ServerClient): Promise<ServerResult<ServerMyTeam>> {
  return serverRequest(client, `${API_PREFIX}/users/me/team`, { schema: serverMyTeamSchema });
}

export function saveMyTeam(client: ServerClient, team: MyTeam): Promise<ServerResult<ServerMyTeam>> {
  return serverRequest(client, `${API_PREFIX}/users/me/team`, {
    method: "PUT",
    body: { name: team.name, color: team.color, slots: team.slots },
    schema: serverMyTeamSchema,
  });
}

export function myTeamFromServer(raw: ServerMyTeam): MyTeam {
  return parseMyTeam(JSON.stringify(raw));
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
    case "unreadable":
      return error.message;
    case "other_career":
      return `서버의 이전 커리어(${error.careerId}번)를 은퇴 처리하지 못했어요. 잠시 뒤에 다시 올려 주세요.`;
    case "http":
      if (error.status === 401) return "로그인이 필요해요.";
      if (error.status === 422) return "서버가 보낸 값의 형식을 받아들이지 않았어요.";
      if (error.status >= 500) return `서버에서 오류가 났어요 (${error.status}). 백엔드 터미널의 에러를 확인해 주세요.`;
      return `서버가 요청을 거절했어요 (${error.status} ${error.code}).${error.message ? ` ${error.message}` : ""}`;
  }
}
