import { TeamName } from "@/components/TeamName";
import { TOURNAMENT_ROUNDS, findSchoolAward, findTournament, tournamentResultLabel } from "@/content/highSchool";
import type { DraftPick, GameState, PlayerType, TournamentRecord } from "@/engine";
import { avg, era, formatInnings, formatRate, formatSalary, formatTwoDecimals } from "@/lib/stats";
import styles from "./game.module.css";
import school from "./school.module.css";

// 대회 하나의 내 기록을 한 줄로 줄인다
export function tournamentLine(record: Pick<TournamentRecord, "batting" | "pitching">, playerType: PlayerType): string {
  if (playerType === "batter") {
    const line = record.batting;
    if (!line) return "출전 없음";
    return `${line.ab}타수 ${line.hits}안타 · 타율 ${formatRate(avg(line))} · ${line.hr}홈런 ${line.rbi}타점`;
  }
  const line = record.pitching;
  if (!line || line.games === 0) return "등판 없음";
  return `${line.games}경기 ${formatInnings(line.outs)}이닝 · 평균자책점 ${formatTwoDecimals(era(line))} · ${line.so}탈삼진`;
}

type ResultsProps = { records: TournamentRecord[]; playerType: PlayerType };

// 고3 대회 성적표. 우승한 대회는 브론즈로 강조하고, 탈락한 대회는 어느 학교에 졌는지 적는다
export function TournamentResults({ records, playerType }: ResultsProps) {
  return (
    <ul className={school.results}>
      {records.map((record) => {
        const champion = record.wins >= TOURNAMENT_ROUNDS.length;
        const lostTo = champion ? null : record.opponents[record.opponents.length - 1];
        return (
          <li key={record.code} className={champion ? school.champion : undefined}>
            <div className={school.head}>
              <strong>{findTournament(record.code)?.name}</strong>
              <span className={school.result}>{tournamentResultLabel(record.wins)}</span>
              {lostTo && (
                <small>
                  <TeamName code={lostTo} />에 패
                </small>
              )}
            </div>
            <p className={school.line}>{tournamentLine(record, playerType)}</p>
            {record.awards.length > 0 && (
              <p className={school.awards}>{record.awards.map((code) => findSchoolAward(code)?.name ?? code).join(" · ")}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// "1라운드 3순위 (전체 3번)"
export function pickLabel(pick: DraftPick): string {
  return `${pick.round}라운드 ${pick.pick}순위 (전체 ${pick.overall}번)`;
}

export function DraftLine({ pick }: { pick: DraftPick }) {
  return (
    <p className={school.draft}>
      <strong>{pickLabel(pick)}</strong> · <TeamName code={pick.teamCode} /> 지명 · 계약금 {formatSalary(pick.bonus)}
    </p>
  );
}

// 커리어 화면과 기록 탭의 고교 시절. 고3 시즌 없이 시작한 커리어에는 없다
export function HighSchoolHistory({ game }: { game: GameState }) {
  const record = game.highSchool;
  if (!record || record.tournaments.length === 0) return null;
  const titles = record.tournaments.filter((item) => item.wins >= TOURNAMENT_ROUNDS.length).length;

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>
        고교 시절 · <TeamName code={record.school} />
        {titles > 0 && <span className={school.titleBadge}>전국 대회 우승 {titles}회</span>}
      </h2>
      <TournamentResults records={record.tournaments} playerType={game.player.playerType} />
      {record.draft && <DraftLine pick={record.draft} />}
    </section>
  );
}
