import type { Metadata } from "next";
import { TeamScreen } from "@/features/team/TeamScreen";

export const metadata: Metadata = { title: "내 구단" };

export default function Page() {
  return <TeamScreen />;
}
