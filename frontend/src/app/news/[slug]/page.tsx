import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NEWS, findNews } from "@/content/news";
import { NewsDetail } from "@/features/news/NewsDetail";

// 정적 배포라 소식마다 페이지를 미리 만든다. 목록에 없는 주소는 404
export const dynamicParams = false;

export function generateStaticParams() {
  return NEWS.map((item) => ({ slug: item.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = findNews((await params).slug);
  return item ? { title: item.title, description: item.summary } : {};
}

export default async function Page({ params }: Props) {
  const item = findNews((await params).slug);
  if (!item) notFound();
  return <NewsDetail item={item} />;
}
