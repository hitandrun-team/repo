import Link from "next/link";
import { NEWS } from "@/content/news";
import guide from "@/features/guide/guide.module.css";
import { NewsList } from "@/features/home/HomeSections";
import home from "@/features/home/home.module.css";

export function NewsScreen() {
  return (
    <>
      <section className={guide.head}>
        <p className={home.overline}>업데이트 소식</p>
        <h1>히트앤런의 새 소식</h1>
      </section>

      <section className={home.panel}>
        <NewsList items={NEWS} withSummary />
      </section>

      <div className={guide.back}>
        <Link href="/" className={home.more}>
          ← 처음 화면으로
        </Link>
      </div>
    </>
  );
}
