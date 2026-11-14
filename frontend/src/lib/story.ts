// 커리어와 시즌의 "이야기"를 실제 기록에서 계산한다 (FE.md 💬G36).
// 저장하지 않고 매번 기록으로 다시 계산한다. 화면과 상관없는 계산만 두어서 테스트할 수 있게 한다

import { QUALIFIED_OUTS, QUALIFIED_PA, findAward } from "@/content/awards";
import { findEvent } from "@/content/events";
import { findGoal, type SeasonGoal } from "@/content/goals";
import { findInjuryName } from "@/content/injuries";
import { POSTSEASON_STAGE_LABELS } from "@/content/labels";
import { findTeam, leagueOf } from "@/content/teams";
import { FIRST_TEAM_OVR, LEAGUE_RULES, leagueOvr } from "@/content/tuning";
import { goalMet, goalMinimum, goalTarget } from "@/engine/season/goals";
import {
  GAMES_PER_HALF,
  awardRaces,
  isBatterPosition,
  isFinalStage,
  isHighSchool,
  sumBattingLines,
  sumPitchingLines,
  type GameLogEntry,
  type GameState,
  type SeasonRecord,
  type SplitLines,
} from "@/engine";
import { BATTER_MARKS, PITCHER_MARKS } from "./careerJourney";
import { avg, batterWar, era, formatRate, formatTwoDecimals, formatWar, ops, pitcherWar, regularBatting, regularPitching } from "./stats";

// ── 공통 ──

export function seasonWar(game: GameState, season: SplitLines): number {
  const { position } = game.player;
  if (isBatterPosition(position)) return batterWar(regularBatting(season), position);
  return pitcherWar(regularPitching(season), position === "SP" ? "SP" : "RP");
}

// 시즌 대표 기록 몇 개: 타자는 타율·홈런·OPS, 선발은 승·평균자책점·탈삼진, 불펜은 세이브·홀드·평균자책점
export function keyStats(game: GameState, season: SplitLines): [string, string][] {
  const war: [string, string] = ["WAR", formatWar(seasonWar(game, season))];
  if (game.player.playerType === "batter") {
    const line = regularBatting(season);
    return [["타율", formatRate(avg(line))], ["홈런", String(line.hr)], ["OPS", formatRate(ops(line))], war];
  }
  const line = regularPitching(season);
  if (game.player.position === "SP") return [["승", String(line.wins)], ["평균자책점", formatTwoDecimals(era(line))], ["탈삼진", String(line.so)], war];
  return [["세이브", String(line.saves)], ["홀드", String(line.holds)], ["평균자책점", formatTwoDecimals(era(line))], war];
}

// 진행 중인 시즌 기록이 있는지 (결산이 끝나기 전)
function playingSeason(game: GameState): boolean {
  return game.careerStatus === "active" && !isHighSchool(game) && game.seasonNo > game.history.length;
}

const isMvp = (code: string) => code === "mvp_batter" || code === "mvp_pitcher";

// 규정 타석·이닝을 채운 주전 시즌인지. 불펜은 50경기
function regularStarter(game: GameState, season: SeasonRecord): boolean {
  if (season.level !== "first_team") return false;
  if (game.player.playerType === "batter") return regularBatting(season).pa >= QUALIFIED_PA;
  const line = regularPitching(season);
  return game.player.position === "SP" ? line.outs >= QUALIFIED_OUTS : line.games >= 50;
}

// ── 커리어 궤적 ──

export type TrajectoryMark = "debut" | "transfer" | "injury" | "award" | "champion";
export type TrajectoryPoint = { seasonNo: number; year: number; ovr: number; firstTeam: boolean; current: boolean; marks: TrajectoryMark[] };

