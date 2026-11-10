import Image from "next/image";
import styles from "@/components/game.module.css";
import { findTeam } from "@/content/teams";
import type { GameState } from "@/engine";
import { careerJourney, yearsLabel, type Milestone } from "@/lib/careerJourney";
import css from "./journey.module.css";

// 상과 우승은 트로피, 데뷔·이적·통산 기록은 기록지 다이아몬드로 표시한다
function MilestoneIcon({ kind }: { kind: Milestone["kind"] }) {
  if (kind === "award") {
    return (
      <svg className={css.trophy} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M5 2.5h6v3.5a3 3 0 0 1-6 0z" />
        <path d="M5 4H2.75v.75A2.25 2.25 0 0 0 5 7M11 4h2.25v.75A2.25 2.25 0 0 1 11 7" />
        <path d="M8 9v3M5.5 13.5h5" />
      </svg>
    );
  }
  return <span className={css.mark} aria-hidden="true" />;
}

// 커리어 이정표: 뛴 구단마다 한 칸. 고교부터 은퇴까지 시간 순서로 내려간다
export function CareerJourney({ game }: { game: GameState }) {
  const stints = careerJourney(game);
  if (stints.length === 0) return null;

  return (
    <section className={styles.card} aria-labelledby="journey-title">
      <h2 id="journey-title" className={styles.sectionTitle}>
        커리어 이정표
      </h2>
      <ol className={css.journey}>
        {stints.map((stint) => {
          const team = findTeam(stint.teamCode)?.name ?? stint.teamCode;
          return (
            <li key={`${stint.teamCode}-${stint.firstYear}`} className={css.stint}>
              <p className={css.years}>{stint.firstYear === stint.lastYear ? stint.firstYear : `${stint.firstYear}–${stint.lastYear}`}</p>
              <h3 className={css.team}>
                <Image src={`/teams/${stint.teamCode}.png`} alt="" width={28} height={28} unoptimized className={css.emblem} />
                {team}
              </h3>
              <p className={css.meta}>{stint.meta}</p>
              <dl className={css.stats}>
                {stint.stats.map(([label, value]) => (
                  <div key={label}>
                    <dd>{value}</dd>
                    <dt>{label}</dt>
                  </div>
                ))}
              </dl>
              {stint.milestones.length > 0 && (
                <ul className={css.milestones}>
                  {stint.milestones.map((milestone) => (
                    <li key={`${milestone.kind}-${milestone.text}`} className={milestone.kind === "award" ? css.award : css.record}>
                      <MilestoneIcon kind={milestone.kind} />
                      <span className={css.text}>
                        {milestone.text}
                        {milestone.years.length > 1 && <span className={css.times}> ×{milestone.years.length}</span>}
                      </span>
                      <span className={css.when}>{yearsLabel(milestone.years)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
