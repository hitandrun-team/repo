import { schoolCountry } from "@/content/teams";
// 옛 세이브를 지금 형식으로 바꾼다. 형식이 바뀌면 SAVE_VERSION을 올리고 여기에 "v1 → v2" 변환을 추가한다.

import { DEFAULT_BATTER_GEAR, DEFAULT_GEAR, DEFAULT_LOOK, DEFAULT_PITCHER_GEAR } from "@/content/appearance";
import { PRO_TEAMS } from "@/content/teams";
import { POTENTIAL_SHOP } from "@/content/tuning";
import type { Standing, TeamRecord } from "@/engine";

export const SAVE_VERSION = 21;

type MigrateResult = { ok: true; value: unknown } | { ok: false; message: string };

type SaveV1 = {
  state?: {
    teamCode?: string;
    season?: { team?: TeamRecord };
    history?: object[];
  };
};

// v1에는 순위표가 없었다. 내 구단 성적만 살리고 나머지는 5할로 채운다
function standingsFromV1(team: TeamRecord, teamCode: string): Standing[] {
  const games = team.wins + team.losses;
  return PRO_TEAMS.map(({ code }) =>
    code === teamCode
      ? { teamCode: code, ...team, strength: 0 }
      : { teamCode: code, wins: Math.floor(games / 2), losses: Math.ceil(games / 2), strength: 0 },
  );
}

// v2에서 순위표, 이벤트, 아이템, 수상이 생겼다. 모양이 다른 세이브는 그대로 두고 형식 검사에 맡긴다
function migrateV1(raw: SaveV1): unknown {
  const { state } = raw;
  if (!state?.season?.team || !state.teamCode || !Array.isArray(state.history)) return raw;
  return {
    ...raw,
    saveVersion: 2,
    state: {
      ...state,
      pendingEvent: null,
      season: {
        ...state.season,
        standings: standingsFromV1(state.season.team, state.teamCode),
        events: [],
        items: [],
      },
      history: state.history.map((season) => ({ ...season, rank: null, awards: [], items: [] })),
    },
  };
}

type SaveV2 = {
  createdWith?: object;
  state?: { player?: { playerType?: string } };
};

// v3에서 선수 외형이 생겼다. 이전 선수는 기본 외형으로 시작한다
function migrateV2(raw: SaveV2): unknown {
  const { state, createdWith } = raw;
  if (!state?.player || !createdWith) return raw;
  const gear = state.player.playerType === "batter" ? DEFAULT_BATTER_GEAR : DEFAULT_PITCHER_GEAR;
  return {
    ...raw,
    saveVersion: 3,
    createdWith: { ...createdWith, look: DEFAULT_LOOK, gear: DEFAULT_GEAR },
    state: { ...state, player: { ...state.player, look: DEFAULT_LOOK, gear } },
  };
}

type SaveV3 = {
  createdWith?: { look?: { face?: number } };
  state?: { player?: { look?: { face?: number } } };
};

// v4에서 웃는 눈(2번)이 없어졌다. 고른 선수는 차분한 눈으로 바꾼다
function migrateV3(raw: SaveV3): unknown {
  const { state, createdWith } = raw;
  if (!state?.player?.look || !createdWith?.look) return raw;
  const calm = <T extends { face?: number }>(look: T): T => (look.face === 2 ? { ...look, face: 0 } : look);
  return {
    ...raw,
    saveVersion: 4,
    createdWith: { ...createdWith, look: calm(createdWith.look) },
    state: { ...state, player: { ...state.player, look: calm(state.player.look) } },
  };
}

type SaveV4 = { state?: object };

// v5에서 이적 제안이 생겼다. 진행 중인 커리어는 받은 제안 없이 이어 간다
function migrateV4(raw: SaveV4): unknown {
  if (!raw.state) return raw;
  return { ...raw, saveVersion: 5, state: { ...raw.state, transferOffers: [] } };
}

type SaveV5 = { state?: { season?: object; history?: object[] } };

