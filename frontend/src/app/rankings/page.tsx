import type { Metadata } from "next";
import { RankingsScreen } from "@/features/rankings/RankingsScreen";

export const metadata: Metadata = { title: "랭킹" };

export default function Page() {
  return <RankingsScreen />;
}
