"use client";

import { EmptyCareer } from "@/components/EmptyCareer";
import { StatCards } from "@/components/StatCards";
import styles from "@/components/game.module.css";
import { findAward } from "@/content/awards";
import { findInjuryName } from "@/content/injuries";
import { POSITION_LABELS, RETIRE_REASON_LABELS } from "@/content/labels";
import { findTeam } from "@/content/teams";
import { sumBattingLines, sumPitchingLines, type GameState } from "@/engine";
import { formatSalary, regularBatting, regularPitching } from "@/lib/stats";
import { useGame } from "@/store/GameProvider";
import { SeasonTable } from "./SeasonTable";

function Totals({ game }: { game: GameState }) {
  const { history } = game;
  const isBatter = game.player.playerType === "batter";
  const postseasons = history.filter((season) => season.postseason).length;
  const injuries = history.reduce((sum, season) => sum + season.injuries.length, 0);
  const missed = history.reduce((sum, season) => sum + season.gamesMissed, 0);
  const earnings = history.reduce((sum, season) => sum + season.salary, 0);
  const bestOvr = Math.max(...history.map((season) => season.ovrEnd));
  const awards = history.reduce((sum, season) => sum + season.awards.length, 0);

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>통산 기록 (정규시즌)</h2>
      <StatCards
        batting={isBatter ? sumBattingLines(history.map(regularBatting)) : undefined}
        pitching={isBatter ? undefined : sumPitchingLines(history.map(regularPitching))}
      />
      {postseasons > 0 && (
        <>
          <h3 className={styles.sectionTitle}>통산 포스트시즌 ({postseasons}회 진출)</h3>
          <StatCards
            batting={isBatter ? sumBattingLines(history.map((season) => season.batting?.postseason)) : undefined}
            pitching={isBatter ? undefined : sumPitchingLines(history.map((season) => season.pitching?.postseason))}
          />
        </>
      )}
      <p className={styles.money}>
        {history.length}시즌 · 최고 OVR {bestOvr} · 통산 연봉 {formatSalary(earnings)} · 수상 {awards}회 · 부상 {injuries}회,{" "}
        {missed}경기 결장
      </p>
    </section>
  );
}

// 같은 상은 묶어서 몇 번, 어느 해에 받았는지 보여 준다
function AwardHistory({ game }: { game: GameState }) {
  const years = new Map<string, number[]>();
  for (const season of game.history) {
    for (const code of season.awards) {
      const name = findAward(code)?.name ?? code;
      years.set(name, [...(years.get(name) ?? []), season.year]);
    }
  }
  if (years.size === 0) return null;

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>수상 이력</h2>
      <ul className={styles.awards}>
        {[...years].map(([name, list]) => (
          <li key={name}>
            <strong>
              {name} {list.length}회
            </strong>
            <span>{list.join(", ")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function InjuryHistory({ game }: { game: GameState }) {
  const rows = game.history.flatMap((season) => season.injuries.map((injury) => ({ year: season.year, injury })));
  if (rows.length === 0) return null;

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>부상 이력</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>시즌</th>
              <th>부상</th>
              <th>경기</th>
              <th>결장</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ year, injury }) => (
              <tr key={`${year}-${injury.gameNumber}`}>
                <th scope="row">{year}</th>
                <td>{findInjuryName(injury.code)}</td>
                <td>{injury.gameNumber}번째</td>
                <td>
                  {injury.games}경기{injury.seasonEnding && " (시즌 아웃)"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function CareerScreen() {
  const { store } = useGame();
  const { game } = store;

  if (!store.ready) return null;
  if (!game) return <EmptyCareer />;

  return (
    <>
      <section className={styles.card}>
        <div className={styles.identity}>
          <p className={styles.overline}>
            {game.retireReason ? `${RETIRE_REASON_LABELS[game.retireReason]} · 만 ${game.age}세` : `현역 · 만 ${game.age}세`}
          </p>
          <h1 className={styles.playerName}>{game.player.name}</h1>
          <p className={styles.meta}>
            {POSITION_LABELS[game.player.position]} · {findTeam(game.teamCode)?.name} · {findTeam(game.player.school)?.name} 출신
          </p>
        </div>
      </section>

      {game.history.length > 0 ? (
        <Totals game={game} />
      ) : (
        <p className={styles.hint}>첫 시즌이 끝나면 통산 기록이 쌓여요.</p>
      )}
      <SeasonTable game={game} />
      <AwardHistory game={game} />
      <InjuryHistory game={game} />
    </>
  );
}
