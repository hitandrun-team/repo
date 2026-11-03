import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "히트앤런",
  description: "만 19세 데뷔부터 은퇴까지, 야구 선수 커리어 시뮬레이션",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
