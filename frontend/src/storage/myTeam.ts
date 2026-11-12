// 내 구단 구성을 브라우저에 저장한다. 선수는 서버의 은퇴 커리어에서 오지만, 구단 이름·색·자리 배치를
// 받아 줄 서버 칸이 아직 없어서(FE.md 💬E29) 계정 번호별로 이 브라우저에만 둔다.
// 다른 사람이 같은 브라우저에서 로그인해도 섞이지 않게 키에 계정 번호를 붙인다.

import { z } from "zod";
import { ALL_SLOTS, EMPTY_TEAM, TEAM_COLORS, TEAM_NAME_MAX, cleanTeamName, type MyTeam, type SlotCode } from "@/lib/myTeam";
import type { SaveStorage } from "./local";

const KEY_PREFIX = "hitandrun-my-team-v1:";

export function myTeamKey(userId: number): string {
  return `${KEY_PREFIX}${userId}`;
}

const careerId = z.int().positive();

const myTeamSchema = z.object({
  name: z.string().max(TEAM_NAME_MAX * 4),
  color: z.enum(TEAM_COLORS),
  slots: z.partialRecord(z.enum(ALL_SLOTS), careerId),
});

// 저장된 값이 없거나 망가졌으면 빈 구단으로 시작한다
export function parseMyTeam(text: string | null): MyTeam {
  if (text === null) return EMPTY_TEAM;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return EMPTY_TEAM;
  }
  const parsed = myTeamSchema.safeParse(raw);
  if (!parsed.success) return EMPTY_TEAM;
  // 한 선수가 두 자리에 들어 있으면 앞 자리만 남긴다
  const seen = new Set<number>();
  const slots: MyTeam["slots"] = {};
  for (const slot of ALL_SLOTS) {
    const id = parsed.data.slots[slot as SlotCode];
    if (id === undefined || seen.has(id)) continue;
    seen.add(id);
    slots[slot] = id;
  }
  return { name: cleanTeamName(parsed.data.name), color: parsed.data.color, slots };
}

export function loadMyTeam(storage: SaveStorage, userId: number): MyTeam {
  try {
    return parseMyTeam(storage.getItem(myTeamKey(userId)));
  } catch {
    return EMPTY_TEAM;
  }
}

export function writeMyTeam(storage: SaveStorage, userId: number, team: MyTeam): boolean {
  try {
    storage.setItem(myTeamKey(userId), JSON.stringify(team));
    return true;
  } catch {
    return false;
  }
}
