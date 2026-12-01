import { describe, expect, it } from "vitest";
import { createGame } from "@/engine";
import {
  ALL_SLOTS,
  DEFAULT_TEAM_NAME,
  EMPTY_TEAM,
  SAMPLE_OVR,
  assign,
  candidatesFor,
  canFill,
  cleanTeamName,
  closestLeague,
  leagueLevelText,
  occupantAt,
  outOfPosition,
  pruneTeam,
  retiredPlayer,
  slotGroup,
  slotOf,
  slotPosition,
  sortRetired,
  teamRating,
  type MyTeam,
  type RetiredPlayer,
} from "@/lib/myTeam";
import { parseMyTeam, readTeamEmblem, writeTeamEmblem } from "@/storage/myTeam";
import { STARTER, playCareer } from "../engine/helpers";

// 카드(최고 OVR)만 필요한 검사용 은퇴 선수
function fake(careerId: number, playerType: "batter" | "pitcher", position: RetiredPlayer["position"], bestOvr: number | null): RetiredPlayer {
  const card =
    bestOvr === null
      ? null
      : { bestOvr, seasons: 10, firstYear: 2027, lastYear: 2036, tier: "pro" as const, awards: 0, champions: 0, headline: null };
  return { careerId, name: `선수${careerId}`, playerType, position, state: null, card };
}

const shortstop = fake(1, "batter", "SS", 90);
const catcher = fake(2, "batter", "C", 80);
const starter = fake(3, "pitcher", "SP", 86);
const closer = fake(4, "pitcher", "RP", null);
const players = [shortstop, catcher, starter, closer];

describe("내 구단 자리", () => {
  it("타자 9자리, 선발 5자리, 불펜 4자리가 있다", () => {
    expect(ALL_SLOTS).toHaveLength(18);
    expect(ALL_SLOTS.filter((slot) => slotGroup(slot) === "lineup")).toHaveLength(9);
    expect(ALL_SLOTS.filter((slot) => slotGroup(slot) === "rotation")).toHaveLength(5);
    expect(ALL_SLOTS.filter((slot) => slotGroup(slot) === "bullpen")).toHaveLength(4);
  });

  it("타자는 타자 자리에, 투수는 투수 자리에만 들어간다", () => {
    expect(canFill(shortstop, "C")).toBe(true);
    expect(canFill(shortstop, "DH")).toBe(true);
    expect(canFill(shortstop, "SP1")).toBe(false);
    expect(canFill(starter, "CL")).toBe(true);
    expect(canFill(starter, "1B")).toBe(false);
  });

  it("원래 포지션이 아니면 표시하고, 지명타자는 누구나 원래 자리로 본다", () => {
    expect(outOfPosition(shortstop, "SS")).toBe(false);
    expect(outOfPosition(shortstop, "2B")).toBe(true);
    expect(outOfPosition(catcher, "DH")).toBe(false);
    expect(outOfPosition(starter, "SP3")).toBe(false);
    expect(outOfPosition(starter, "RP1")).toBe(true);
    expect(outOfPosition(closer, "CL")).toBe(false);
    expect(outOfPosition(closer, "SP1")).toBe(true);
  });
});

describe("선수 배치", () => {
  it("다른 자리에 있던 선수를 넣으면 그 자리는 비워서 옮긴다", () => {
    let team = assign(EMPTY_TEAM, "SS", 1);
    team = assign(team, "2B", 1);
    expect(team.slots).toEqual({ "2B": 1 });
    expect(slotOf(team, 1)).toBe("2B");
  });

  it("같은 자리에 다른 선수를 넣으면 앞 선수는 빠지고, null이면 자리를 비운다", () => {
    let team = assign(EMPTY_TEAM, "C", 2);
    team = assign(team, "C", 1);
    expect(team.slots).toEqual({ C: 1 });
    expect(slotOf(team, 2)).toBeNull();
    expect(assign(team, "C", null).slots).toEqual({});
  });

  it("명단에 없는 선수와 맞지 않는 자리에 든 선수는 뺀다", () => {
    const team: MyTeam = { ...EMPTY_TEAM, slots: { SS: 1, C: 99, SP1: 2, CL: 4 } };
    expect(pruneTeam(team, players).slots).toEqual({ SS: 1, CL: 4 });
  });
});

