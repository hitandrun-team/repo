// 옛 세이브를 지금 형식으로 바꾼다. 형식이 바뀌면 SAVE_VERSION을 올리고 여기에 "v1 → v2" 변환을 추가한다.

import { PRO_TEAMS } from "@/content/teams";
import type { Standing, TeamRecord } from "@/engine";

export const SAVE_VERSION = 2;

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

export function migrateSave(raw: unknown): MigrateResult {
  const version = (raw as { saveVersion?: unknown } | null)?.saveVersion;
  if (typeof version !== "number") {
    return { ok: false, message: "히트앤런 세이브 파일이 아니에요." };
  }
  if (version > SAVE_VERSION) {
    return { ok: false, message: "더 새로운 버전의 게임에서 만든 세이브예요. 게임을 새로고침해 주세요." };
  }
  return { ok: true, value: version === 1 ? migrateV1(raw as SaveV1) : raw };
}
