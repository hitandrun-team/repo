import styles from "@/components/game.module.css";
import { PHASE_LABELS } from "@/content/labels";
import { PHASES, type GameState } from "@/engine";

// 시즌 여섯 단계 중 지금 어디인지 보여 준다 (GAME_RULES 2.1)
export function PhaseTimeline({ game }: { game: GameState }) {
  const current = PHASES.indexOf(game.phase);
  const retired = game.careerStatus === "retired";

  return (
    <ol className={styles.timeline} aria-label={`${game.year}년 시즌 진행`}>
      {PHASES.map((phase, index) => {
        const isCurrent = index === current && !retired;
        // 포스트시즌에 못 나갔으면 지나간 단계로 칠하지 않는다
        const skipped = phase === "postseason" && !game.season.postseason;
        const isDone = (index < current || retired) && !skipped;
        return (
          <li
            key={phase}
            className={isCurrent ? styles.stepCurrent : isDone ? styles.stepDone : styles.step}
            aria-current={isCurrent ? "step" : undefined}
          >
            {PHASE_LABELS[phase]}
          </li>
        );
      })}
    </ol>
  );
}