// 시즌마다 끝날 때 OVR과 그 시즌의 사건. 진행 중인 시즌은 지금 OVR로 따로 표시한다. 부상은 10경기 이상 빠진 시즌만
export function trajectory(game: GameState): TrajectoryPoint[] {
  const points: TrajectoryPoint[] = game.history.map((season, index) => {
    const marks: TrajectoryMark[] = [];
    if (index === 0) marks.push("debut");
    else if (game.history[index - 1].teamCode !== season.teamCode) marks.push("transfer");
    if (season.gamesMissed >= 10) marks.push("injury");
    if (season.awards.length > 0) marks.push("award");
    if (season.champion) marks.push("champion");
    return { seasonNo: season.seasonNo, year: season.year, ovr: season.ovrEnd, firstTeam: season.level === "first_team", current: false, marks };
  });
  if (playingSeason(game)) {
    const last = game.history[game.history.length - 1];
    const marks: TrajectoryMark[] = !last ? ["debut"] : last.teamCode !== game.teamCode ? ["transfer"] : [];
    points.push({ seasonNo: game.seasonNo, year: game.year, ovr: game.ovr, firstTeam: game.level === "first_team", current: true, marks });
  }
  return points;
}

// ── 대표 시즌 ──

export type FeaturedSeason = { seasonNo: number; year: number; title: string; reason: string; pinned: boolean };

function seasonLine(game: GameState, season: SeasonRecord): string {
  return keyStats(game, season)
    .map(([label, value]) => `${label} ${value}`)
    .join(" · ");
}

// 실제 기록으로 고른 대표 시즌 최대 3개. 사용자가 고른 시즌(pinned)이 있으면 먼저 넣는다
export function featuredSeasons(game: GameState, pinned: number[] = []): FeaturedSeason[] {
  const { history } = game;
  const picks: FeaturedSeason[] = [];
  const add = (season: SeasonRecord | undefined, title: string, reason: string, isPinned = false) => {
    if (!season || picks.length >= 3 || picks.some((pick) => pick.seasonNo === season.seasonNo)) return;
    picks.push({ seasonNo: season.seasonNo, year: season.year, title, reason, pinned: isPinned });
  };
  for (const seasonNo of pinned) {
    const season = history.find((item) => item.seasonNo === seasonNo);
    if (season) add(season, "내가 고른 시즌", seasonLine(game, season), true);
  }
  const firstTeam = history.filter((season) => season.level === "first_team");
  const best = firstTeam.reduce<SeasonRecord | undefined>((top, season) => (!top || seasonWar(game, season) > seasonWar(game, top) ? season : top), undefined);
  if (best && seasonWar(game, best) > 0) add(best, "최고 WAR 시즌", seasonLine(game, best));
  const starter = history.find((season) => regularStarter(game, season));
  if (starter) {
    const why = game.player.playerType === "batter" ? "처음으로 규정 타석을 채웠어요" : game.player.position === "SP" ? "처음으로 규정 이닝을 채웠어요" : "처음으로 불펜에서 50경기 넘게 던졌어요";
    add(starter, "첫 주전 시즌", why);
  }
  const champion = history.find((season) => season.champion);
  if (champion) add(champion, "첫 우승", `${findTeam(champion.teamCode)?.name ?? ""}에서 정상에 올랐어요`);
  const decorated = history.reduce<SeasonRecord | undefined>((top, season) => (season.awards.length >= 2 && (!top || season.awards.length > top.awards.length) ? season : top), undefined);
  if (decorated) add(decorated, "가장 많이 수상한 시즌", decorated.awards.flatMap((code) => findAward(code)?.name ?? []).join(", "));
  return picks;
}

// ── 다음 이정표 ──

export type NextMilestone = { label: string; step: number; current: number; remaining: number };

