import Link from "next/link";
import home from "@/features/home/home.module.css";
import css from "./rankings.module.css";

// 랭킹: 머리글 메뉴의 자리만 먼저 연다. 서버가 은퇴 기록을 모아 30분마다 순위를 만드는 기능(ERD ranking_snapshots)이
// 생기면 여기서 받아 보여 준다 (FE.md 4.1 /rankings, 💬E30)
export function RankingsScreen() {
  return (
    <div className={css.screen}>
      <header className={css.intro}>
        <span className={home.overline}>은퇴 선수 기록</span>
        <h1 className={css.title}>랭킹</h1>
        <p className={css.lead}>은퇴한 선수들의 커리어를 모아 순위를 보여 줄 곳이에요.</p>
      </header>
      <section className={home.panel}>
        <h2 className={home.panelTitle}>아직 열리지 않았어요</h2>
        <p className={css.text}>
          서버가 은퇴 기록을 모아 30분마다 순위를 새로 만들면 여기에 나와요. 그동안 내 은퇴 선수들은 내 구단에서 볼 수 있어요.
        </p>
        <Link href="/team" className={css.link}>
          내 구단 보기
        </Link>
      </section>
    </div>
  );
}
