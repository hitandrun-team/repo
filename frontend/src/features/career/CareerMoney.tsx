import styles from "@/components/game.module.css";
import { findTeam } from "@/content/teams";
import type { GameState } from "@/engine";
import { careerMoney, type CareerMoney as Money } from "@/lib/careerMoney";
import { formatSalary } from "@/lib/stats";
import css from "./journey.module.css";

// 그래프 크기 (SVG 좌표)
const WIDTH = 640;
const HEIGHT = 160;
const GAP = 3;

// 몸값 흐름: 시즌마다 연봉을 막대로. 최고 몸값 시즌만 강조색으로 칠한다
function SalaryChart({ money }: { money: Money }) {
  const { points, peak } = money;
  const top = Math.max(1, ...points.map((point) => point.salary));
  const barWidth = WIDTH / points.length;
  return (
    <figure className={css.chart}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" role="img" aria-label="시즌별 연봉 막대그래프">
        <line x1="0" y1={HEIGHT - 0.5} x2={WIDTH} y2={HEIGHT - 0.5} className={css.axis} />
        {points.map((point, index) => {
          const height = Math.max(2, (point.salary / top) * (HEIGHT - 8));
          return (
            <rect
              key={point.year}
              x={index * barWidth + GAP / 2}
              y={HEIGHT - height}
              width={Math.max(1, barWidth - GAP)}
              height={height}
              className={point === peak ? css.barPeak : css.bar}
            >
              <title>
                {point.year}년 · {findTeam(point.teamCode)?.name} · {formatSalary(point.salary)}
              </title>
            </rect>
          );
        })}
      </svg>
      <figcaption className={css.chartAxis}>
        <span>{points[0]?.year}</span>
        <span>{points[points.length - 1]?.year}</span>
      </figcaption>
    </figure>
  );
}

// 몸값: 흐름 그래프, 최고 몸값, 통산 수입, 은퇴 가치(현역이면 지금까지의 가치)
export function CareerMoney({ game }: { game: GameState }) {
  if (game.history.length === 0) return null;
  const money = careerMoney(game);
  const retired = game.careerStatus === "retired";
  return (
    <section className={styles.card} aria-labelledby="money-title">
      <h2 id="money-title" className={styles.sectionTitle}>
        몸값
      </h2>
      <dl className={css.moneyTiles}>
        <div>
          <dt>최고 몸값</dt>
          <dd>{money.peak ? formatSalary(money.peak.salary) : "–"}</dd>
          {money.peak && (
            <span>
              {money.peak.year}년 · {findTeam(money.peak.teamCode)?.name}
            </span>
          )}
        </div>
        <div>
          <dt>통산 수입</dt>
          <dd>{formatSalary(money.income)}</dd>
          <span>
            연봉 {formatSalary(money.salaryTotal)} · 상금 {formatSalary(money.prizeTotal)}
            {money.signingBonus > 0 && ` · 계약금 ${formatSalary(money.signingBonus)}`}
            {money.incentiveTotal > 0 && ` · 목표 보너스 ${formatSalary(money.incentiveTotal)}`}
          </span>
        </div>
        <div className={css.valueTile}>
          <dt>{retired ? "은퇴 가치" : "지금까지의 가치"}</dt>
          <dd>{formatSalary(money.value)}</dd>
          <span>{money.parts.filter((part) => part.amount > 0).map((part) => part.label).join(" + ")}</span>
        </div>
      </dl>
      <h3 className={css.chartTitle}>몸값 흐름</h3>
      <SalaryChart money={money} />
    </section>
  );
}
