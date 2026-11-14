"use client";

import { useEffect, useRef } from "react";
import { StatCards } from "@/components/StatCards";
import styles from "@/components/game.module.css";
import { findAward } from "@/content/awards";
import { LEVEL_LABELS } from "@/content/labels";
import { TeamName } from "@/components/TeamName";
import { postseasonCut, sumBattingLines, sumPitchingLines, type GameState } from "@/engine";
import { battingTones, pitchingTones, rankTone } from "@/lib/highlights";
import { postseasonLabel } from "@/lib/postseason";
import { formatSalary, regularBatting, regularPitching } from "@/lib/stats";
import { PostseasonBracket } from "./PostseasonBracket";
import { StandingsTable } from "./StandingsTable";
import { TitleRaces } from "./TitleRaces";
import modal from "./modal.module.css";

const RANK_CLASSES = { accent: modal.rankAccent, special: modal.rankSpecial };

// 결산 기록 카드: 기본 기록에 WAR만 더한다 (수비율·호수비는 진행 팝업과 기록 탭에서 본다)
const BATTER_CARDS = ["경기", "타율", "출루율", "장타율", "OPS", "안타", "홈런", "타점", "득점", "도루", "WAR"];
const PITCHER_CARDS = ["경기", "승", "패", "세이브", "홀드", "이닝", "평균자책점", "WHIP", "탈삼진", "피홈런", "WAR"];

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
  // 정규시즌과 포스트시즌을 합친 이번 시즌 전체 기록
  const batting = sumBattingLines([regularBatting(record), record.batting?.postseason]);
  const pitching = sumPitchingLines([regularPitching(record), record.pitching?.postseason]);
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

        <h3 className={modal.subtitle}>{record.postseason ? "시즌 기록 (정규시즌 + 포스트시즌)" : "시즌 기록"}</h3>
        <StatCards
          batting={isBatter ? batting : undefined}
          pitching={isBatter ? undefined : pitching}
          position={game.player.position}
          only={isBatter ? BATTER_CARDS : PITCHER_CARDS}
          tones={isBatter ? battingTones(batting) : pitchingTones(pitching)}
        />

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

        {record.postseason && record.bracket.length > 0 && (
          <>
            <h3 className={modal.subtitle}>포스트시즌</h3>
            <PostseasonBracket bracket={record.bracket} teamCode={record.teamCode} />
          </>
        )}

        <h3 className={modal.subtitle}>{LEVEL_LABELS[record.level]} 순위표</h3>
        <StandingsTable game={game} />

        <p className={modal.money}>
          <span>연봉 {formatSalary(record.salary)}</span>
          {prize > 0 && <span>상금 {formatSalary(prize)}</span>}
          <span>보유 자금 {formatSalary(game.money)}</span>
        </p>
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
