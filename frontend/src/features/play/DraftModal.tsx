"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { TournamentResults, pickLabel } from "@/components/SchoolRecords";
import styles from "@/components/game.module.css";
import { findTeam } from "@/content/teams";
import { DRAFT, FIRST_TEAM_OVR } from "@/content/tuning";
import type { GameState } from "@/engine";
import { formatSalary } from "@/lib/stats";
import modal from "./modal.module.css";

type Props = { game: GameState; onClose: () => void };

// 고3 가을 대회가 끝나면 뜨는 신인 드래프트 결과. 뽑힌 구단 카드가 돌며 들어온다
export function DraftModal({ game, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const record = game.highSchool;
  const pick = record?.draft;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  if (!record || !pick) return null;
  const firstTeam = pick.overall <= DRAFT.firstTeamPicks || game.ovr >= FIRST_TEAM_OVR;

  return (
    <dialog
      ref={dialog}
      className={`${modal.dialog} ${modal.summaryDialog}`}
      onClose={onClose}
      aria-labelledby="draft-title"
    >
      <div className={modal.summaryBody}>
        <p className={modal.overline}>{game.year + 1} 신인 드래프트</p>
        <h2 id="draft-title" className={modal.title}>
          {findTeam(pick.teamCode)?.name}의 지명을 받았어요
        </h2>

        <div className={modal.draftCard}>
          <Image src={`/teams/${pick.teamCode}.png`} alt="" width={72} height={72} unoptimized loading="eager" className={modal.draftEmblem} />
          <strong>{pickLabel(pick)}</strong>
          <span>올해 {pick.rank}위 팀이에요. 드래프트는 순위가 낮은 팀부터 뽑아요.</span>
          <div className={modal.draftTags}>
            <span className={firstTeam ? modal.resultGood : modal.resultNeutral}>{firstTeam ? "1군에서 시작" : "퓨처스에서 시작"}</span>
            <span className={modal.resultGood}>계약금 {formatSalary(pick.bonus)}</span>
          </div>
        </div>

        <h3 className={modal.subtitle}>고3 대회 성적</h3>
        <TournamentResults records={record.tournaments} playerType={game.player.playerType} />
        <p className={modal.note}>지명 순위는 OVR, 대회 성적(우승·개인상·승리), 스카우트가 본 성장 가능성으로 정해져요.</p>
      </div>

      <button type="button" className={`${styles.primary} ${modal.confirm}`} onClick={() => dialog.current?.close()} autoFocus>
        확인
      </button>
    </dialog>
  );
}
