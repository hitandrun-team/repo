import type { Metadata } from "next";
import { NewsScreen } from "@/features/news/NewsScreen";

export const metadata: Metadata = { title: "업데이트 소식" };

export default function Page() {
  return <NewsScreen />;
}
