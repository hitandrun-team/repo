"use client";

import { useEffect, useRef } from "react";
import { StatCards } from "@/components/StatCards";
import styles from "@/components/game.module.css";
import { findAward } from "@/content/awards";
import { LEVEL_LABELS } from "@/content/labels";
import { TeamName } from "@/components/TeamName";
import { postseasonCut, type GameState } from "@/engine";
import { battingTones, pitchingTones, rankTone } from "@/lib/highlights";
import { postseasonLabel } from "@/lib/postseason";
import { formatSalary, regularBatting, regularPitching } from "@/lib/stats";
import { PostseasonBracket } from "./PostseasonBracket";
import { StandingsTable } from "./StandingsTable";
import { TitleRaces } from "./TitleRaces";
import modal from "./modal.module.css";

const RANK_CLASSES = { accent: modal.rankAccent, special: modal.rankSpecial };

type Props = { game: GameState; onClose: () => void };

// 시즌이 끝나면 뜨는 결산 팝업. 순위, 기록, 수상, 연봉을 한곳에서 보여 준다 (GAME_RULES 2.3)
export function SeasonSummaryModal({ game, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const record = game.history[game.history.length - 1];

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    // 팝업은 처음 초점을 스크롤되는 기록 칸에 준다. 엔터로 바로 닫을 수 있게 확인 버튼으로 옮긴다
    confirm.current?.focus();
  }, []);

  if (!record) return null;

  const isBatter = game.player.playerType === "batter";
  const batting = regularBatting(record);
  const pitching = regularPitching(record);
  const tone = record.rank ? rankTone(record.rank, record.level, postseasonCut(record.teamCode)) : undefined;
  const awards = record.awards.flatMap((code) => findAward(code) ?? []);
  const prize = awards.reduce((sum, award) => sum + (award.effect.money ?? 0), 0);

  return (
    <dialog
      ref={dialog}
      className={`${modal.dialog} ${modal.summaryDialog} ${modal.seasonDialog}`}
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
            <span className={modal.tag}>{record.postseason ? postseasonLabel(record) : "가을야구 탈락"}</span>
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
            {record.bracket.length > 0 && <PostseasonBracket bracket={record.bracket} teamCode={record.teamCode} />}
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

        <TitleRaces game={game} record={record} />

        <p className={modal.money}>
          <span>연봉 {formatSalary(record.salary)}</span>
          {prize > 0 && <span>상금 {formatSalary(prize)}</span>}
          <span>보유 자금 {formatSalary(game.money)}</span>
        </p>

        <h3 className={modal.subtitle}>{LEVEL_LABELS[record.level]} 순위표</h3>
        <StandingsTable game={game} />
      </div>

      <button ref={confirm} type="button" className={`${styles.primary} ${modal.confirm}`} onClick={() => dialog.current?.close()}>
        확인
      </button>
      {/* 화면에서는 오른쪽 위에 뜬다. 처음 초점이 확인 버튼에 가도록 확인 버튼 뒤에 둔다 */}
      <button type="button" className={modal.close} onClick={() => dialog.current?.close()} aria-label="결산 닫기">
        ✕
      </button>
    </dialog>
  );
}
