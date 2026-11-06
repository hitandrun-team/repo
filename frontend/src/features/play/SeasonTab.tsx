import { StatCards } from "@/components/StatCards";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { LEVEL_LABELS } from "@/content/labels";
import { rankStatus, type GameState } from "@/engine";
import { regularBatting, regularPitching } from "@/lib/stats";
import { PostseasonBracket } from "./PostseasonBracket";
import { StandingsTable } from "./StandingsTable";

// 시즌 탭: 지금 시즌의 팀 순위와 개인 기록
export function SeasonTab({ game }: { game: GameState }) {
  const { team, standings, batting, pitching } = game.season;
  const isBatter = game.player.playerType === "batter";
  const started = team.wins + team.losses > 0;
  const { rank } = rankStatus(standings, game.teamCode, game.level);
  const regularBattingLine = regularBatting(game.season);
  const regularPitchingLine = regularPitching(game.season);
  const played = isBatter ? regularBattingLine.games : regularPitchingLine.games;
  const inPostseason = isBatter ? batting?.postseason : pitching?.postseason;

  return (
    <>
      <section className={styles.card}>
        <h2 className={styles.sectionTitle}>
          {game.year}년 {LEVEL_LABELS[game.level]} 순위표
        </h2>
        <p className={styles.meta}>
          <TeamName code={game.teamCode} withLeague /> · {started ? `${team.wins}승 ${team.losses}패 · ${rank}위` : "개막 전"}
        </p>
        <StandingsTable game={game} />
      </section>

      <section className={styles.card}>
        <h2 className={styles.sectionTitle}>{game.year}년 개인 기록</h2>
        {played > 0 ? (
          <StatCards batting={isBatter ? regularBattingLine : undefined} pitching={isBatter ? undefined : regularPitchingLine} />
        ) : (
          <p className={styles.hint}>아직 이번 시즌 기록이 없어요.</p>
        )}
        {inPostseason && (
          <>
            <h3 className={styles.sectionTitle}>포스트시즌</h3>
            <StatCards batting={batting?.postseason} pitching={pitching?.postseason} />
          </>
        )}
      </section>

      {game.season.bracket.length > 0 && (
        <section className={styles.card}>
          <h2 className={styles.sectionTitle}>{game.year}년 포스트시즌 대진표</h2>
          <PostseasonBracket bracket={game.season.bracket} teamCode={game.teamCode} />
        </section>
      )}
    </>
  );
}
