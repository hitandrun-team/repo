import Link from "next/link";
import { NEWS_KIND_LABELS, type NewsItem } from "@/content/news";
import guide from "@/features/guide/guide.module.css";
import home from "@/features/home/home.module.css";
import css from "./news.module.css";

export function NewsDetail({ item }: { item: NewsItem }) {
  return (
    <>
      <section className={guide.head}>
        <p className={home.overline}>
          {NEWS_KIND_LABELS[item.kind]} · {item.date.replaceAll("-", ".")}
        </p>
        <h1>{item.title}</h1>
      </section>

      <section className={home.panel}>
        <p className={css.lead}>{item.summary}</p>
        {item.body.map((block) => (
          <div key={block.heading} className={css.block}>
            <h2>{block.heading}</h2>
            <p>{block.text}</p>
          </div>
        ))}
      </section>

      <div className={guide.back}>
        <Link href="/news" className={home.more}>
          ← 소식 목록으로
        </Link>
      </div>
    </>
  );
}
