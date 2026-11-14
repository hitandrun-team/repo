import { describe, expect, it } from "vitest";
import { GOALS } from "@/content/goals";
import { EngineError, canChooseGoal, createGame, step, type GameState, type SeasonRecord } from "@/engine";
import { emptyBattingLine } from "@/engine/model/lines";
import { replay } from "@/engine";
import {
  careerVerdict,
  chaseBoard,
  currentGoal,
  featuredSeasons,
  goalTarget,
  keyMoments,
  nextMilestones,
  seasonLog,
  trajectory,
} from "@/lib/story";
import { awardRaces } from "@/engine";
import { BATTER, RELIEVER, playToWrapUp } from "../engine/helpers";

const pro = () => createGame("story", BATTER);

function season(change: Partial<SeasonRecord>): SeasonRecord {
  return {
    seasonNo: 1,
    year: 2026,
    age: 18,
    teamCode: "seoul_twins",
    level: "first_team",
    ovrEnd: 70,
    team: { wins: 72, losses: 72 },
    postseason: false,
    champion: false,
    bracket: [],
    rank: 5,
    salary: 3000,
    injuries: [],
    gamesMissed: 0,
    awards: [],
    items: [],
    ...change,
  };
}

const line = (change: Partial<ReturnType<typeof emptyBattingLine>>) => ({ ...emptyBattingLine(), ...change });

describe("시즌 목표", () => {
  it("스프링캠프에서 포지션에 맞는 목표를 한 번만 고르고, 시즌 기록에 남는다", () => {
    const state = pro();
    expect(canChooseGoal(state)).toBe(true);
    const chosen = step(state, { type: "choose_goal", goal: "hr_25" });
    expect(currentGoal(chosen)?.goal.code).toBe("hr_25");
    expect(() => step(chosen, { type: "choose_goal", goal: "hits_160" })).toThrow(EngineError);
    expect(() => step(state, { type: "choose_goal", goal: "saves_25" })).toThrow("고를 수 없는");
    const wrapped = playToWrapUp(chosen);
    expect(wrapped.history[wrapped.history.length - 1].goal).toBe("hr_25");
  });

  it("목표는 행동 기록으로 다시 계산해도 같다", () => {
    const actions = [{ type: "choose_goal" as const, goal: "hr_25" }];
    const state = step(pro(), actions[0]);
    expect(replay("story", BATTER, actions)).toEqual(state);
  });

  it("목표치는 리그 배율과 퓨처스 비율을 따른다", () => {
    const hr = GOALS.find((goal) => goal.code === "hr_25")!;
    expect(goalTarget(hr, "first_team", "seoul_twins")).toBe(25);
    expect(goalTarget(hr, "futures", "seoul_twins")).toBe(15);
    expect(goalTarget(hr, "first_team", "bronx_yankees")).toBeLessThan(25);
  });
});

describe("커리어 이야기", () => {
  const veteran = (): GameState => {
    const history = [
      season({ seasonNo: 1, level: "futures", ovrEnd: 55, batting: { first_half: line({ games: 100, pa: 300, ab: 270, hits: 70, hr: 3 }) } }),
      season({ seasonNo: 2, year: 2027, ovrEnd: 70, gamesMissed: 20, batting: { first_half: line({ games: 140, pa: 600, ab: 530, hits: 160, doubles: 30, hr: 30, bb: 60 }) } }),
      season({ seasonNo: 3, year: 2028, ovrEnd: 78, teamCode: "jamsil_bears", champion: true, awards: ["mvp_batter", "home_run_king"], batting: { first_half: line({ games: 140, pa: 620, ab: 540, hits: 190, doubles: 40, hr: 70, bb: 70 }) } }),
    ];
    return { ...pro(), seasonNo: 4, history, teamCode: "jamsil_bears" };
  };

  it("궤적에 데뷔·부상·이적·수상·우승과 진행 중인 시즌을 구분해 표시한다", () => {
    const points = trajectory(veteran());
    expect(points.map((point) => point.marks)).toEqual([["debut"], ["injury"], ["transfer", "award", "champion"], []]);
    expect(points[3].current).toBe(true);
  });

  it("대표 시즌은 실제 기록으로 최대 3개, 고른 시즌을 먼저 넣는다", () => {
    const featured = featuredSeasons(veteran());
    // 3시즌은 최고 WAR·첫 우승·최다 수상이 겹쳐 한 번만 들어간다
    expect(featured.map((item) => item.title)).toEqual(["최고 WAR 시즌", "첫 주전 시즌"]);
    expect(featured[0].seasonNo).toBe(3);
    const pinned = featuredSeasons(veteran(), [1]);
    expect(pinned[0]).toMatchObject({ seasonNo: 1, pinned: true });
    expect(pinned).toHaveLength(3);
  });

  it("다음 이정표는 포지션 기록이고, 남은 수치를 센다", () => {
    const marks = nextMilestones(veteran());
    expect(marks.find((mark) => mark.label === "통산 200홈런")).toMatchObject({ current: 103, remaining: 97 });
    const reliever = createGame("story", RELIEVER);
    expect(nextMilestones(reliever).map((mark) => mark.label)).toEqual(["통산 1000탈삼진", "통산 100세이브"]);
  });

  it("한 줄 평은 기록에 근거한 이유를 함께 준다", () => {
    expect(careerVerdict(pro())).toBeNull();
    expect(careerVerdict(veteran())?.reason).toContain("MVP 1회");
    expect(careerVerdict(veteran())?.reason).toContain("우승 1회");
  });
});

describe("시즌 진행 화면", () => {
  it("후반기 추격판의 경쟁자 기록은 시즌 결산 판정과 같다", () => {
    let state = pro();
    while (state.phase !== "allstar") state = step(state, state.phase === "preseason" ? { type: "advance" } : state.pendingEvent ? { type: "event_choice", option: 0 } : { type: "advance" });
    const board = chaseBoard({ ...state, level: "first_team" });
    expect(board.length).toBeGreaterThan(0);
    const final = playToWrapUp(state);
    const races = awardRaces(final.history[final.history.length - 1], final);
    for (const lineItem of board) {
      const race = races.find((item) => item.award.name === lineItem.name);
      if (race && race.award.race?.stat !== "avg" && race.award.race?.stat !== "ops") expect(String(race.rival)).toBe(lineItem.rival);
    }
  });

  it("시즌 기록지에 강화 결과·부상·이벤트·기록 달성이 남는다", () => {
    const state = { ...pro(), money: 1_000_000 };
    const raised = step(state, { type: "raise_potential", method: "money" });
    expect(seasonLog(raised).some((entry) => entry.text.includes("자금 강화"))).toBe(true);
  });

  it("중요 장면: 프로 첫 기록과 시리즈를 끝낸 경기", () => {
    const before = pro();
    const moments = keyMoments(
      [
        { gameNumber: 1, split: "first_half", teamWon: true, missed: false, injury: null, status: before.status, batting: line({ games: 1, pa: 4, ab: 4, hits: 1, hr: 1 }) },
      ],
      before,
    );
    expect(moments.map((moment) => moment.text)).toEqual(["프로 첫 안타", "프로 첫 홈런"]);
  });
});
