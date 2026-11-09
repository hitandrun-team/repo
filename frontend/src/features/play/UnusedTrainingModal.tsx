"use client";

import { useEffect, useRef } from "react";
import styles from "@/components/game.module.css";
import modal from "./modal.module.css";

type Props = { normal: number; special: number; onProceed: () => void; onClose: () => void };

// 훈련을 남긴 채 다음 단계로 가려고 하면 한 번 묻는다. 남은 훈련은 다음 단계로 넘어가지 않는다
export function UnusedTrainingModal({ normal, special, onProceed, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const left = [normal > 0 && `훈련 ${normal}회`, special > 0 && `특별 훈련 ${special}회`].filter(Boolean).join(", ");

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={modal.resultDialog} onClose={onClose} aria-labelledby="unused-training-title">
      <span className={modal.resultBad}>남은 훈련</span>
      <h3 id="unused-training-title">{left}가 남았어요</h3>
      <p>지금 진행하면 남은 훈련은 사라져요. 위의 능력치 칸에서 +로 고르고 &quot;훈련 확인&quot;을 누르면 쓸 수 있어요.</p>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
          훈련하러 가기
        </button>
        <button type="button" onClick={onProceed}>
          그냥 진행
        </button>
      </div>
    </dialog>
  );
}
