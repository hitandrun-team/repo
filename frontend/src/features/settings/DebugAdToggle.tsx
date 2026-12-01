"use client";

import styles from "@/components/game.module.css";
import { setAdRemoved, useAdRemoved } from "@/store/entitlements";

// 배포 전 제거(CLAUDE.md "실 배포 전 제거 항목"). 프로토타입에서 광고 제거 유저 UX를
// 확인하려고 둔 토글이다. 정식 결제 연동 시 setAdRemoved·localStorage 플래그와 함께 제거한다.
export function DebugAdToggle() {
  const adRemoved = useAdRemoved();

  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>광고 제거 (디버그)</h2>
      <p className={styles.hint}>
        {adRemoved
          ? "광고 제거 상태예요. 선수 탭에서 '선수 평가 확인'으로 잠재력을 볼 수 있어요."
          : "광고 제거 전이에요. '선수 평가 확인'을 눌러도 잠재력이 보이지 않아요."}
      </p>
      <div className={styles.actions}>
        <button type="button" onClick={() => setAdRemoved(!adRemoved)}>
          {adRemoved ? "광고 제거 끄기" : "광고 제거 켜기"}
        </button>
      </div>
    </section>
  );
}
