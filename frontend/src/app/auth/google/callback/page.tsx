import type { Metadata } from "next";
import { GoogleCallback } from "@/features/auth/GoogleCallback";

export const metadata: Metadata = { title: "구글 로그인" };

export default function Page() {
  return <GoogleCallback />;
}