describe("자리 고르기 목록", () => {
  it("들어갈 수 있는 선수만, 원래 포지션인 선수 먼저, 그다음 최고 OVR 순으로 보여 준다", () => {
    const second = fake(5, "batter", "2B", 70);
    const list = [shortstop, catcher, starter, closer, second];
    expect(candidatesFor(list, "2B").map((player) => player.careerId)).toEqual([5, 1, 2]);
    expect(candidatesFor(list, "C").map((player) => player.careerId)).toEqual([2, 1, 5]);
    // 카드가 없는 선수(최고 OVR 모름)는 같은 무리에서 뒤로
    expect(candidatesFor(list, "CL").map((player) => player.careerId)).toEqual([4, 3]);
    expect(candidatesFor(list, "SP3").map((player) => player.careerId)).toEqual([3, 4]);
  });
});

describe("빈 자리 기본 샘플 선수", () => {
  it("배치한 은퇴 선수가 있으면 그 선수를, 없으면 OVR 55짜리 자리 포지션 샘플을 돌려준다", () => {
    const byId = new Map(players.map((player) => [player.careerId, player]));
    const team: MyTeam = { ...EMPTY_TEAM, slots: { SS: 1, CL: 4 } };
    // 세이브를 읽은 은퇴 선수: 최고 OVR 그대로
    expect(occupantAt(byId, team, "SS")).toEqual({ kind: "retired", player: shortstop, ovr: 90 });
    // 세이브를 못 읽은 은퇴 선수: 베이스라인 55로 본다
    expect(occupantAt(byId, team, "CL")).toEqual({ kind: "retired", player: closer, ovr: SAMPLE_OVR });
    // 빈 자리: 그 자리 포지션의 샘플. 지명타자는 DH
    expect(occupantAt(byId, team, "2B")).toEqual({ kind: "sample", position: "2B", ovr: SAMPLE_OVR });
    expect(occupantAt(byId, team, "DH")).toEqual({ kind: "sample", position: "DH", ovr: SAMPLE_OVR });
    expect(occupantAt(byId, team, "SP3")).toEqual({ kind: "sample", position: "SP", ovr: SAMPLE_OVR });
    expect(occupantAt(byId, team, "RP2")).toEqual({ kind: "sample", position: "RP", ovr: SAMPLE_OVR });
  });

  it("자리의 자연 포지션: 타순은 그 자리, 선발은 SP, 불펜은 RP", () => {
    expect(slotPosition("SS")).toBe("SS");
    expect(slotPosition("DH")).toBe("DH");
    expect(slotPosition("SP1")).toBe("SP");
    expect(slotPosition("CL")).toBe("RP");
  });
});

describe("팀 OVR", () => {
  it("모든 자리의 평균이고 빈 자리는 샘플 55로 쳐서 항상 값이 나온다", () => {
    const team: MyTeam = { ...EMPTY_TEAM, slots: { SS: 1, C: 2, SP1: 3, CL: 4 } };
    // 90 + 80 + 86 + 55(세이브 못 읽은 CL) + 55×14(빈 자리) = 1081, 1081/18 ≈ 60
    expect(teamRating(team, players)).toEqual({ ovr: 60, filled: 4, unknown: 1 });
    expect(teamRating(team, players, ["SS", "C"])).toEqual({ ovr: 85, filled: 2, unknown: 0 });
    // 아무도 안 넣으면 18자리 전부 샘플이라 55
    expect(teamRating(EMPTY_TEAM, players)).toEqual({ ovr: SAMPLE_OVR, filled: 0, unknown: 0 });
    // 세이브 못 읽은 선수만 하나 넣으면 베이스라인 그대로 55
    expect(teamRating({ ...EMPTY_TEAM, slots: { CL: 4 } }, players)).toEqual({ ovr: SAMPLE_OVR, filled: 1, unknown: 1 });
  });

  it("팀 OVR과 가장 가까운 리그 수준을 알려 준다", () => {
    expect(closestLeague(54)).toBe("CPBL");
    expect(closestLeague(65)).toBe("KBO");
    expect(closestLeague(73)).toBe("NPB");
    expect(closestLeague(95)).toBe("MLB");
    expect(leagueLevelText(82)).toBe("미국 리그 수준");
  });
});

