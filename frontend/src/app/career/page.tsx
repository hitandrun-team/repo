import type { Metadata } from "next";
import { CareerScreen } from "@/features/career/CareerScreen";

export const metadata: Metadata = { title: "커리어" };

export default function Page() {
  return <CareerScreen />;
}
