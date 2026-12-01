// 내 구단: 은퇴한 선수들로 꾸리는 팀 (FE.md 💬G22).
// 경기는 하지 않고 명단만 꾸린다. 타자 9자리(포지션 8 + 지명타자)와 투수 9자리(선발 5 + 불펜 4)가 있고,
// 어느 선수든 같은 쪽(타자·투수) 자리라면 어디에나 넣을 수 있다. 원래 자리가 아니면 표시만 붙인다.
// 화면과 상관없는 계산만 모아서 테스트할 수 있게 둔다.

import { LEAGUE_CODES, LEAGUE_LABELS, type LeagueCode } from "@/content/teams";
import { LEAGUE_RULES } from "@/content/tuning";
import {
  BATTER_POSITIONS,
  PITCHER_POSITIONS,
  type BatterPosition,
  type GameState,
  type PitcherPosition,
  type PlayerType,
} from "@/engine";
import { cardTier, summarizeCareer, topAwards, type CardTier } from "./careerCard";

// ── 자리 ──

export const LINEUP_SLOTS = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH"] as const;
export const ROTATION_SLOTS = ["SP1", "SP2", "SP3", "SP4", "SP5"] as const;
export const BULLPEN_SLOTS = ["RP1", "RP2", "RP3", "CL"] as const;
export const ALL_SLOTS = [...LINEUP_SLOTS, ...ROTATION_SLOTS, ...BULLPEN_SLOTS] as const;
export type SlotCode = (typeof ALL_SLOTS)[number];
export type SlotGroup = "lineup" | "rotation" | "bullpen";

export const SLOT_LABELS: Record<SlotCode, string> = {
  C: "포수",
  "1B": "1루수",
  "2B": "2루수",
  "3B": "3루수",
  SS: "유격수",
  LF: "좌익수",
  CF: "중견수",
  RF: "우익수",
  DH: "지명타자",
  SP1: "1선발",
  SP2: "2선발",
  SP3: "3선발",
  SP4: "4선발",
  SP5: "5선발",
  RP1: "불펜 1",
  RP2: "불펜 2",
  RP3: "불펜 3",
  CL: "마무리",
};

export function slotGroup(slot: SlotCode): SlotGroup {
  if ((LINEUP_SLOTS as readonly string[]).includes(slot)) return "lineup";
  return (ROTATION_SLOTS as readonly string[]).includes(slot) ? "rotation" : "bullpen";
}

// ── 은퇴 선수 ──

// 카드에 보여 줄 커리어 요약. 서버에서 세이브를 읽어 왔을 때만 있다
export type RetiredCard = {
  bestOvr: number;
  seasons: number;
  firstYear: number;
  lastYear: number;
  tier: CardTier;
  awards: number;
  champions: number;
  headline: string | null;
};

export type RetiredPlayer = {
  // 서버 커리어 번호. 구단 명단은 이 번호로 선수를 가리킨다
  careerId: number;
  name: string;
  playerType: PlayerType;
  // 서버 값이 알 수 없는 글자면 null
  position: BatterPosition | PitcherPosition | null;
  // 세이브까지 읽었으면 그 안의 게임 상태 (그림·카드에 쓴다)
  state: GameState | null;
  card: RetiredCard | null;
};

// 서버 은퇴 목록 한 줄 (backend/app/schemas/career.py CareerResponse 중 쓰는 칸)
export type RetiredCareerRow = { id: number; name: string; role: string; position: string };

function knownPosition(value: string): BatterPosition | PitcherPosition | null {
  const all: readonly string[] = [...BATTER_POSITIONS, ...PITCHER_POSITIONS];
  return all.includes(value) ? (value as BatterPosition | PitcherPosition) : null;
}

export function cardOf(state: GameState): RetiredCard | null {
  const { history } = state;
  if (history.length === 0) return null;
  const summary = summarizeCareer(history);
  return {
    bestOvr: summary.bestOvr,
    seasons: summary.seasons,
    firstYear: summary.firstYear,
    lastYear: summary.lastYear,
    tier: cardTier(summary),
    awards: summary.awards,
    champions: summary.champions,
    headline: topAwards(history, 1)[0] ?? null,
  };
}

