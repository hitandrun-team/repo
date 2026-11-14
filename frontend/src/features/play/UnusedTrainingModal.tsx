"use client";

import { useEffect, useRef } from "react";
import styles from "@/components/game.module.css";
import modal from "./modal.module.css";

type Props = { normal: number; special: number; missingGoal?: boolean; remindShop?: boolean; onProceed: () => void; onClose: () => void };

// 훈련을 남긴 채 다음 단계로 가려고 하면 한 번 묻는다. 남은 훈련은 다음 단계로 넘어가지 않는다
export function UnusedTrainingModal({ normal, special, missingGoal = false, remindShop = false, onProceed, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sent = useRef(false);
  const left = [normal > 0 && `훈련 ${normal}회`, special > 0 && `특별 훈련 ${special}회`].filter(Boolean).join(", ");

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={modal.resultDialog} onClose={onClose} aria-labelledby="unused-training-title">
      <span className={modal.resultBad}>진행 전 확인</span>
      <h3 id="unused-training-title">아직 준비할 수 있는 게 있어요</h3>
      {left && <p>{left}가 남았어요. 지금 진행하면 남은 훈련은 사라져요.</p>}
      {missingGoal && <p>시즌 목표를 아직 고르지 않았어요. 지금 진행하면 이번 시즌은 목표와 달성 보너스 없이 뛰어요.</p>}
      {remindShop && <p>상점에 살 수 있는 아이템이 있어요. 구매는 선택이고, 시즌에 하나만 살 수 있어요.</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.primary} autoFocus onClick={() => { dialog.current?.close(); if (!left) document.getElementById(missingGoal ? "season-goals" : "item-shop")?.scrollIntoView({ block: "center" }); }}>
          돌아가서 준비하기
        </button>
        <button type="button" onClick={() => { if (sent.current) return; sent.current = true; onProceed(); }}>
          그냥 진행
        </button>
      </div>
    </dialog>
  );
}
