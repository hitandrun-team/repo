import { HighSchoolHistory } from "@/components/SchoolRecords";
import styles from "@/components/game.module.css";
import type { GameState } from "@/engine";
import { AwardHistory, ContractHistory, InjuryHistory, Totals } from "@/features/career/CareerScreen";
import { SeasonTable } from "@/features/career/SeasonTable";
import { postseasonLabel } from "@/lib/postseason";
import tabs from "./tabs.module.css";

// 기록 탭: 우승, 수상 같은 커리어 기록
export function RecordsTab({ game }: { game: GameState }) {
  const { history } = game;
  if (history.length === 0) {
    return (
      <>
        <section className={styles.card}>
          <h2 className={styles.sectionTitle}>기록</h2>
          <p className={styles.hint}>프로 첫 시즌이 끝나면 기록이 쌓여요.</p>
        </section>
        <HighSchoolHistory game={game} />
      </>
    );
  }

  const championYears = history.filter((season) => season.champion).map((season) => season.year);
  const firstPlaces = history.filter((season) => season.level === "first_team" && season.rank === 1).length;
  const postseasonSeasons = history.filter((season) => season.postseason);
  const postseasons = postseasonSeasons.length;
  const awards = history.reduce((sum, season) => sum + season.awards.length, 0);
  const bestOvr = Math.max(...history.map((season) => season.ovrEnd));

  return (
    <>
      <section className={styles.card}>
        <h2 className={styles.sectionTitle}>커리어 기록</h2>
        <ul className={tabs.counts}>
          <li className={tabs.gold}>
            <strong>{championYears.length}</strong>우승
          </li>
          <li>
            <strong>{firstPlaces}</strong>정규시즌 1위
          </li>
          <li>
            <strong>{postseasons}</strong>가을야구
          </li>
          <li className={tabs.gold}>
            <strong>{awards}</strong>수상
          </li>
          <li>
            <strong>{history.length}</strong>시즌
          </li>
          <li>
            <strong>{bestOvr}</strong>최고 OVR
          </li>
        </ul>
        {championYears.length > 0 && <p className={styles.meta}>우승한 해: {championYears.join(", ")}</p>}
      </section>
      {postseasonSeasons.length > 0 && (
        <section className={styles.card}>
          <h2 className={styles.sectionTitle}>포스트시즌 성적</h2>
          <ul className={styles.awards}>
            {postseasonSeasons.map((season) => (
              <li key={season.year}>
                <strong>{postseasonLabel(season)}</strong>
                <span>{season.year}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <AwardHistory game={game} />
      <SeasonTable game={game} />
      <Totals game={game} />
      <ContractHistory game={game} />
      <InjuryHistory game={game} />
      <HighSchoolHistory game={game} />
    </>
  );
}
