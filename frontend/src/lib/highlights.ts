// 경기별 기록에서 진행 화면에 보여 줄 사건과 강조할 기록을 고른다. 문구는 content/commentary.ts에 있다.

import { COMMENTARY, fillCommentary } from "@/content/commentary";
import { findEvent } from "@/content/events";
import { findInjuryName } from "@/content/injuries";
import { POSTSEASON_STAGE_LABELS } from "@/content/labels";
import { POSTSEASON, STAT_GOALS, STAT_GOAL_MINIMUMS } from "@/content/tuning";
import { isFinalStage, type BattingLine, type GameLogEntry, type GameState, type Level, type PitchingLine } from "@/engine";
import { describeEffect } from "./effects";
import { avg, era, regularBatting, regularPitching } from "./stats";

export type HighlightTone = "normal" | "special" | "danger";

// 기록과 순위의 강조 단계. accent는 청록, special은 브론즈로 보인다
export type StatTone = "accent" | "special";

export type Highlight = { gameNumber: number; text: string; tone: HighlightTone };

// 연승·연패, 연속 안타는 이 간격마다 한 번 보여 준다
const STREAK_STEP = 5;
const FIRST_HIT_STREAK = 10;
// 시즌 초반에는 순위가 크게 흔들려서 이 경기 뒤부터 1위 소식을 보여 준다
const FIRST_PLACE_FROM = 20;

function isStreakMilestone(count: number, first: number): boolean {
  return count >= first && count % STREAK_STEP === 0;
}

// before는 이 경기들을 치르기 전의 상태다. 후반기에도 시즌 누적 숫자를 이어 가려고 쓴다
export function buildHighlights(log: GameLogEntry[], before: GameState): Highlight[] {
  const highlights: Highlight[] = [];
  const add = (gameNumber: number, tone: HighlightTone, template: string, values: Record<string, string | number> = {}) =>
    highlights.push({ gameNumber, tone, text: fillCommentary(template, values) });

  let homeRuns = regularBatting(before.season).hr;
  let wins = regularPitching(before.season).wins;
  let saves = regularPitching(before.season).saves;
  let postseasonHomeRuns = 0;
  let hitStreak = 0;
  let teamStreak = 0;
  let inPostseason = false;
  let wasOut = false;
  let reachedFirst = false;

  for (const game of log) {
    const { gameNumber, batting, pitching } = game;

    if (game.split === "postseason" && !inPostseason) {
      inPostseason = true;
      add(gameNumber, "special", COMMENTARY.postseasonStart);
    }
    if (wasOut && !game.missed) add(gameNumber, "normal", COMMENTARY.comeback);
    wasOut = game.missed;

    if (batting) {
      if (batting.hr > 0) {
        if (inPostseason) {
          postseasonHomeRuns += batting.hr;
          add(gameNumber, "special", COMMENTARY.postseasonHomeRun, { count: postseasonHomeRuns });
        } else {
          homeRuns += batting.hr;
          if (batting.hr >= 2) add(gameNumber, "special", COMMENTARY.multiHomeRun, { count: batting.hr, total: homeRuns });
          else add(gameNumber, "normal", COMMENTARY.homeRun, { count: homeRuns });
        }
      }
      if (batting.hits >= 3) add(gameNumber, "normal", COMMENTARY.bigHits, { count: batting.hits });
      if (batting.rbi >= 4) add(gameNumber, "special", COMMENTARY.bigRbi, { count: batting.rbi });

      hitStreak = batting.hits > 0 ? hitStreak + 1 : 0;
      if (batting.hits > 0 && isStreakMilestone(hitStreak, FIRST_HIT_STREAK)) {
        add(gameNumber, "special", COMMENTARY.hitStreak, { count: hitStreak });
      }
    }

    if (pitching) {
      if (pitching.wins > 0) {
        if (inPostseason) add(gameNumber, "special", COMMENTARY.postseasonWin);
        else add(gameNumber, "normal", COMMENTARY.win, { count: (wins += pitching.wins) });
      }
      if (pitching.saves > 0 && !inPostseason) add(gameNumber, "normal", COMMENTARY.save, { count: (saves += pitching.saves) });
      if (pitching.gs > 0 && pitching.outs >= 21 && pitching.runsAllowed === 0) {
        add(gameNumber, "special", COMMENTARY.scoreless, { innings: Math.floor(pitching.outs / 3) });
      }
      if (pitching.so >= 10) add(gameNumber, "special", COMMENTARY.strikeouts, { count: pitching.so });
    }

    if (!inPostseason) {
      const sameWay = game.teamWon === teamStreak > 0;
      teamStreak = sameWay && teamStreak !== 0 ? teamStreak + (game.teamWon ? 1 : -1) : game.teamWon ? 1 : -1;
      if (isStreakMilestone(Math.abs(teamStreak), STREAK_STEP)) {
        const template = teamStreak > 0 ? COMMENTARY.teamWinStreak : COMMENTARY.teamLoseStreak;
        add(gameNumber, "normal", template, { count: Math.abs(teamStreak) });
      }
    }

    if (!inPostseason && !reachedFirst && game.rank?.rank === 1 && gameNumber >= FIRST_PLACE_FROM) {
      reachedFirst = true;
      add(gameNumber, "special", COMMENTARY.firstPlace);
    }

    if (game.injury) {
      add(gameNumber, "danger", COMMENTARY.injury, { name: findInjuryName(game.injury.code), count: game.injury.games });
    }

    // 시리즈 결과는 그 경기의 마지막에 온다
    if (game.series?.finished) {
      const stage = POSTSEASON_STAGE_LABELS[game.series.stage];
      const won = game.series.wins > game.series.losses;
      if (won) add(gameNumber, "special", isFinalStage(game.series.stage) ? COMMENTARY.champion : COMMENTARY.seriesWon, { stage });
      else add(gameNumber, "danger", COMMENTARY.seriesLost, { stage });
    }
  }
  return highlights;
}