// 서버 목록 한 줄과 (읽어 왔다면) 세이브 속 게임 상태를 합친다. 세이브가 있으면 그쪽 값을 믿는다
export function retiredPlayer(row: RetiredCareerRow, state: GameState | null): RetiredPlayer {
  if (state) {
    const { player } = state;
    return { careerId: row.id, name: player.name, playerType: player.playerType, position: player.position, state, card: cardOf(state) };
  }
  const playerType: PlayerType = row.role === "pitcher" ? "pitcher" : "batter";
  // 투수 포지션이 ERD에 P 하나뿐이던 때 올린 커리어는 P로 올 수 있다 (💬E4)
  const position = row.position === "P" ? "SP" : knownPosition(row.position);
  return { careerId: row.id, name: row.name, playerType, position, state: null, card: null };
}

// 최고 OVR이 높은 선수부터. 카드가 없는 선수는 뒤로
export function sortRetired(players: RetiredPlayer[]): RetiredPlayer[] {
  return [...players].sort((a, b) => (b.card?.bestOvr ?? -1) - (a.card?.bestOvr ?? -1) || a.careerId - b.careerId);
}

// ── 자리와 선수 ──

// 타자는 타자 자리에, 투수는 투수 자리에만 들어간다
export function canFill(player: Pick<RetiredPlayer, "playerType">, slot: SlotCode): boolean {
  return (slotGroup(slot) === "lineup") === (player.playerType === "batter");
}

// 원래 자리가 아닌 곳에 들어갔는지. 지명타자는 누구나 원래 자리로 본다
export function outOfPosition(player: Pick<RetiredPlayer, "position">, slot: SlotCode): boolean {
  const group = slotGroup(slot);
  if (group === "lineup") return slot !== "DH" && player.position !== slot;
  return player.position !== (group === "rotation" ? "SP" : "RP");
}

// 빈 자리를 채우는 기본 선수의 OVR. 은퇴 선수를 넣기 전까지 이 샘플이 자리를 지킨다
export const SAMPLE_OVR = 55;

// 자리에 선 선수: 배치한 은퇴 선수이거나, 비어 있으면 그 자리의 기본 샘플 선수.
// 샘플은 저장하지 않고 빈 자리에서 그때그때 만든다 (가상 선수)
export type SlotOccupant =
  | { kind: "retired"; player: RetiredPlayer; ovr: number }
  | { kind: "sample"; position: BatterPosition | PitcherPosition; ovr: number };

// 그 자리의 원래(자연) 포지션. 지명타자는 포지션이 없어 "DH"로 둔다
export function slotPosition(slot: SlotCode): BatterPosition | PitcherPosition {
  const group = slotGroup(slot);
  if (group === "lineup") return slot as BatterPosition;
  return group === "rotation" ? "SP" : "RP";
}

// 자리에 선 선수. 배치한 은퇴 선수가 없으면 OVR 55짜리 기본 샘플을 돌려준다.
// 은퇴 선수의 OVR은 카드가 있으면 최고 OVR, 못 읽었으면 베이스라인(55)으로 본다
export function occupantAt(byId: Map<number, RetiredPlayer>, team: MyTeam, slot: SlotCode): SlotOccupant {
  const player = byId.get(team.slots[slot] ?? -1);
  if (player) return { kind: "retired", player, ovr: player.card?.bestOvr ?? SAMPLE_OVR };
  return { kind: "sample", position: slotPosition(slot), ovr: SAMPLE_OVR };
}

// 자리 고르기 목록: 들어갈 수 있는 선수 중 그 자리가 원래 포지션인 선수가 먼저, 그다음 최고 OVR이 높은 순
export function candidatesFor(players: RetiredPlayer[], slot: SlotCode): RetiredPlayer[] {
  return players
    .filter((player) => canFill(player, slot))
    .sort(
      (a, b) =>
        Number(outOfPosition(a, slot)) - Number(outOfPosition(b, slot)) ||
        (b.card?.bestOvr ?? -1) - (a.card?.bestOvr ?? -1) ||
        a.careerId - b.careerId,
    );
}

