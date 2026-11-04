import Link from "next/link";
import styles from "./game.module.css";

// 진행 중인 커리어가 없을 때 보여 주는 안내
export function EmptyCareer() {
  return (
    <section className={styles.card}>
      <h1 className={styles.cardTitle}>진행 중인 커리어가 없어요</h1>
      <p className={styles.hint}>선수를 만들면 여기서 이어서 볼 수 있어요.</p>
      <div className={styles.actions}>
        <Link href="/create" className={styles.primaryLink}>
          선수 만들기
        </Link>
      </div>
    </section>
  );
}
