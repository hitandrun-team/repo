import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { CONFERENCE_LABELS, FUTURES_GROUPS, FUTURES_GROUP_LABELS, JAPAN_GROUP_LABELS, KBO_FUTURES_TEAMS, USA_TEAMS, conferenceOf, leagueOf, type Conference, type JapanGroup } from "@/content/teams";
import { gamesBehind, isFuturesStandings, postseasonCut, rankGroup, sortStandings, winPct, type GameState, type Standing } from "@/engine";
import { formatRate } from "@/lib/stats";
import modal from "./modal.module.css";

type TableProps = { rows: Standing[]; game: GameState; title?: string };

function Table({ rows: group, game, title }: TableProps) {
  if (group.length === 0) return null;
  const rows = sortStandings(group);
  const isFirstTeam = game.level === "first_team";
  const cut = postseasonCut(rows[0].teamCode, game.season.standings);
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
  if (standings.some((row) => row.group)) {
    const farm = standings.some((row) => row.group?.startsWith("farm_"));
    const groups: JapanGroup[] = farm ? ["farm_east", "farm_central", "farm_west"] : ["CL", "PL"];
    return <>
      {groups.map((group) => <Table key={group} rows={standings.filter((row) => row.group === group)} game={game} title={JAPAN_GROUP_LABELS[group]} />)}
      <p className={modal.note}>{farm ? "일본 2군은 2026년 기준 동부 5팀·중부 5팀·서부 4팀 편성이에요." : "각 리그 상위 3팀이 클라이맥스 시리즈를 거쳐 일본시리즈에 진출해요."}</p>
    </>;
  }
  if (leagueOf(game.teamCode) === "NPB") return <>
    <Table rows={standings} game={game} title="이전 편성 · 진행 중 시즌 기록 유지" />
    <p className={modal.note}>다음 시즌부터 1군은 센트럴·퍼시픽 각 6팀, 2군은 동부·중부·서부 14팀으로 시작해요.</p>
  </>;
  if (isFuturesStandings(standings)) return <>
    {(["north", "south"] as const).map((group) => <Table key={group} rows={standings.filter((row) => FUTURES_GROUPS[group].includes(row.teamCode))} game={game} title={FUTURES_GROUP_LABELS[group]} />)}
    <p className={modal.note}>북부·남부 각 6팀 편성이에요. 상무는 퓨처스 전용 구단이며 입대·복무는 준비 중이에요.</p>
  </>;
  if (game.level === "futures" && leagueOf(game.teamCode) === "KBO" && standings.length === 10) return <>
    <Table rows={standings} game={game} title="이전 편성 · 진행 중 시즌 기록 유지" />
    <details className={modal.note}><summary>다음 시즌 퓨처스 편성 보기</summary>
      {(["north", "south"] as const).map((group) => <div key={group}><p>{FUTURES_GROUP_LABELS[group]}</p><ul>{KBO_FUTURES_TEAMS.filter((team) => FUTURES_GROUPS[group].includes(team.code)).map((team) => <li key={team.code}><TeamName code={team.code} level="futures" /></li>)}</ul></div>)}
      <p>이미 진행한 시즌의 승패를 보존하고 다음 시즌부터 12팀 편성으로 시작해요.</p>
    </details>
  </>;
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
