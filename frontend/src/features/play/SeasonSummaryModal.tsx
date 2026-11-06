"use client";

import { useEffect, useRef } from "react";
import { StatCards } from "@/components/StatCards";
import styles from "@/components/game.module.css";
import { findAward } from "@/content/awards";
import { LEVEL_LABELS } from "@/content/labels";
import { TeamName } from "@/components/TeamName";
import { POSTSEASON } from "@/content/tuning";
import { gamesBehind, sortStandings, winPct, type GameState, type Standing } from "@/engine";
import { battingTones, pitchingTones, rankTone } from "@/lib/highlights";
import { formatRate, formatSalary, regularBatting, regularPitching } from "@/lib/stats";
import modal from "./modal.module.css";

const RANK_CLASSES = { accent: modal.rankAccent, special: modal.rankSpecial };

type Props = { game: GameState; onClose: () => void };

function StandingsTable({ game }: { game: GameState }) {
  const rows = sortStandings(game.season.standings);
  const isFirstTeam = game.level === "first_team";
  const rankOfRow = (row: Standing) => 1 + rows.filter((other) => winPct(other) > winPct(row)).length;

  return (
    <div className={styles.tableWrap}>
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

// 시즌이 끝나면 뜨는 결산 팝업. 순위, 기록, 수상, 연봉을 한곳에서 보여 준다 (GAME_RULES 2.3)
export function SeasonSummaryModal({ game, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const record = game.history[game.history.length - 1];

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  if (!record) return null;

  const isBatter = game.player.playerType === "batter";
  const batting = regularBatting(record);
  const pitching = regularPitching(record);
  const tone = record.rank ? rankTone(record.rank, record.level) : undefined;
  const awards = record.awards.flatMap((code) => findAward(code) ?? []);
  const prize = awards.reduce((sum, award) => sum + (award.effect.money ?? 0), 0);

  return (
    <dialog
      ref={dialog}
      className={`${modal.dialog} ${modal.summaryDialog}`}
      onClose={onClose}
      aria-labelledby="season-summary-title"
    >
      <div className={modal.summaryBody}>
        <p className={modal.overline}>
          <TeamName code={record.teamCode} withLeague /> · {LEVEL_LABELS[record.level]} · 만 {record.age}세 · OVR {record.ovrEnd}
        </p>
        <h2 id="season-summary-title" className={modal.title}>
          {record.year}년 시즌 결산
        </h2>

        <p className={`${modal.rank} ${tone ? RANK_CLASSES[tone] : ""}`}>
          <strong>{record.rank ? `${record.rank}위` : "순위 없음"}</strong>
          <span>
            {record.team.wins}승 {record.team.losses}패
          </span>
          {record.level === "first_team" && (
            <span className={modal.tag}>{record.postseason ? "가을야구 진출" : "가을야구 탈락"}</span>
          )}
        </p>

        <StatCards
          batting={isBatter ? batting : undefined}
          pitching={isBatter ? undefined : pitching}
          tones={isBatter ? battingTones(batting) : pitchingTones(pitching)}
        />

        {record.postseason && (
          <>
            <h3 className={modal.subtitle}>포스트시즌</h3>
            <StatCards batting={record.batting?.postseason} pitching={record.pitching?.postseason} />
          </>
        )}

        {awards.length > 0 && (
          <>
            <h3 className={modal.subtitle}>수상</h3>
            <ul className={modal.awards}>
              {awards.map((award) => (
                <li key={award.code}>
                  {award.name}
                  {award.effect.money && <span>상금 {formatSalary(award.effect.money)}</span>}
                </li>
              ))}
            </ul>
          </>
        )}

        <p className={modal.money}>
          <span>연봉 {formatSalary(record.salary)}</span>
          {prize > 0 && <span>상금 {formatSalary(prize)}</span>}
          <span>보유 자금 {formatSalary(game.money)}</span>
        </p>

        <h3 className={modal.subtitle}>{LEVEL_LABELS[record.level]} 순위표</h3>
        <StandingsTable game={game} />
      </div>

      <button type="button" className={`${styles.primary} ${modal.confirm}`} onClick={() => dialog.current?.close()} autoFocus>
        확인
      </button>
    </dialog>
  );
}