// 이번 진행에서 답한 이벤트의 결과
export function buildEventHighlights(game: GameState, before: GameState): Highlight[] {
  // 시즌이 바뀌면 이벤트 목록이 새로 시작한다
  const answered = game.seasonNo === before.seasonNo ? before.season.events.length : 0;
  return game.season.events.slice(answered).flatMap((record) => {
    const content = findEvent(record.code);
    const option = content?.options[record.option];
    if (!content || !option) return [];
    const outcome = record.success ? option.success : (option.failure ?? option.success);
    const effect = describeEffect(outcome.effect, game.player);
    return [
      {
        gameNumber: record.gameNumber,
        text: `${outcome.text}${effect && ` (${effect})`}`,
        tone: record.success ? "special" : "danger",
      } satisfies Highlight,
    ];
  });
}

function toneFor(label: string, value: number | null): StatTone | undefined {
  const goal = STAT_GOALS[label];
  if (!goal || value === null) return undefined;
  const reached = (target: number) => (goal.lowerIsBetter ? value <= target : value >= target);
  if (reached(goal.great)) return "special";
  return reached(goal.good) ? "accent" : undefined;
}

// 기준을 넘은 기록 카드의 강조 단계. 카드 이름으로 찾는다
export function battingTones(line: BattingLine): Record<string, StatTone | undefined> {
  return {
    타율: line.ab >= STAT_GOAL_MINIMUMS.ab ? toneFor("타율", avg(line)) : undefined,
    안타: toneFor("안타", line.hits),
    홈런: toneFor("홈런", line.hr),
    타점: toneFor("타점", line.rbi),
    도루: toneFor("도루", line.sb),
  };
}

export function pitchingTones(line: PitchingLine): Record<string, StatTone | undefined> {
  return {
    승: toneFor("승", line.wins),
    평균자책점: line.outs >= STAT_GOAL_MINIMUMS.outs ? toneFor("평균자책점", era(line)) : undefined,
    탈삼진: toneFor("탈삼진", line.so),
    세이브: toneFor("세이브", line.saves),
    홀드: toneFor("홀드", line.holds),
  };
}

// 1위는 브론즈, 가을야구권은 청록으로 보여 준다. 퓨처스에는 가을야구가 없다
export function rankTone(rank: number, level: Level, cut: number = POSTSEASON.teams): StatTone | undefined {
  if (rank === 1) return "special";
  return level === "first_team" && rank <= cut ? "accent" : undefined;
}