// v6에서 우승 기록이 생겼다. 지난 시즌의 우승 여부는 알 수 없어서 없는 것으로 둔다
function migrateV5(raw: SaveV5): unknown {
  const { state } = raw;
  if (!state?.season || !Array.isArray(state.history)) return raw;
  return {
    ...raw,
    saveVersion: 6,
    state: {
      ...state,
      season: { ...state.season, champion: false },
      history: state.history.map((season) => ({ ...season, champion: false })),
    },
  };
}

type SaveV6 = { state?: { season?: object; history?: object[] } };

// v7에서 포스트시즌 대진표가 생겼다. 지난 시즌의 대진은 알 수 없어서 비워 둔다
function migrateV6(raw: SaveV6): unknown {
  const { state } = raw;
  if (!state?.season || !Array.isArray(state.history)) return raw;
  return {
    ...raw,
    saveVersion: 7,
    state: {
      ...state,
      season: { ...state.season, bracket: [] },
      history: state.history.map((season) => ({ ...season, bracket: [] })),
    },
  };
}

// v8에서 구단 코드가 바뀌었다
const RENAMED_TEAMS: Record<string, string> = {
  seoul_comets: "seoul_twins",
  incheon_waves: "incheon_landers",
  suwon_irons: "suwon_wiz",
  daejeon_racers: "daejeon_eagles",
  gwangju_sunrise: "gwangju_tigers",
  daegu_blaze: "daegu_lions",
  busan_oceans: "busan_giants",
  changwon_forges: "changwon_dinos",
  cheongju_pulse: "gocheok_heroes",
  jeju_tide: "jamsil_bears",
  tokyo_blooms: "tokyo_giants",
  osaka_flares: "osaka_tigers",
  nagoya_steamers: "nagoya_dragons",
  yokohama_harbors: "yokohama_baystars",
  fukuoka_gales: "fukuoka_hawks",
  sapporo_snows: "sapporo_fighters",
  sendai_maples: "sendai_eagles",
  hiroshima_cranes: "hiroshima_carp",
  kobe_anchors: "kobe_buffaloes",
  kyoto_lanterns: "jingu_swallows",
  newyork_skylines: "bronx_yankees",
  boston_freedoms: "fenway_redsox",
  chicago_gusts: "wrigley_cubs",
  losangeles_surf: "hollywood_dodgers",
  seattle_cascades: "california_padres",
  houston_orbits: "texas_astros",
  atlanta_peaches: "georgia_braves",
  denver_summits: "missouri_cardinals",
  miami_corals: "queens_mets",
  sanfrancisco_fogs: "bay_giants",
};

type BatterGearV7 = { stance?: unknown; bat?: number };
type SaveV7 = {
  createdWith?: { gear?: { batter?: BatterGearV7 } };
  state?: { player?: { playerType?: string; gear?: BatterGearV7 } };
};

// v8에서 타격폼이 없어졌고 구단 이름과 코드가 바뀌었다
function migrateV7(raw: SaveV7): unknown {
  const { state, createdWith } = raw;
  if (!state?.player || !createdWith?.gear?.batter) return raw;
  const withoutStance = (gear: BatterGearV7) => ({ bat: gear.bat });
  const isBatter = state.player.playerType === "batter" && state.player.gear;
  return {
    ...raw,
    saveVersion: 8,
    createdWith: { ...createdWith, gear: { ...createdWith.gear, batter: withoutStance(createdWith.gear.batter) } },
    state: renamed(
      { ...state, player: isBatter ? { ...state.player, gear: withoutStance(state.player.gear as BatterGearV7) } : state.player },
      RENAMED_TEAMS,
    ),
  };
}

// v9에서 고등학교를 고르게 됐고, 학교와 미국 구단 일부가 바뀌었다
const RENAMED_IN_V9: Record<string, string> = {
  georgia_braves: "ontario_bluejays",
  california_padres: "puget_mariners",
  hanbit_hs: "duksu_hs",
  cheongsol_hs: "jangchung_hs",
  saesol_hs: "yusin_hs",
  pureun_hs: "bukil_hs",
  daon_hs: "gwangju_il_hs",
  haeoreum_hs: "kyungnam_hs",
  garam_hs: "busan_hs",
  neulbom_hs: "daegu_hs",
};