// 통산 정규시즌 기록(진행 중인 시즌 포함)이 다음에 넘을 이정표. 포지션에 맞는 기록만 고른다
export function nextMilestones(game: GameState): NextMilestone[] {
  const seasons: SplitLines[] = [...game.history, ...(playingSeason(game) ? [game.season] : [])];
  const batter = game.player.playerType === "batter";
  const totals: Record<string, number | null | undefined> = batter ? sumBattingLines(seasons.map(regularBatting)) : sumPitchingLines(seasons.map(regularPitching));
  const keys = batter ? ["hr", "hits", "rbi"] : game.player.position === "SP" ? ["wins", "so"] : ["saves", "so"];
  const marks = (batter ? BATTER_MARKS : PITCHER_MARKS) as { key: string; label: string; steps: number[] }[];
  return marks
    .filter((mark) => keys.includes(mark.key))
    .flatMap((mark) => {
      const current = totals[mark.key] ?? 0;
      const step = mark.steps.find((value) => value > current);
      return step ? [{ label: `통산 ${step}${mark.label}`, step, current, remaining: step - current }] : [];
    });
}

// ── 커리어 한 줄 평 ──

export type Verdict = { title: string; reason: string };

export function careerVerdict(game: GameState): Verdict | null {
  const { history } = game;
  if (history.length === 0) return null;
  const mvps = history.reduce((sum, season) => sum + season.awards.filter(isMvp).length, 0);
  const champions = history.filter((season) => season.champion).length;
  const totalWar = history.reduce((sum, season) => sum + seasonWar(game, season), 0);
  const starters = history.filter((season) => regularStarter(game, season)).length;
  const bestOvr = Math.max(...history.map((season) => season.ovrEnd));
  const title =
    mvps >= 2
      ? "리그를 지배한 슈퍼스타"
      : champions >= 2
        ? "우승을 부르는 선수"
        : totalWar >= 40
          ? "명예의 전당을 노리는 커리어"
          : totalWar >= 20 || starters >= 5
            ? "오래 믿고 쓴 주전"
            : starters >= 1
              ? "1군에 자리 잡은 선수"
              : "아직 이야기를 쓰는 중인 선수";
  const parts = [`${history.length}시즌`, `통산 WAR ${formatWar(totalWar)}`, `주전 ${starters}시즌`, `최고 OVR ${bestOvr}`];
  if (mvps > 0) parts.push(`MVP ${mvps}회`);
  if (champions > 0) parts.push(`우승 ${champions}회`);
  return { title, reason: parts.join(" · ") };
}

// ── 시즌 한 줄 평 (결산) ──

export function seasonVerdict(game: GameState, season: SeasonRecord): Verdict {
  const war = seasonWar(game, season);
  const awardNames = season.awards.flatMap((code) => findAward(code)?.name ?? []);
  const title = season.champion
    ? "우승으로 마무리한 시즌"
    : season.awards.some(isMvp)
      ? "MVP 시즌"
      : awardNames.length > 0
        ? `${awardNames[0]}을 받은 시즌`
        : season.gamesMissed >= 30
          ? "부상에 발목 잡힌 시즌"
          : season.level === "futures"
            ? "퓨처스에서 다진 시즌"
            : war >= 5
              ? "리그 정상급 시즌"
              : war >= 2
                ? "주전다운 시즌"
                : "아쉬움이 남은 시즌";
  const parts = [`WAR ${formatWar(war)}`];
  if (season.rank) parts.push(`팀 ${season.rank}위`);
  if (season.gamesMissed > 0) parts.push(`${season.gamesMissed}경기 결장`);
  if (season.goal) {
    const goal = findGoal(season.goal);
    if (goal) parts.push(`목표 ${goalProgress(game, goal, season, season.level, season.teamCode).done ? "달성" : "미달성"}`);
  }
  return { title, reason: parts.join(" · ") };
}

// ── 시즌 목표 ──

export type GoalProgress = { goal: SeasonGoal; target: number; valueText: string; targetText: string; ratio: number; done: boolean; note: string };

export { goalTarget };

