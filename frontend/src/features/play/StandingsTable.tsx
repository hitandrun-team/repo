import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { POSTSEASON } from "@/content/tuning";
import { gamesBehind, sortStandings, winPct, type GameState, type Standing } from "@/engine";
import { formatRate } from "@/lib/stats";
import modal from "./modal.module.css";

// 지금 시즌의 리그 순위표. 결산 팝업과 시즌 탭이 함께 쓴다
export function StandingsTable({ game }: { game: GameState }) {
  const rows = sortStandings(game.season.standings);
  const isFirstTeam = game.level === "first_team";
  const rankOfRow = (row: Standing) => 1 + rows.filter((other) => winPct(other) > winPct(row)).length;

  return (
    <div className={`${styles.tableWrap} ${modal.standings}`}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>순위</th>
            <th className={modal.teamName}>구단</th>
            <th>승</th>
            <th>패</th>
            <th>승률</th>
            <th>승차</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const mine = row.teamCode === game.teamCode;
            const cut = isFirstTeam && index === POSTSEASON.teams - 1;
            const behind = gamesBehind(rows[0], row);
            return (
              <tr key={row.teamCode} className={`${mine ? styles.rowCurrent : ""} ${cut ? modal.cutLine : ""}`}>
                <th scope="row">{rankOfRow(row)}</th>
                <td className={modal.teamName}>
                  <TeamName code={row.teamCode} />
                </td>
                <td>{row.wins}</td>
                <td>{row.losses}</td>
                <td>{formatRate(winPct(row))}</td>
                <td>{behind > 0 ? behind : "-"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