function renamed(value: unknown, names: Record<string, string>): unknown {
  if (Array.isArray(value)) return value.map((item) => renamed(item, names));
  if (typeof value === "string") return names[value] ?? value;
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, renamed(item, names)]));
}

type SaveV8 = { createdWith?: object; state?: { player?: { school?: string } } };

function migrateV8(raw: SaveV8): unknown {
  const { state, createdWith } = raw;
  const school = state?.player?.school;
  if (!state || !createdWith || !school) return raw;
  return {
    ...raw,
    saveVersion: 9,
    createdWith: { ...createdWith, school: RENAMED_IN_V9[school] ?? school },
    state: renamed(state, RENAMED_IN_V9),
  };
}

type SaveV9 = { state?: object };

// v10에서 고3 시즌이 생겼다. 이미 프로에서 뛰고 있는 커리어는 고교 기록 없이 이어 간다
function migrateV9(raw: SaveV9): unknown {
  if (!raw.state) return raw;
  return { ...raw, saveVersion: 10, state: { ...raw.state, highSchool: null } };
}

// v11에서 타격 기록에 수비 칸이 생겼다. 예전 기록은 수비를 세지 않았으므로 0으로 채운다
function withDefense(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withDefense);
  if (typeof value !== "object" || value === null) return value;
  const entries = Object.entries(value).map(([key, item]) => [key, withDefense(item)]);
  const isBattingLine = "pa" in value && "doubles" in value && !("chances" in value);
  return Object.fromEntries(isBattingLine ? [...entries, ["chances", 0], ["errors", 0], ["greatPlays", 0]] : entries);
}

function migrateV10(raw: SaveV9): unknown {
  if (!raw.state) return raw;
  return { ...raw, saveVersion: 11, state: withDefense(raw.state) };
}

// v12에서 잠재력 쿠폰과 자금으로 잠재력을 올린 기록이 생겼다. 예전 커리어는 둘 다 없이 시작한다
function migrateV11(raw: SaveV9): unknown {
  if (!raw.state) return raw;
  return { ...raw, saveVersion: 12, state: { ...raw.state, coupons: 0, potentialRaises: [] } };
}

type SaveV12 = { state?: { potentialRaises?: number[] } };

// v13에서 자금 강화가 확률형 5단계가 됐다. 예전에는 도전이 곧 성공이었으므로, 올린 기록을 성공 단계로 바꾸고(5회 넘으면 5단계)
// 그 시즌들을 도전 기록으로 옮긴다. 잠재력 상한과 자금은 그대로 둔다
function migrateV12(raw: SaveV12): unknown {
  if (!raw.state) return raw;
  const { potentialRaises = [], ...state } = raw.state;
  return {
    ...raw,
    saveVersion: 13,
    state: { ...state, potentialLevel: Math.min(POTENTIAL_SHOP.successRates.length, potentialRaises.length), potentialTries: potentialRaises },
  };
}

// v14에서 자금·쿠폰 강화가 같은 단계와 실패 보정을 쓴다. 성공 단계(자금 강화 성공으로 쌓인 것)와 잠재력 상한은 그대로 두고,
// 기록이 없던 실패 횟수와 쿠폰 사용은 추정하지 않고 0·빈 기록으로 시작한다
function migrateV13(raw: SaveV9): unknown {
  if (!raw.state) return raw;
  return { ...raw, saveVersion: 14, state: { ...raw.state, potentialFails: 0, potentialLog: [] } };
}