// ── 구단 ──

export const TEAM_COLORS = ["teal", "navy", "crimson", "orange", "gold", "purple"] as const;
export type TeamColor = (typeof TEAM_COLORS)[number];

export const TEAM_COLOR_LABELS: Record<TeamColor, string> = {
  teal: "청록",
  navy: "남색",
  crimson: "진홍",
  orange: "주황",
  gold: "금색",
  purple: "보라",
};

export const TEAM_NAME_MAX = 12;
export const DEFAULT_TEAM_NAME = "히트앤런 드림즈";

export type MyTeam = {
  name: string;
  color: TeamColor;
  emblem?: string;
  // 자리마다 들어간 선수의 서버 커리어 번호
  slots: Partial<Record<SlotCode, number>>;
};

export const EMPTY_TEAM: MyTeam = { name: DEFAULT_TEAM_NAME, color: "teal", slots: {} };

// 이름은 앞뒤 공백을 지우고 줄여서 저장한다. 비우면 기본 이름으로 돌아간다
export function cleanTeamName(name: string): string {
  const trimmed = name.replace(/\s+/g, " ").trim().slice(0, TEAM_NAME_MAX);
  return trimmed || DEFAULT_TEAM_NAME;
}

// 자리에 선수를 넣는다. 다른 자리에 있던 선수면 그 자리는 비운다(옮긴다). null이면 자리를 비운다
export function assign(team: MyTeam, slot: SlotCode, careerId: number | null): MyTeam {
  const slots: MyTeam["slots"] = {};
  for (const code of ALL_SLOTS) {
    const current = team.slots[code];
    if (current !== undefined && current !== careerId) slots[code] = current;
  }
  if (careerId === null) delete slots[slot];
  else slots[slot] = careerId;
  return { ...team, slots };
}

// 이 선수가 들어간 자리
export function slotOf(team: MyTeam, careerId: number): SlotCode | null {
  return ALL_SLOTS.find((slot) => team.slots[slot] === careerId) ?? null;
}

// 서버 목록에 없는 선수(지워졌거나 다른 계정)와 맞지 않는 자리에 든 선수는 뺀다
export function pruneTeam(team: MyTeam, players: RetiredPlayer[]): MyTeam {
  const byId = new Map(players.map((player) => [player.careerId, player]));
  const slots: MyTeam["slots"] = {};
  for (const slot of ALL_SLOTS) {
    const player = byId.get(team.slots[slot] ?? -1);
    if (player && canFill(player, slot)) slots[slot] = player.careerId;
  }
  return { ...team, slots };
}

export type TeamRating = {
  // 모든 자리의 OVR 평균. 빈 자리는 샘플 55로 쳐서 항상 값이 나온다
  ovr: number;
  // 그 자리들에 들어간 실제 은퇴 선수 수 (샘플 제외)
  filled: number;
  // 그중 세이브를 못 읽어 베이스라인(55)으로 계산한 선수 수
  unknown: number;
};

export function teamRating(team: MyTeam, players: RetiredPlayer[], slots: readonly SlotCode[] = ALL_SLOTS): TeamRating {
  const byId = new Map(players.map((player) => [player.careerId, player]));
  const occupants = slots.map((slot) => occupantAt(byId, team, slot));
  const retired = occupants.filter((occupant) => occupant.kind === "retired");
  const ovr = Math.round(occupants.reduce((sum, occupant) => sum + occupant.ovr, 0) / occupants.length);
  return { ovr, filled: retired.length, unknown: retired.filter((occupant) => occupant.player.card === null).length };
}

// 팀 OVR과 가장 가까운 리그 (이적 제안의 팀 평균 OVR 기준, 💬G21)
export function closestLeague(ovr: number): LeagueCode {
  return LEAGUE_CODES.reduce((best, league) =>
    Math.abs(LEAGUE_RULES[league].teamOvr - ovr) < Math.abs(LEAGUE_RULES[best].teamOvr - ovr) ? league : best,
  );
}

export function leagueLevelText(ovr: number): string {
  return `${LEAGUE_LABELS[closestLeague(ovr)].replace(" 리그", "")} 리그 수준`;
}
