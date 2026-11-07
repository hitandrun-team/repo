import styles from "@/components/game.module.css";
import { PHASE_LABELS } from "@/content/labels";
import { PHASES, type GameState, type Phase } from "@/engine";

// 후반기와 포스트시즌은 이어서 치르므로 한 칸으로 보여 준다
const STEPS = PHASES.filter((phase) => phase !== "postseason");

function labelOf(phase: Phase): string {
  return phase === "second_half" ? `${PHASE_LABELS.second_half}·${PHASE_LABELS.postseason}` : PHASE_LABELS[phase];
}

// 시즌 단계 가운데 지금 어디인지 보여 준다 (GAME_RULES 2.1)
export function PhaseTimeline({ game }: { game: GameState }) {
  const current = STEPS.indexOf(game.phase === "postseason" ? "second_half" : game.phase);
  const retired = game.careerStatus === "retired";

  return (
    <ol className={styles.timeline} aria-label={`${game.year}년 시즌 진행`}>
      {STEPS.map((phase, index) => {
        const isCurrent = index === current && !retired;
        const isDone = index < current || retired;
        return (
          <li
            key={phase}
            className={isCurrent ? styles.stepCurrent : isDone ? styles.stepDone : styles.step}
            aria-current={isCurrent ? "step" : undefined}
          >
            {labelOf(phase)}
          </li>
        );
      })}
    </ol>
  );
}
