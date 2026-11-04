import { LEVEL_LABELS } from "@/content/labels";
import { sumBattingLines, sumPitchingLines, type GameState, type Level, type SplitLines, type TeamRecord } from "@/engine";
import {
  avg,
  era,
  formatInnings,
  formatRate,
  formatSalary,
  formatTwoDecimals,
  obp,
  regularBatting,
  regularPitching,
  slg,
  whip,
} from "@/lib/stats";
import styles from "@/components/game.module.css";

type Row = SplitLines & {
  key: string;
  year: string;
  age: number | null;
  level: Level | null;
  ovr: number | null;
  team: TeamRecord | null;
  rank: number | null;
  postseason: boolean;
  salary: number | null;
  gamesMissed: number;
  current?: boolean;
};

function rowsOf(game: GameState): Row[] {
  const rows: Row[] = game.history.map((season) => ({
    ...season,
    key: `s${season.seasonNo}`,
    year: `${season.year}`,
    ovr: season.ovrEnd,
  }));
  const inProgress = game.season.batting?.first_half ?? game.season.pitching?.first_half;
  if (inProgress && game.phase !== "wrap_up") {
    rows.push({
      ...game.season,
      key: "current",
      year: `${game.year} (진행 중)`,
      age: game.age,
      level: game.level,
      ovr: game.ovr,
      rank: null,
      salary: null,
      current: true,
    });
  }
  return rows;
}

// 정규시즌 기록만 보여 준다. 포스트시즌은 따로 누적한다 (GAME_RULES 7.4)
export function SeasonTable({ game }: { game: GameState }) {
  const rows = rowsOf(game);
  if (rows.length === 0) return null;

  const isBatter = game.player.playerType === "batter";
  // 통산 합계를 한 구간에 넣어 두면 시즌 줄과 같은 계산 함수를 그대로 쓸 수 있다
  const total: Row = {
    key: "total",
    year: "통산",
    age: null,
    level: null,
    ovr: null,
    team: null,
    rank: null,
    postseason: false,
    salary: null,
    gamesMissed: rows.reduce((sum, row) => sum + row.gamesMissed, 0),
    batting: { first_half: sumBattingLines(rows.map(regularBatting)) },
    pitching: { first_half: sumPitchingLines(rows.map(regularPitching)) },
  };

  return (
    <section className={styles.card}>
      <h3 className={styles.sectionTitle}>시즌 기록 (정규시즌)</h3>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>시즌</th>
              <th>나이</th>
              <th>소속</th>
              <th>OVR</th>
              <th>팀</th>
              <th>순위</th>
              <th>경기</th>
              <th>결장</th>
              {isBatter ? (
                <>
                  <th>타율</th>
                  <th>출루율</th>
                  <th>장타율</th>
                  <th>홈런</th>
                  <th>타점</th>
                  <th>도루</th>
                </>
              ) : (
                <>
                  <th>승</th>
                  <th>패</th>
                  <th>세이브</th>
                  <th>홀드</th>
                  <th>이닝</th>
                  <th>평균자책점</th>
                  <th>WHIP</th>
                  <th>탈삼진</th>
                </>
              )}
              <th>연봉</th>
            </tr>
          </thead>
          <tbody>
            {[...rows, total].map((row) => {
              const b = regularBatting(row);
              const p = regularPitching(row);
              return (
                <tr key={row.key} className={row.current ? styles.rowCurrent : row.key === "total" ? styles.rowTotal : undefined}>
                  <th scope="row">{row.year}</th>
                  <td>{row.age ?? ""}</td>
                  <td>{row.level ? LEVEL_LABELS[row.level] : ""}</td>
                  <td>{row.ovr ?? ""}</td>
                  <td>
                    {row.team ? `${row.team.wins}-${row.team.losses}` : ""}
                    {row.postseason && <span className={styles.ps}>PS</span>}
                  </td>
                  <td>{row.rank ? `${row.rank}위` : ""}</td>
                  <td>{isBatter ? b.games : p.games}</td>
                  <td>{row.gamesMissed}</td>
                  {isBatter ? (
                    <>
                      <td>{formatRate(avg(b))}</td>
                      <td>{formatRate(obp(b))}</td>
                      <td>{formatRate(slg(b))}</td>
                      <td>{b.hr}</td>
                      <td>{b.rbi}</td>
                      <td>{b.sb}</td>
                    </>
                  ) : (
                    <>
                      <td>{p.wins}</td>
                      <td>{p.losses}</td>
                      <td>{p.saves}</td>
                      <td>{p.holds}</td>
                      <td>{formatInnings(p.outs)}</td>
                      <td>{formatTwoDecimals(era(p))}</td>
                      <td>{formatTwoDecimals(whip(p))}</td>
                      <td>{p.so}</td>
                    </>
                  )}
                  <td>{row.salary === null ? "" : formatSalary(row.salary)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
