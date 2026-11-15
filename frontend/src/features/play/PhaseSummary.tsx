import { DraftLine, TournamentResults } from "@/components/SchoolRecords";
import { StatCards } from "@/components/StatCards";
import styles from "@/components/game.module.css";
import { findAward } from "@/content/awards";
import { isHighSchool, rankStatus, type GameState } from "@/engine";
import { postseasonLabel } from "@/lib/postseason";
import { formatSalary, regularBatting, regularPitching } from "@/lib/stats";
import { schoolCountry } from "@/content/teams";

type Props = { game: GameState; onOpenSummary: () => void };

// 고3 시즌: 여름 훈련에는 봄 대회, 드래프트 단계에는 대회 전체와 지명 결과
function SchoolSummary({ game, onOpenSummary }: Props) {
  const record = game.highSchool;
  if (!record || record.tournaments.length === 0) return null;
  const draft = game.phase === "wrap_up" ? record.draft : null;

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>{draft ? "고3 시즌 결산" : schoolCountry(game.player.school)==="JP" ? "봄 고시엔 결과" : "봄 대회 결과"}</h2>
      <TournamentResults records={record.tournaments} playerType={game.player.playerType} />
      {draft && (
        <>
          <DraftLine pick={draft} />
          <div className={styles.actions}>
            <button type="button" onClick={onOpenSummary}>
              드래프트 결과 다시 보기
            </button>
          </div>
        </>
      )}
    </section>
  );
}

// 방금 끝난 구간의 결과. 올스타 브레이크에는 전반기, 결산에는 시즌 전체를 보여 준다
export function PhaseSummary({ game, onOpenSummary }: Props) {
  if (game.season.service === "active") return <section className={styles.card}><h2 className={styles.sectionTitle}>{game.year}년 현역 복무{game.phase === "wrap_up" ? " 완료" : ""}</h2><p>프로 경기 기록과 연봉 정산 없이 복무 기간을 보내요. 2시즌을 마치면 원소속 구단으로 복귀해요.</p></section>;
  const isBatter = game.player.playerType === "batter";
  const overview = isBatter ? ["경기", "타율", "안타", "홈런", "타점", "WAR"] : ["경기", "승", "패", "이닝", "평균자책점", "탈삼진", "WAR"];
  if (isHighSchool(game)) return <SchoolSummary game={game} onOpenSummary={onOpenSummary} />;

  if (game.phase === "allstar") {
    const { team, batting, pitching, gamesMissed, standings } = game.season;
    const { rank } = rankStatus(standings, game.teamCode, game.level);
    return (
      <section className={styles.card}>
        <h2 className={styles.sectionTitle}>전반기 결과</h2>
        <p className={styles.meta}>
          팀 성적 {team.wins}승 {team.losses}패 · {rank}위{gamesMissed > 0 && ` · 부상으로 ${gamesMissed}경기 결장`}
        </p>
        <StatCards batting={batting?.first_half} pitching={pitching?.first_half} position={game.player.position} only={overview} />
      </section>
    );
  }

  const record = game.history[game.history.length - 1];
  if (game.phase !== "wrap_up" || !record) return null;

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>{record.year}년 시즌 결산</h2>
      <p className={styles.meta}>
        팀 성적 {record.team.wins}승 {record.team.losses}패{record.rank && ` · ${record.rank}위`}
        {record.level === "first_team" && ` · ${record.postseason ? postseasonLabel(record) : "가을야구 탈락"}`}
        {record.gamesMissed > 0 && ` · 부상으로 ${record.gamesMissed}경기 결장`}
      </p>
      <StatCards
        position={game.player.position}
        only={overview}
        batting={isBatter ? regularBatting(record) : undefined}
        pitching={isBatter ? undefined : regularPitching(record)}
      />
      {record.postseason && (
        <>
          <h3 className={styles.sectionTitle}>포스트시즌</h3>
          <StatCards batting={record.batting?.postseason} pitching={record.pitching?.postseason} />
        </>
      )}
      {record.awards.length > 0 && (
        <div className={styles.badges}>
          {record.awards.map((code) => (
            <span key={code} className={styles.badgeSpecial}>
              {findAward(code)?.name ?? code}
            </span>
          ))}
        </div>
      )}
      <p className={styles.money}>연봉 정산 {formatSalary(record.salary)}</p>
      {game.careerStatus === "active" && (
        <div className={styles.actions}>
          <button type="button" onClick={onOpenSummary}>
            결산 다시 보기
          </button>
        </div>
      )}
    </section>
  );
}