export function migrateSave(raw: unknown): MigrateResult {
  const version = (raw as { saveVersion?: unknown } | null)?.saveVersion;
  if (typeof version !== "number") {
    return { ok: false, message: "히트앤런 세이브 파일이 아니에요." };
  }
  if (version > SAVE_VERSION) {
    return { ok: false, message: "더 새로운 버전의 게임에서 만든 세이브예요. 게임을 새로고침해 주세요." };
  }
  const v2 = version === 1 ? migrateV1(raw as SaveV1) : raw;
  const v3 = version <= 2 ? migrateV2(v2 as SaveV2) : v2;
  const v4 = version <= 3 ? migrateV3(v3 as SaveV3) : v3;
  const v5 = version <= 4 ? migrateV4(v4 as SaveV4) : v4;
  const v6 = version <= 5 ? migrateV5(v5 as SaveV5) : v5;
  const v7 = version <= 6 ? migrateV6(v6 as SaveV6) : v6;
  const v8 = version <= 7 ? migrateV7(v7 as SaveV7) : v7;
  const v9 = version <= 8 ? migrateV8(v8 as SaveV8) : v8;
  const v10 = version <= 9 ? migrateV9(v9 as SaveV9) : v9;
  const v11 = version <= 10 ? migrateV10(v10 as SaveV9) : v10;
  const v12 = version <= 11 ? migrateV11(v11 as SaveV9) : v11;
  const v13 = version <= 12 ? migrateV12(v12 as SaveV12) : v12;
  const v14 = version <= 13 ? migrateV13(v13 as SaveV9) : v13;
  // v15에서 은퇴 후 진로(postCareer)·시즌 목표 인센티브(goalBonus·goalPaid)가 생겼다. 모두 없어도 되는 칸이라 버전만 올린다
  const v15 = version <= 14 ? { ...(v14 as object), saveVersion: 15 } : v14;
  // 옛 올스타 기록은 만들어 내지 않는다. 계약 중 일반 이적 제안만 정리하고, 이미 맺은 계약·과거 수상은 보존한다.
  if (version <= 15) {
    const saved = v15 as { state?: { seasonNo?: number; contracts?: { endSeason: number }[]; pendingDecision?: string | null } };
    const state = saved.state;
    const deal = Array.isArray(state?.contracts) ? state.contracts.at(-1) : undefined;
    const invalidOffers = state?.pendingDecision === "transfer" && typeof deal?.endSeason === "number" && typeof state.seasonNo === "number" && deal.endSeason > state.seasonNo;
    const v16 = { ...(v15 as object), saveVersion: 16, ...(invalidOffers ? { state: { ...state, pendingDecision: null, transferOffers: [] } } : {}) };
    return { ok: true, value: withMilitary(withPitchingMetrics(v16)) };
  }
  const v17 = version === 16 ? withPitchingMetrics(v15) : v15;
  // 이전 일본 시즌에는 조를 추정해서 넣지 않는다. 승패·순위 규칙을 보존하고 다음 시즌부터 새 편성이다.
  return { ok: true, value: version <= 18 ? withMilitary(v17) : version === 19 ? withNationalSchedule(v17) : version === 20 ? { ...(v17 as object), saveVersion: 21 } : v17 };
}

function withPitchingMetrics(raw: unknown): unknown {
  function visit(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(visit);
    if (!value || typeof value !== "object") return value;
    const fields = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, visit(item)]));
    if ("outs" in value && "hitsAllowed" in value) return { qs: null, cg: null, bf: null, ...fields };
    return fields;
  }
  return { ...(visit(raw) as object), saveVersion: 17 };
}

// 이미 28세 이상인 옛 커리어는 과거 복무를 추정하거나 뒤늦게 강제 입영시키지 않는다.
function withMilitary(raw: unknown): unknown {
  const saved = raw as { state?: { age: number; player?: { school: string }; military?: unknown } };
  const state = saved.state;
  return { ...(raw as object), saveVersion: 21, ...(state ? { state: { ...state, military: state.military ?? {
    status: schoolCountry(state.player?.school ?? "") === "JP" ? "not_required" : state.age >= 28 ? "legacy" : "pending", applications: [],
  } } } : {}) };
}

// 이전 버전에서 아직 참가하지 않은 2026 차출만 철회한다. 이미 치른 대회와 과거 시즌은 보존한다.
function withNationalSchedule(raw: unknown): unknown {
  const saved = raw as { state?: { year?: number; season?: { national?: { competition?: string; status?: string } } } };
  const state = saved.state, national = state?.season?.national;
  const year = state?.year ?? 0;
  const scheduled = national?.competition === "olympics" ? year >= 2028 && year % 4 === 0 : year >= 2030 && year % 4 === 2;
  if (national?.status !== "pending" || scheduled) return { ...(raw as object), saveVersion: 21 };
  const season = { ...state!.season };
  delete season.national;
  return { ...(raw as object), saveVersion: 21, state: { ...state, season } };
}
