import type { Metadata } from "next";
import { PlayScreen } from "@/features/play/PlayScreen";

export const metadata: Metadata = { title: "경기" };

export default function Page() {
  return <PlayScreen />;
}
