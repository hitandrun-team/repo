// 내 구단 구성의 파싱 로직. 구단 이름·색·자리 배치는 서버(GET/PUT /api/v1/users/me/team)에 저장된다.
// remote.ts의 myTeamFromServer에서 이 함수를 재사용한다.

import { z } from "zod";
import { ALL_SLOTS, EMPTY_TEAM, TEAM_COLORS, TEAM_NAME_MAX, cleanTeamName, type MyTeam, type SlotCode } from "@/lib/myTeam";

const careerId = z.int().positive();

export const TEAM_EMBLEM_MAX_LENGTH = 131072;
export const teamEmblemSchema = z.string().max(TEAM_EMBLEM_MAX_LENGTH).regex(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/);

const myTeamSchema = z.object({
  name: z.string().max(TEAM_NAME_MAX * 4),
  color: z.enum(TEAM_COLORS),
  emblem: z.unknown().optional().transform((value) => { const parsed = teamEmblemSchema.safeParse(value); return parsed.success ? parsed.data : undefined; }),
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
  return { name: cleanTeamName(parsed.data.name), color: parsed.data.color, slots, ...(parsed.data.emblem ? { emblem: parsed.data.emblem } : {}) };
}

// 엠블럼 이미지를 받는 서버 칸은 아직 없어 사진만 계정별로 이 브라우저에 둔다.
export function readTeamEmblem(storage: Pick<Storage, "getItem">, userId: number): string | undefined {
  try {
    const parsed = teamEmblemSchema.safeParse(storage.getItem(`hitandrun-team-emblem-v1:${userId}`));
    return parsed.success ? parsed.data : undefined;
  } catch { return undefined; }
}

export function writeTeamEmblem(storage: Pick<Storage, "setItem" | "removeItem">, userId: number, emblem?: string): boolean {
  try {
    const key = `hitandrun-team-emblem-v1:${userId}`;
    if (emblem === undefined) storage.removeItem(key);
    else {
      const parsed = teamEmblemSchema.safeParse(emblem);
      if (!parsed.success) return false;
      storage.setItem(key, parsed.data);
    }
    return true;
  } catch { return false; }
}
