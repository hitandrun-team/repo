// 경기 화면 위쪽 단계 표시에 칠할 단계 (PhaseTimeline)

import { PHASES, type GameState, type Phase } from "@/engine";
import type { Playback } from "@/store/gameReducer";

// 화면에 보여 줄 단계. 경기를 치르면 엔진은 그 구간을 끝까지 돌려 다음 허브(여름 훈련, 신인 드래프트 등)에 먼저 가 있다.
// 진행 팝업이 경기를 하나씩 보여 주는 동안에는 지금 치르는 구간(봄 대회, 후반기 등)을 칠한다
export function shownPhase(game: GameState, playback: Playback | null): Phase {
  if (!playback) return game.phase;
  // 이벤트에서 멈춘 채 불러왔으면 기록이 비어 있고, 그때는 멈춘 구간에 있다
  return playback.log[0]?.split ?? playback.before.phase;
}

// 시즌이 얼마나 지났는지 (0~1). 스프링캠프는 0, 시즌 결산은 1. 홈의 기록지 카드와 진행 막대가 같이 쓴다
export function seasonProgress(phase: Phase): number {
  return PHASES.indexOf(phase) / (PHASES.length - 1);
}