export function goalProgress(_game: GameState, goal: SeasonGoal, lines: SplitLines, level: SeasonRecord["level"], teamCode: string): GoalProgress {
  const target = goalTarget(goal, level, teamCode);
  const done = goalMet(goal, lines, level, teamCode);
  const batting = regularBatting(lines);
  const pitching = regularPitching(lines);
  if (goal.stat === "avg" || goal.stat === "era") {
    const min = goalMinimum(goal, level);
    const played = goal.stat === "avg" ? batting.pa : pitching.outs;
    const value = goal.stat === "avg" ? avg(batting) : era(pitching);
    const unit = goal.stat === "avg" ? "타석" : "아웃";
    return {
      goal,
      target,
      valueText: goal.stat === "avg" ? formatRate(value) : formatTwoDecimals(value),
      targetText: goal.stat === "avg" ? `${formatRate(target)} 이상` : `${formatTwoDecimals(target)} 이하`,
      ratio: min > 0 ? Math.min(1, played / min) : 1,
      done,
      note: done ? "달성했어요" : `${unit} ${played}/${min} 채워야 해요`,
    };
  }
  const value = goal.stat === "wins" || goal.stat === "so" || goal.stat === "saves" || goal.stat === "holds" ? pitching[goal.stat] : batting[goal.stat];
  return { goal, target, valueText: String(value), targetText: String(target), ratio: Math.min(1, value / target), done, note: done ? "달성했어요" : `${target - value} 남았어요` };
}

// 이번 시즌 목표의 진행도. 목표를 고르지 않았으면 null
export function currentGoal(game: GameState): GoalProgress | null {
  const goal = game.season.goal ? findGoal(game.season.goal) : undefined;
  return goal ? goalProgress(game, goal, game.season, game.level, game.teamCode) : null;
}

// ── 감독의 평가 ──

// 능력치(OVR과 리그 수준의 차이)와 최근 기록(이번 시즌, 없으면 지난 시즌 WAR)으로 짧게 평가한다. 출전을 약속하지 않는다
export function managerNote(game: GameState): string {
  const league = leagueOf(game.teamCode);
  const diff = game.ovr - leagueOvr(league, game.level);
  const level =
    diff >= 10 ? "이 리그에서 손꼽히는 실력이야." : diff >= 3 ? "리그 평균보다 확실히 앞서 있어." : diff >= -2 ? "딱 리그 평균 수준이야." : "아직 이 리그 수준을 따라가는 중이야.";
  const current = regularBatting(game.season).games + regularPitching(game.season).games > 0;
  const last = game.history[game.history.length - 1];
  const source = current ? game.season : last;
  let recent = "";
  if (source) {
    const war = seasonWar(game, source);
    const when = current ? "이번 시즌" : "지난 시즌";
    recent = war >= 4 ? ` ${when} WAR ${formatWar(war)}, 팀의 기둥이다.` : war >= 1.5 ? ` ${when} WAR ${formatWar(war)}, 제 몫은 하고 있어.` : ` ${when} WAR ${formatWar(war)}, 기록으로 더 보여 줘야 해.`;
  }
  const futures = game.level === "futures" ? ` 1군 기준은 OVR ${FIRST_TEAM_OVR + LEAGUE_RULES[league].ovrBonus}이야.` : "";
  return `${level}${recent}${futures}`;
}

// ── 후반기 추격판 (올스타 브레이크) ──

export type ChaseLine = { name: string; mine: string; pace: string; rival: string; ahead: boolean; qualified: boolean };

const COUNTING = new Set(["hr", "rbi", "sb", "hits", "wins", "so", "saves", "holds"]);

