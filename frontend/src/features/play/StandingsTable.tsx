import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { CONFERENCE_LABELS, USA_TEAMS, conferenceOf, type Conference } from "@/content/teams";
import { gamesBehind, postseasonCut, rankGroup, sortStandings, winPct, type GameState, type Standing } from "@/engine";
import { formatRate } from "@/lib/stats";
import modal from "./modal.module.css";

type TableProps = { rows: Standing[]; game: GameState; title?: string };

function Table({ rows: group, game, title }: TableProps) {
  const rows = sortStandings(group);
  const isFirstTeam = game.level === "first_team";
  const cut = postseasonCut(rows[0].teamCode);
  const rankOfRow = (row: Standing) => 1 + rows.filter((other) => winPct(other) > winPct(row)).length;

  return (
    <div className={`${styles.tableWrap} ${modal.standings}`}>
      {title && <p className={modal.standingsTitle}>{title}</p>}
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
            const isCut = isFirstTeam && index === cut - 1;
            const behind = gamesBehind(rows[0], row);
            return (
              <tr key={row.teamCode} className={`${mine ? styles.rowCurrent : ""} ${isCut ? modal.cutLine : ""}`}>
                <th scope="row">{rankOfRow(row)}</th>
                <td className={modal.teamName}>
                  <TeamName code={row.teamCode} level={game.level} />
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

// 지금 시즌의 리그 순위표. 결산 팝업과 시즌 탭이 함께 쓴다. 미국 리그는 두 리그를 따로 보여 준다
export function StandingsTable({ game }: { game: GameState }) {
  const { standings } = game.season;
  if (!conferenceOf(game.teamCode)) return <Table rows={standings} game={game} />;

  const conferences: Conference[] = ["AL", "NL"];
  return conferences.map((conference) => {
    const member = USA_TEAMS.find((team) => team.conference === conference);
    return (
      <Table
        key={conference}
        rows={member ? rankGroup(standings, member.code) : []}
        game={game}
        title={CONFERENCE_LABELS[conference]}
      />
    );
  });
}
