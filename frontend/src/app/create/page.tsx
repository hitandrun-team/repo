import type { Metadata } from "next";
import { CreateScreen } from "@/features/create/CreateScreen";

export const metadata: Metadata = { title: "선수 만들기" };

export default function Page() {
  return <CreateScreen />;
}