describe("구단 이름", () => {
  it("공백을 정리하고 12자로 줄이며, 비우면 기본 이름으로 돌아간다", () => {
    expect(cleanTeamName("  서울   드림즈 ")).toBe("서울 드림즈");
    expect(cleanTeamName("가나다라마바사아자차카타파하")).toHaveLength(12);
    expect(cleanTeamName("   ")).toBe(DEFAULT_TEAM_NAME);
  });
});

describe("서버 은퇴 목록에서 선수 만들기", () => {
  it("세이브가 있으면 그 안의 선수 정보와 커리어 카드를 쓴다", () => {
    const state = playCareer(createGame("my-team-retired", STARTER), 38);
    const player = retiredPlayer({ id: 7, name: "서버 이름", role: "batter", position: "1B" }, state);
    expect(player).toMatchObject({ careerId: 7, name: state.player.name, playerType: "pitcher", position: state.player.position });
    expect(player.card?.bestOvr).toBe(Math.max(...state.history.map((season) => season.ovrEnd)));
    expect(player.card?.seasons).toBe(state.history.length);
  });

  it("세이브가 없으면 목록의 이름과 포지션만 쓰고, 예전 투수 값 P는 선발로, 모르는 값은 null로 둔다", () => {
    expect(retiredPlayer({ id: 1, name: "가", role: "batter", position: "CF" }, null)).toMatchObject({ playerType: "batter", position: "CF", card: null });
    expect(retiredPlayer({ id: 2, name: "나", role: "pitcher", position: "P" }, null)).toMatchObject({ playerType: "pitcher", position: "SP" });
    expect(retiredPlayer({ id: 3, name: "다", role: "batter", position: "XX" }, null).position).toBeNull();
  });

  it("최고 OVR이 높은 선수부터, 카드가 없는 선수는 뒤로 정렬한다", () => {
    expect(sortRetired(players).map((player) => player.careerId)).toEqual([1, 3, 2, 4]);
  });
});

describe("내 구단 파싱", () => {
  it("망가진 값은 빈 구단으로 시작하고, 한 선수가 두 자리에 있으면 앞 자리만 남긴다", () => {
    expect(parseMyTeam("{")).toEqual(EMPTY_TEAM);
    expect(parseMyTeam(JSON.stringify({ name: "a", color: "rainbow", slots: {} }))).toEqual(EMPTY_TEAM);
    expect(parseMyTeam(JSON.stringify({ name: "a", color: "teal", slots: { ZZ: 1 } }))).toEqual(EMPTY_TEAM);
    expect(parseMyTeam(JSON.stringify({ name: " ", color: "gold", slots: { C: 1, DH: 1, SP1: 2 } }))).toEqual({
      name: DEFAULT_TEAM_NAME,
      color: "gold",
      slots: { C: 1, SP1: 2 },
    });
  });

});


describe("사진 엠블럼 저장", () => {
  it("계정별로 PNG 사진을 저장하고 삭제하며 외부 주소는 거절한다", () => {
    const data = new Map<string, string>();
    const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), removeItem: (key: string) => void data.delete(key) };
    const emblem = "data:image/png;base64,iVBORw0KGgoAAAA=";
    expect(writeTeamEmblem(storage, 1, emblem)).toBe(true);
    expect(readTeamEmblem(storage, 1)).toBe(emblem);
    expect(readTeamEmblem(storage, 2)).toBeUndefined();
    expect(writeTeamEmblem(storage, 1, "https://example.com/logo.svg")).toBe(false);
    expect(readTeamEmblem(storage, 1)).toBe(emblem);
    expect(writeTeamEmblem(storage, 1)).toBe(true);
    expect(readTeamEmblem(storage, 1)).toBeUndefined();
  });

  it("잘못된 사진이 있어도 구단 이름과 선수 배치는 보존한다", () => {
    const team = { name: "드림즈", color: "navy", slots: { SS: 1 } };
    expect(parseMyTeam(JSON.stringify({ ...team, emblem: "javascript:alert(1)" }))).toEqual(team);
  });
});
