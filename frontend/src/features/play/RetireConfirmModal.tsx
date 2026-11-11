"use client";

import { useEffect, useRef } from "react";
import styles from "@/components/game.module.css";
import modal from "./modal.module.css";

type Props = { age: number; seasons: number; onRetire: () => void; onClose: () => void };

// 자진 은퇴 확인 (FE.md 💬G28). 되돌릴 수 없으므로 한 번 묻고, 처음 초점은 "더 뛴다"에 둔다
export function RetireConfirmModal({ age, seasons, onRetire, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={modal.resultDialog} onClose={onClose} aria-labelledby="retire-confirm-title">
      <span className={modal.resultBad}>자진 은퇴</span>
      <h3 id="retire-confirm-title">
        만 {age}세, {seasons}시즌을 끝으로 은퇴할까요?
      </h3>
      <p>은퇴하면 이 커리어는 더 진행할 수 없고 되돌릴 수 없어요. 기록은 커리어 화면에 남아요.</p>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
          더 뛴다
        </button>
        <button type="button" onClick={onRetire}>
          은퇴한다
        </button>
      </div>
    </dialog>
  );
}