// 전반기 기록으로 타이틀 경쟁을 본다. 경쟁자 기록은 시즌 결산 판정과 같은 값(시즌 끝 1위 기록)이다.
// 쌓는 기록은 지금 페이스로 시즌 끝을 어림하고, 비율 기록은 지금 값 그대로 비교한다
export function chaseBoard(game: GameState): ChaseLine[] {
  if (game.level !== "first_team" || isHighSchool(game)) return [];
  const played = game.season.team.wins + game.season.team.losses;
  if (played === 0) return [];
  const scale = (GAMES_PER_HALF * 2) / played;
  const record: SeasonRecord = {
    ...game.season,
    seasonNo: game.seasonNo,
    year: game.year,
    age: game.age,
    teamCode: game.teamCode,
    level: game.level,
    ovrEnd: game.ovr,
    rank: null,
    salary: 0,
    awards: [],
  };
  return awardRaces(record, game).map((race) => {
    const stat = race.award.race?.stat ?? "";
    const pace = COUNTING.has(stat) ? Math.round(race.mine * scale) : race.mine;
    const format = (value: number) => (stat === "avg" || stat === "ops" ? formatRate(value) : stat === "era" || stat === "defense" ? formatTwoDecimals(value) : String(value));
    const ahead = stat === "era" ? pace <= race.rival : pace >= race.rival;
    return { name: race.award.name, mine: format(race.mine), pace: format(pace), rival: format(race.rival), ahead, qualified: race.qualified };
  });
}

// ── 시즌 사건 기록지 ──

export type LogEntry = { order: number; when: string; text: string; tone: "normal" | "special" | "danger" };

const HUB_ORDER = { preseason: 0, allstar: GAMES_PER_HALF + 0.5 } as Record<string, number>;

// 이번 시즌의 부상·이벤트 선택·강화 결과·기록 달성을 시간 순서로 모은다. 팝업을 닫은 뒤에도 볼 수 있게 한다
export function seasonLog(game: GameState): LogEntry[] {
  const entries: LogEntry[] = [];
  const allStar = game.season.allStar;
  if (allStar && allStar.selection !== "none") entries.push({ order: GAMES_PER_HALF + 0.5, when: "올스타 브레이크", text: `올스타 ${allStar.selection === "starter" ? "선발" : "추천 선수"} 선정 · ${allStar.status === "played" ? "출전" : allStar.status === "declined" ? "참가 사양" : allStar.status === "injured" ? "부상으로 불참" : "참가 결정 전"}`, tone: "special" });
  if (game.season.tradeRequested) entries.push({ order: 1000, when: "시즌 결산", text: "같은 리그에 트레이드 요청", tone: "normal" });
  const goal = currentGoal(game);
  if (goal) entries.push({ order: 0, when: "스프링캠프", text: `시즌 목표: ${goal.goal.label} ${goal.targetText}`, tone: "normal" });
  for (const attempt of game.potentialLog.filter((item) => item.seasonNo === game.seasonNo)) {
    const how = attempt.method === "money" ? "자금" : "쿠폰";
    const result = attempt.success ? `성공 (${attempt.levelBefore}→${attempt.levelBefore + 1}단계, 잠재력 최대 ${attempt.capBefore}→${attempt.capAfter})` : `실패 (${attempt.levelBefore}단계 그대로)`;
    entries.push({
      order: HUB_ORDER[attempt.phase] ?? 0,
      when: attempt.phase === "allstar" ? "올스타 브레이크" : "스프링캠프",
      text: `${how} 강화 ${Math.round(attempt.chance * 100)}% 도전 ${result}`,
      tone: attempt.success ? "special" : "normal",
    });
  }
  for (const record of game.season.events) {
    const content = findEvent(record.code);
    const option = content?.options[record.option];
    if (!content || !option) continue;
    const result = option.chance === undefined ? "" : record.success ? " · 성공" : " · 실패";
    entries.push({ order: record.gameNumber, when: `${record.gameNumber}경기 뒤`, text: `${content.title}: ${option.label}${result}`, tone: "normal" });
  }
  for (const injury of game.season.injuries) {
    entries.push({ order: injury.gameNumber, when: `${injury.gameNumber}번째 경기`, text: `부상: ${findInjuryName(injury.code)} (${injury.games}경기 결장)`, tone: "danger" });
  }
  // 경기 번호는 세이브에 없어서 기록 달성은 "시즌 중"으로 끝에 둔다
  const order = 999;
  for (const text of reachedThisSeason(game)) entries.push({ order, when: "시즌 중", text, tone: "special" });
  if (goal?.done) entries.push({ order, when: "시즌 중", text: `시즌 목표 달성: ${goal.goal.label} ${goal.valueText}`, tone: "special" });
  return entries.sort((a, b) => a.order - b.order);
}

