import Link from "next/link";
import { useState } from "react";
import { RETIRE_REASON_LABELS } from "@/content/labels";
import { TeamName } from "@/components/TeamName";
import { FORCED_RETIREMENT_AGE, GAMES_PER_HALF, canRetire, isHighSchool, nextTeam, type Action, type GameState } from "@/engine";
import styles from "@/components/game.module.css";
import { RetireConfirmModal } from "./RetireConfirmModal";
import { plannedCount, planWarnings, type TrainingPlan } from "./trainingPlan";
import { UnusedTrainingModal } from "./UnusedTrainingModal";

type Props = {
  game: GameState;
  onAct: (action: Action) => void;
  plan: TrainingPlan;
  onPlanConfirm: () => void;
  onPlanClear: () => void;
};

function schoolAdvanceLabel(game: GameState): string {
  if (game.phase === "preseason") return "봄 대회 치르기 (황금사자기·청룡기)";
  if (game.phase === "allstar") return "가을 대회 치르기 (대통령배·봉황대기)";
  return "프로 입단하기";
}

function advanceLabel(game: GameState): string {
  if (isHighSchool(game)) return schoolAdvanceLabel(game);
  switch (game.phase) {
    case "preseason":
      return `전반기 ${GAMES_PER_HALF}경기 치르기`;
    case "allstar":
      return `후반기 ${GAMES_PER_HALF}경기 치르기`;
    case "wrap_up":
      return game.age + 1 >= FORCED_RETIREMENT_AGE ? "은퇴하기 (만 45세)" : "다음 시즌 시작";
    default:
      return "다음 단계";
  }
}

// 남은 훈련권. 담은 만큼은 빈 칸(점선)으로, 아직 남은 것은 채운 칸으로 보여 준다
function Tokens({ label, total, used, special = false }: { label: string; total: number; used: number; special?: boolean }) {
  const left = total - used;
  return (
    <span className={styles.tokenRow} aria-label={`${label} ${total}개 중 ${left}개 남음`}>
      <span className={styles.tokenLabel}>{label}</span>
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={`${styles.token} ${special ? styles.tokenSpecial : ""} ${index < left ? "" : styles.tokenUsed}`} aria-hidden="true" />
      ))}
      <span className={styles.tokenCount}>{left}</span>
    </span>
  );
}

export function PhaseActions({ game, onAct, plan, onPlanConfirm, onPlanClear }: Props) {
  // 훈련을 남기고 진행하려 할 때 띄우는 확인 팝업
  const [confirming, setConfirming] = useState(false);
  // 자진 은퇴 확인 팝업
  const [retiring, setRetiring] = useState(false);

  if (game.careerStatus === "retired") {
    return (
      <section className={styles.notice}>
        <strong>커리어 종료</strong>
        <p>
          {game.retireReason ? RETIRE_REASON_LABELS[game.retireReason] : "은퇴"} · 만 {game.age}세 ·{" "}
          {game.history.length}시즌
        </p>
        <div className={styles.actions}>
          <Link href="/career" className={styles.primaryLink}>
            커리어 요약 보기
          </Link>
        </div>
      </section>
    );
  }

  if (game.pendingDecision === "retirement") {
    return (
      <section className={styles.decision}>
        <strong>은퇴 권고</strong>
        <p>만 {game.age}세 시즌이 끝났어요. 구단이 은퇴를 권했어요. 계속 뛰면 노쇠 폭이 커져요.</p>
        {/* 어느 쪽도 부추기지 않도록 두 선택지를 같은 강도로 둔다 */}
        <div className={styles.actions}>
          <button type="button" onClick={() => onAct({ type: "retirement_decision", retire: true })}>
            은퇴한다
          </button>
          <button type="button" onClick={() => onAct({ type: "retirement_decision", retire: false })}>
            더 뛸 수 있다
          </button>
        </div>
      </section>
    );
  }

  const isHub = game.phase === "preseason" || game.phase === "allstar";
  const movingTo = nextTeam(game);
  const planned = plannedCount(plan, "normal") + plannedCount(plan, "special");
  const warnings = planWarnings(game, plan);
  const unused = isHub ? game.trainingsLeft + game.specialTrainingsLeft : 0;
  // 시즌 결산에서는 권고가 없어도 스스로 은퇴할 수 있다. 만 45세 강제 은퇴 시즌에는 진행 버튼이 곧 은퇴다
  const mayRetire = canRetire(game) && game.age + 1 < FORCED_RETIREMENT_AGE;

  function advance() {
    if (unused > 0) setConfirming(true);
    else onAct({ type: "advance" });
  }

  return (
    <section className={styles.actionBar}>
      {movingTo && (
        <p className={styles.hint}>
          다음 시즌부터 <strong><TeamName code={movingTo} withLeague /></strong> 소속이에요.
        </p>
      )}
      {isHub && (
        <div className={styles.tokens}>
          <Tokens label="훈련권" total={game.trainingsLeft} used={plannedCount(plan, "normal")} />
          {game.phase === "allstar" && (
            <Tokens label="특별 훈련권" special total={game.specialTrainingsLeft} used={plannedCount(plan, "special")} />
          )}
        </div>
      )}
      {planned > 0 ? (
        <>
          {warnings.length > 0 && (
            <ul className={styles.trainWarn}>
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={onPlanConfirm}>
              훈련 시작 · {planned}회
            </button>
            <button type="button" onClick={onPlanClear}>
              다시 고르기
            </button>
          </div>
        </>
      ) : (
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={advance}>
            {advanceLabel(game)}
          </button>
          {mayRetire && (
            <button type="button" className={styles.quiet} onClick={() => setRetiring(true)}>
              여기서 은퇴하기
            </button>
          )}
        </div>
      )}
      {retiring && (
        <RetireConfirmModal
          age={game.age}
          seasons={game.history.length}
          onClose={() => setRetiring(false)}
          onRetire={() => {
            setRetiring(false);
            onAct({ type: "retire" });
          }}
        />
      )}
      {confirming && (
        <UnusedTrainingModal
          normal={game.trainingsLeft}
          special={game.specialTrainingsLeft}
          onClose={() => setConfirming(false)}
          onProceed={() => {
            setConfirming(false);
            onAct({ type: "advance" });
          }}
        />
      )}
    </section>
  );
}
