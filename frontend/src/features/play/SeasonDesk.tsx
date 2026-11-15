import styles from "@/components/game.module.css";
import { GOALS } from "@/content/goals";
import { canChooseGoal, goalRole, isHighSchool, type Action, type GameState } from "@/engine";
import { goalBonus } from "@/engine/season/goals";
import { chaseBoard, currentGoal, goalTarget, managerNote } from "@/lib/story";
import { formatRate, formatSalary, formatTwoDecimals } from "@/lib/stats";
import story from "./story.module.css";

type Props = { game: GameState; onAct: (action: Action) => void };

// 홈의 시즌 책상: 시즌 목표(고르기·진행도), 감독 한마디, 올스타 브레이크의 후반기 추격판 (💬G36).
// 목표를 이루면 시즌 결산에서 구단주 인센티브를 받는다 (💬G38). 고르면 바꿀 수 없다
export function SeasonDesk({ game, onAct }: Props) {
  if (["active", "sangmu"].includes(game.military?.status ?? "") || isHighSchool(game) || game.careerStatus !== "active") return null;
  const choosing = canChooseGoal(game);
  const goal = currentGoal(game);
  const role = goalRole(game);
  const format = (stat: string, value: number) => (stat === "avg" ? formatRate(value) : stat === "era" ? formatTwoDecimals(value) : String(value));

  return (
    <section id="season-goals" className={styles.card}>
      <h2 className={styles.sectionTitle}>{game.year}년 시즌 목표</h2>
      {choosing && (
        <>
          <p className={styles.hint}>
            이번 시즌에 노릴 기록 하나를 골라요. 고르면 구단주와의 약속으로 고정돼서 바꿀 수 없어요. 정규시즌 기록만 세고, 시즌 결산에서 이뤘으면 보너스를 받아요.
          </p>
          <div className={story.goals}>
            {GOALS.filter((item) => item.role === role).sort((a, b) => Number(!!a.difficulty) - Number(!!b.difficulty)).map((item) => (
              <button key={item.code} type="button" onClick={() => onAct({ type: "choose_goal", goal: item.code })}>
                {item.difficulty && <small>도전 목표 · 높은 보상</small>}
                {item.label} {format(item.stat, goalTarget(item, game.level, game.teamCode))}
                {item.stat === "era" ? " 이하" : item.stat === "avg" ? " 이상" : "개"}
                <small>달성 보너스 {formatSalary(goalBonus(game, item))}</small>
                {item.min && <small>규정 {item.stat === "avg" ? "타석" : "아웃"} 기준 포함</small>}
              </button>
            ))}
          </div>
        </>
      )}
      {goal && (
        <div className={goal.done ? story.goalDone : undefined}>
          <p className={story.goalRow}>
            <strong>
              {goal.goal.difficulty ? "도전 목표 · " : ""}{goal.goal.label} {goal.valueText} / {goal.targetText}
            </strong>
            <span>
              {goal.done ? "달성 · 결산에서 지급" : goal.note} · 보너스 {formatSalary(game.season.goalBonus ?? 0)}
            </span>
          </p>
          <div className={story.goalTrack} role="progressbar" aria-label="시즌 목표 진행" aria-valuenow={Math.round(goal.ratio * 100)} aria-valuemin={0} aria-valuemax={100}>
            <span className={story.goalFill} style={{ width: `${goal.ratio * 100}%` }} />
          </div>
        </div>
      )}
      {!choosing && !goal && <p className={styles.hint}>이번 시즌은 목표 없이 뛰고 있어요. 다음 스프링캠프에서 고를 수 있어요.</p>}

      <p className={story.manager}>
        <strong>감독 한마디</strong>
        {managerNote(game)}
      </p>


    </section>
  );
}

// 훈련 아래에서 시즌 목표와 별도로 살펴보는 타이틀 경쟁
export function ChaseBoard({ game }: { game: GameState }) {
  if (["active", "sangmu"].includes(game.military?.status ?? "") || isHighSchool(game) || game.careerStatus !== "active" || game.phase !== "allstar") return null;
  const chase = chaseBoard(game);
  if (chase.length === 0) return null;
  return (
    <section className={styles.card}>
      {chase.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>후반기 추격판</h2>
          <p className={styles.hint}>1위 기록은 시즌 결산 판정과 같은 경쟁자 기록이에요. 쌓는 기록은 지금 페이스로 시즌 끝을 어림해요.</p>
          <ul className={story.chase}>
            {chase.map((line) => (
              <li key={line.name} className={line.ahead ? story.ahead : undefined}>
                <strong>{line.name}</strong>
                <span>
                  <span>지금 {line.mine}</span> · <span>페이스 {line.pace}</span> · <span>1위 {line.rival}</span>
                </span>
                {/* 규정 타석·이닝은 시즌 끝에 판정하므로 전반기에는 페이스만 비교한다 */}
                <em>{line.ahead ? "앞섬" : "추격 중"}</em>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
