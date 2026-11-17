"use client";

import { useEffect, useRef, useState } from "react";
import { CareerCard } from "@/features/career/CareerCard";
import { CareerVerdict, CareerTrajectory, FeaturedSeasons, TrophyCase } from "@/features/career/CareerStory";
import { CareerJourney } from "@/features/career/CareerJourney";
import { CareerMoney } from "@/features/career/CareerMoney";
import { Totals, ContractHistory, InjuryHistory } from "@/features/career/CareerScreen";
import { SeasonTable } from "@/features/career/SeasonTable";
import styles from "@/components/game.module.css";
import modal from "@/features/play/modal.module.css";
import type { GameState } from "@/engine";

export function CareerCardDialog({ game, onClose }: { game: GameState; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [showReview, setShowReview] = useState(false);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  const canReview = game.careerStatus === "retired" && game.history.length > 0;

  return (
    <dialog
      ref={dialog}
      className={modal.dialog}
      style={{ width: showReview ? "min(560px, calc(100vw - 32px))" : "min(400px, calc(100vw - 32px))" }}
      onClose={onClose}
      aria-label={`${game.player.name} ${showReview ? "커리어 돌아보기" : "커리어 카드"}`}
    >
      {showReview ? (
        <>
          <button type="button" className={modal.back} onClick={() => setShowReview(false)}>←</button>
          <CareerCard game={game} />
          <CareerVerdict game={game} />
          <CareerTrajectory game={game} />
          <FeaturedSeasons game={game} />
          <TrophyCase game={game} />
          <CareerJourney game={game} />
          <CareerMoney game={game} />
          <Totals game={game} />
          <SeasonTable game={game} />
          {game.contracts.length > 0 && <ContractHistory game={game} />}
          <InjuryHistory game={game} />
        </>
      ) : (
        <>
          <CareerCard game={game} />
          {canReview && (
            <button type="button" onClick={() => setShowReview(true)}>
              커리어 돌아보기
            </button>
          )}
          <button type="button" className={`${styles.primary} ${modal.confirm}`} onClick={() => dialog.current?.close()}>
            닫기
          </button>
        </>
      )}
    </dialog>
  );
}
