import type { Metadata } from "next";
import { GuideScreen } from "@/features/guide/GuideScreen";

export const metadata: Metadata = { title: "게임 가이드" };

export default function Page() {
  return <GuideScreen />;
}
