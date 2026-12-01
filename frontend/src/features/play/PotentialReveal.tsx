"use client";

import { useState } from "react";
import type { PotentialGrade } from "@/engine";
import { useAdRemoved } from "@/store/entitlements";
import styles from "./potentialReveal.module.css";

type Props = { potential: PotentialGrade; cap: number };

// 잠재력·최대 OVR은 평소 가려 두고, '선수 평가 확인'을 눌러야 보인다.
// 지금은 광고 제거(useAdRemoved) 유저만 열람할 수 있다. 광고 시청 열람·시즌당 1회 제한은
// 정식 결제/광고를 붙일 때 더한다. (CLAUDE.md "광고 제거 엔티틀먼트" 참고)
export function PotentialReveal({ potential, cap }: Props) {
  const adRemoved = useAdRemoved();
  const [revealed, setRevealed] = useState(false);
  const [blocked, setBlocked] = useState(false);

  if (revealed) {
    return (
      <small>
        잠재력 {potential} · 최대 {cap}
      </small>
    );
  }

  return (
    <span className={styles.reveal}>
      <button
        type="button"
        className={styles.revealBtn}
        onClick={() => (adRemoved ? setRevealed(true) : setBlocked(true))}
      >
        선수 평가 확인
      </button>
      {blocked && <small className={styles.locked}>광고 제거 후 볼 수 있어요</small>}
    </span>
  );
}
