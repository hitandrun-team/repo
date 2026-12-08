"use client";

import styles from "@/components/game.module.css";

// 결제가 붙기 전까지는 누를 수 없는 자리표시 카드다. 결제를 붙일 때 disabled와 안내 문구를 바꾼다
export function AdRemovalCard() {
  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>광고 제거</h2>
      <p className={styles.hint}>광고 제거는 아직 준비 중이에요.</p>
      <div className={styles.actions}>
        <button type="button" disabled>
          광고 제거하기
        </button>
      </div>
    </section>
  );
}
