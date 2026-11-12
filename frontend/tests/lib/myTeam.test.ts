import { describe, expect, it } from "vitest";
import { createGame } from "@/engine";
import {
  ALL_SLOTS,
  DEFAULT_TEAM_NAME,
  EMPTY_TEAM,
  assign,
  candidatesFor,
  canFill,
  cleanTeamName,
  closestLeague,
  leagueLevelText,
  outOfPosition,
  pruneTeam,
  retiredPlayer,
  slotGroup,
  slotOf,
  sortRetired,
  teamRating,
  type MyTeam,
  type RetiredPlayer,
} from "@/lib/myTeam";
import { loadMyTeam, myTeamKey, parseMyTeam, writeMyTeam } from "@/storage/myTeam";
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

describe("팀 OVR", () => {
  it("자리에 든 선수의 최고 OVR 평균이고, 세이브를 못 읽은 선수는 평균에서 뺀다", () => {
    const team: MyTeam = { ...EMPTY_TEAM, slots: { SS: 1, C: 2, SP1: 3, CL: 4 } };
    expect(teamRating(team, players)).toEqual({ ovr: 85, filled: 4, unknown: 1 });
    expect(teamRating(team, players, ["SS", "C"])).toEqual({ ovr: 85, filled: 2, unknown: 0 });
    expect(teamRating(EMPTY_TEAM, players)).toEqual({ ovr: null, filled: 0, unknown: 0 });
    expect(teamRating({ ...EMPTY_TEAM, slots: { CL: 4 } }, players).ovr).toBeNull();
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

describe("내 구단 저장", () => {
  function memory() {
    const data = new Map<string, string>();
    return {
      data,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    };
  }

  it("계정 번호별로 따로 저장하고 다시 읽는다", () => {
    const storage = memory();
    const team: MyTeam = { name: "부산 드림즈", color: "navy", slots: { SS: 1, SP1: 3 } };
    expect(writeMyTeam(storage, 5, team)).toBe(true);
    expect(storage.data.has(myTeamKey(5))).toBe(true);
    expect(loadMyTeam(storage, 5)).toEqual(team);
    expect(loadMyTeam(storage, 6)).toEqual(EMPTY_TEAM);
  });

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

  it("저장소가 막혀 있으면 빈 구단을 읽고, 쓰기는 실패를 알린다", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => undefined,
    };
    expect(loadMyTeam(blocked, 1)).toEqual(EMPTY_TEAM);
    expect(writeMyTeam(blocked, 1, EMPTY_TEAM)).toBe(false);
  });
});
