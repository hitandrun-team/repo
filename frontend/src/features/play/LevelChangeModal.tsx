"use client";

import { useEffect, useRef } from "react";
import styles from "@/components/game.module.css";
import type { Level } from "@/engine";
import modal from "./modal.module.css";

type Props = { level: Level; onClose: () => void };

const MESSAGES: Record<Level, { title: string; text: string; tone: string }> = {
  first_team: { title: "1군 승격!", text: "이번 시즌부터 1군에서 뛰어요. 상대는 더 강해지고 연봉은 올라요.", tone: modal.resultGood },
  futures: { title: "퓨처스 강등", text: "OVR이 1군 기준에 못 미쳐서 이번 시즌은 퓨처스에서 시작해요.", tone: modal.resultBad },
};

// 시즌이 바뀌며 1군과 퓨처스를 오갔을 때 뜨는 작은 팝업
export function LevelChangeModal({ level, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { title, text, tone } = MESSAGES[level];

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={modal.resultDialog} onClose={onClose} aria-labelledby="level-change-title">
      <span className={tone}>소속 변경</span>
      <h3 id="level-change-title">{title}</h3>
      <p>{text}</p>
      <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
        확인
      </button>
    </dialog>
  );
}