// 이번 시즌에 처음 기록하거나 넘은 통산 이정표
function reachedThisSeason(game: GameState): string[] {
  if (!playingSeason(game)) return [];
  const batter = game.player.playerType === "batter";
  const before: Record<string, number | null | undefined> = batter ? sumBattingLines(game.history.map(regularBatting)) : sumPitchingLines(game.history.map(regularPitching));
  const now: Record<string, number | null | undefined> = batter ? regularBatting(game.season) : regularPitching(game.season);
  const texts: string[] = [];
  const firsts = batter ? [["hits", "프로 첫 안타"], ["hr", "프로 첫 홈런"]] : [["wins", "프로 첫 승"], ["saves", "프로 첫 세이브"]];
  for (const [key, text] of firsts) if ((before[key] ?? 0) === 0 && (now[key] ?? 0) > 0) texts.push(text);
  for (const mark of (batter ? BATTER_MARKS : PITCHER_MARKS) as { key: string; label: string; steps: number[] }[]) {
    const from = before[mark.key] ?? 0;
    const to = from + (now[mark.key] ?? 0);
    for (const step of mark.steps) if (from < step && to >= step) texts.push(`통산 ${step}${mark.label}`);
  }
  return texts;
}

// ── 진행 팝업의 중요 장면 ──

export type KeyMoment = { gameNumber: number; text: string };

// 경기를 하나씩 보여 주는 동안 짧게 띄울 장면: 프로 첫 기록, 부상 복귀, 통산 이정표, 시리즈를 끝낸 경기.
// 이미 정해진 경기 기록만 읽는다 (다시 계산하지 않는다)
export function keyMoments(log: GameLogEntry[], before: GameState): KeyMoment[] {
  const batter = before.player.playerType === "batter";
  const pastSeasons = before.seasonNo > before.history.length ? [...before.history, before.season] : before.history;
  const totals: Record<string, number | null | undefined> = batter ? sumBattingLines(pastSeasons.map(regularBatting)) : sumPitchingLines(pastSeasons.map(regularPitching));
  const marks = (batter ? BATTER_MARKS : PITCHER_MARKS) as { key: string; label: string; steps: number[] }[];
  const firsts: [string, string][] = batter ? [["hits", "프로 첫 안타"], ["hr", "프로 첫 홈런"]] : [["wins", "프로 첫 승"], ["saves", "프로 첫 세이브"]];
  const moments: KeyMoment[] = [];
  let wasOut = false;
  for (const entry of log) {
    if (wasOut && !entry.missed) moments.push({ gameNumber: entry.gameNumber, text: "부상 복귀" });
    wasOut = entry.missed;
    const line: Record<string, number | null | undefined> | undefined = entry.split === "postseason" ? undefined : batter ? entry.batting : entry.pitching;
    if (line) {
      for (const [key, text] of firsts) if ((totals[key] ?? 0) === 0 && (line[key] ?? 0) > 0) moments.push({ gameNumber: entry.gameNumber, text });
      for (const mark of marks) {
        const from = totals[mark.key] ?? 0;
        const to = from + (line[mark.key] ?? 0);
        for (const step of mark.steps) if (from < step && to >= step) moments.push({ gameNumber: entry.gameNumber, text: `통산 ${step}${mark.label}` });
      }
      for (const key of Object.keys(line)) totals[key] = (totals[key] ?? 0) + (line[key] ?? 0);
    }
    if (entry.series?.finished && entry.series.wins > entry.series.losses) {
      const stage = POSTSEASON_STAGE_LABELS[entry.series.stage];
      moments.push({ gameNumber: entry.gameNumber, text: isFinalStage(entry.series.stage) ? "우승 확정" : `${stage} 통과` });
    }
  }
  return moments;
}
