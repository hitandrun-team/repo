// 내 구단 구성의 파싱 로직. 구단 이름·색·자리 배치는 서버(GET/PUT /api/v1/users/me/team)에 저장된다.
// remote.ts의 myTeamFromServer에서 이 함수를 재사용한다.

import { z } from "zod";
import { ALL_SLOTS, EMPTY_TEAM, TEAM_COLORS, TEAM_NAME_MAX, cleanTeamName, type MyTeam, type SlotCode } from "@/lib/myTeam";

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
