import { StatCards } from "@/components/StatCards";
import styles from "@/components/game.module.css";
import type { GameState } from "@/engine";
import { formatSalary, regularBatting, regularPitching } from "@/lib/stats";

// 방금 끝난 구간의 결과. 올스타 브레이크에는 전반기, 결산에는 시즌 전체를 보여 준다
export function PhaseSummary({ game }: { game: GameState }) {
  const isBatter = game.player.playerType === "batter";

  if (game.phase === "allstar") {
    const { team, batting, pitching, gamesMissed } = game.season;
    return (
      <section className={styles.card}>
        <h2 className={styles.sectionTitle}>전반기 결과</h2>
        <p className={styles.meta}>
          팀 성적 {team.wins}승 {team.losses}패{gamesMissed > 0 && ` · 부상으로 ${gamesMissed}경기 결장`}
        </p>
        <StatCards batting={batting?.first_half} pitching={pitching?.first_half} />
      </section>
    );
  }

  const record = game.history[game.history.length - 1];
  if (game.phase !== "wrap_up" || !record) return null;

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>{record.year}년 시즌 결산</h2>
      <p className={styles.meta}>
        팀 성적 {record.team.wins}승 {record.team.losses}패
        {record.level === "first_team" && (record.postseason ? " · 가을야구 진출" : " · 가을야구 탈락")}
        {record.gamesMissed > 0 && ` · 부상으로 ${record.gamesMissed}경기 결장`}
      </p>
      <StatCards
        batting={isBatter ? regularBatting(record) : undefined}
        pitching={isBatter ? undefined : regularPitching(record)}
      />
      {record.postseason && (
        <>
          <h3 className={styles.sectionTitle}>포스트시즌</h3>
          <StatCards batting={record.batting?.postseason} pitching={record.pitching?.postseason} />
        </>
      )}
      <p className={styles.money}>연봉 정산 {formatSalary(record.salary)}</p>
    </section>
  );
}
