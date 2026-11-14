import Link from "next/link";
import styles from "./game.module.css";

// 진행 중인 커리어가 없을 때 보여 주는 안내
export function EmptyCareer() {
  return (
    <section className={styles.card}>
      <h1 className={styles.cardTitle}>진행 중인 커리어가 없어요</h1>
      <p className={styles.hint}>이 창에 저장된 진행 중 커리어가 없어요. 시크릿 창은 일반 창의 저장 데이터를 공유하지 않아요.</p>
      <p className={styles.hint}>은퇴 선수와 카드는 로그인 후 내 구단에서 볼 수 있어요. 진행 중인 커리어의 서버 불러오기는 아직 준비 중이라, 다른 창에서 내보낸 세이브 파일을 설정에서 가져와 주세요.</p>
      <div className={styles.actions}>
        <Link href="/settings">세이브 가져오기</Link>
        <Link href="/team">은퇴 선수 보기</Link>
        <Link href="/create" className={styles.primaryLink}>
          선수 만들기
        </Link>
      </div>
    </section>
  );
}
