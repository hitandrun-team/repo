import { DraftLine, TournamentResults } from "@/components/SchoolRecords";
import { StatCards } from "@/components/StatCards";
import { AllStarRecord } from "@/components/AllStarRecord";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { levelLabel } from "@/content/labels";
import { isHighSchool, rankStatus, type GameState } from "@/engine";
import { regularBatting, regularPitching } from "@/lib/stats";
import { seasonLog } from "@/lib/story";
import story from "./story.module.css";
import { PostseasonBracket } from "./PostseasonBracket";
import { StandingsTable } from "./StandingsTable";
import { schoolCountry } from "@/content/teams";

// 고3 시즌의 시즌 탭: 지금까지 치른 대회 성적
function SchoolSeason({ game }: { game: GameState }) {
  const record = game.highSchool;
  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>고3 전국 대회</h2>
      <p className={styles.meta}>
          <TeamName code={game.teamCode} /> · {schoolCountry(game.player.school)==="JP" ? "봄 센바쓰와 여름 고시엔을 치러요" : "봄에 황금사자기·청룡기, 가을에 대통령배·봉황대기를 치러요"}
      </p>
      {record && record.tournaments.length > 0 ? (
        <TournamentResults records={record.tournaments} playerType={game.player.playerType} />
      ) : (
        <p className={styles.hint}>겨울 훈련을 마치면 봄 대회가 열려요.</p>
      )}
      {record?.draft && <DraftLine pick={record.draft} />}
    </section>
  );
}

// 시즌 사건 기록지: 팝업을 닫은 뒤에도 이번 시즌의 부상·이벤트·강화·기록 달성을 볼 수 있다
function SeasonLog({ game }: { game: GameState }) {
  const entries = seasonLog(game);
  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>{game.year}년 사건 기록지</h2>
      {entries.length === 0 ? (
        <p className={styles.hint}>아직 적힌 일이 없어요.</p>
      ) : (
        <ul className={story.log}>
          {entries.map((entry, index) => (
            <li key={`${entry.order}-${index}`} className={entry.tone === "normal" ? undefined : story[entry.tone]}>
              <time>{entry.when}</time>
              <span>{entry.text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// 시즌 탭: 지금 시즌의 팀 순위와 개인 기록
export function SeasonTab({ game }: { game: GameState }) {
  if (isHighSchool(game)) return <SchoolSeason game={game} />;
  if (game.season.service === "active") return <section className={styles.card}><h2 className={styles.sectionTitle}>{game.year}년 현역 복무</h2><p>현역 복무로 프로 경기에 출전하지 않아요. 경기 기록과 프로 연봉은 없어요.</p></section>;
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
          {game.year}년 {levelLabel(game.level, game.teamCode)} 순위표
        </h2>
        <p className={styles.meta}>
          <TeamName code={game.teamCode} withLeague level={isHighSchool(game) ? undefined : game.level} /> · {started ? `${team.wins}승 ${team.losses}패 · ${rank}위` : "개막 전"}
        </p>
        <StandingsTable game={game} />
      </section>

      <section className={styles.card}>
        <h2 className={styles.sectionTitle}>{game.year}년 개인 기록</h2>
        {played > 0 ? (
          <StatCards batting={isBatter ? regularBattingLine : undefined} pitching={isBatter ? undefined : regularPitchingLine} position={game.player.position} />
        ) : (
          <p className={styles.hint}>아직 이번 시즌 기록이 없어요.</p>
        )}
        {isBatter && <p className={styles.hint}>수비 능력이 높을수록 실책이 줄고 호수비가 늘어요. 수비 기회는 포지션과 출전 수에 따라 달라져요.</p>}
        <AllStarRecord record={game.season.allStar} />
        {inPostseason && (
          <>
            <h3 className={styles.sectionTitle}>포스트시즌</h3>
            <StatCards batting={batting?.postseason} pitching={pitching?.postseason} />
          </>
        )}
      </section>

      <SeasonLog game={game} />

      {game.season.bracket.length > 0 && (
        <section className={styles.card}>
          <h2 className={styles.sectionTitle}>{game.year}년 포스트시즌 대진표</h2>
          <PostseasonBracket bracket={game.season.bracket} teamCode={game.teamCode} />
        </section>
      )}
    </>
  );
}
