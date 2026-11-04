// 경기별 기록에서 진행 화면에 보여 줄 사건을 뽑는다. 문구는 content/commentary.ts에 있다.

import { COMMENTARY, fillCommentary } from "@/content/commentary";
import { findInjuryName } from "@/content/injuries";
import type { GameLogEntry, GameState } from "@/engine";

export type HighlightTone = "normal" | "special" | "danger";

export type Highlight = { gameNumber: number; text: string; tone: HighlightTone };

// 연승·연패, 연속 안타는 이 간격마다 한 번 보여 준다
const STREAK_STEP = 5;
const FIRST_HIT_STREAK = 10;

function isStreakMilestone(count: number, first: number): boolean {
  return count >= first && count % STREAK_STEP === 0;
}

// before는 이 경기들을 치르기 전의 상태다. 후반기에도 시즌 누적 숫자를 이어 가려고 쓴다
export function buildHighlights(log: GameLogEntry[], before: GameState): Highlight[] {
  const highlights: Highlight[] = [];
  const add = (gameNumber: number, tone: HighlightTone, template: string, values: Record<string, string | number> = {}) =>
    highlights.push({ gameNumber, tone, text: fillCommentary(template, values) });

  let homeRuns = before.season.batting?.first_half?.hr ?? 0;
  let wins = before.season.pitching?.first_half?.wins ?? 0;
  let saves = before.season.pitching?.first_half?.saves ?? 0;
  let postseasonHomeRuns = 0;
  let hitStreak = 0;
  let teamStreak = 0;
  let inPostseason = false;
  let wasOut = false;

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

    if (game.injury) {
      add(gameNumber, "danger", COMMENTARY.injury, { name: findInjuryName(game.injury.code), count: game.injury.games });
    }
  }
  return highlights;
}
