import styles from "@/components/game.module.css";
import { schoolPhaseLabel } from "@/content/highSchool";
import { PHASE_LABELS } from "@/content/labels";
import { PHASES, isHighSchool, type GameState, type Phase } from "@/engine";

// 후반기와 포스트시즌은 이어서 치르므로 한 칸으로 보여 준다
const STEPS = PHASES.filter((phase) => phase !== "postseason");

function labelOf(phase: Phase, school: boolean, schoolCode: string): string {
  // 고3 시즌은 겨울 훈련 → 봄 대회 → 여름 훈련 → 가을 대회 → 신인 드래프트
  if (school) return schoolPhaseLabel(phase, schoolCode);
  return phase === "second_half" ? `${PHASE_LABELS.second_half}·${PHASE_LABELS.postseason}` : PHASE_LABELS[phase];
}

// 시즌 단계 가운데 지금 어디인지 보여 준다 (GAME_RULES 2.1)
export function PhaseTimeline({ game, phase = game.phase }: { game: GameState; phase?: Phase }) {
  // 진행 팝업은 시즌이 바뀌기 전 상태(고3 시즌 등)를 기준으로 보여 준다
  const school = isHighSchool(game);
  const current = STEPS.indexOf(phase === "postseason" ? "second_half" : phase);
  const retired = game.careerStatus === "retired";

  return (
    <ol className={styles.timeline} aria-label={school ? "고3 시즌 진행" : `${game.year}년 시즌 진행`}>
      {STEPS.map((phase, index) => {
        const isCurrent = index === current && !retired;
        const isDone = index < current || retired;
        return (
          <li
            key={phase}
            className={isCurrent ? styles.stepCurrent : isDone ? styles.stepDone : styles.step}
            aria-current={isCurrent ? "step" : undefined}
          >
            {labelOf(phase, school, game.player.school)}
          </li>
        );
      })}
    </ol>
  );
}
