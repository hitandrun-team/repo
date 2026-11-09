import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import styles from "@/components/game.module.css";
import { START_AGE } from "@/engine/model/rules";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { GameProvider } from "@/store/GameProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "히트앤런", template: "%s · 히트앤런" },
  description: `고3 전국 대회와 드래프트, 만 ${START_AGE}세 데뷔부터 은퇴까지, 야구 선수 커리어 시뮬레이션`,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <GameProvider>
          <AppHeader />
          <main className={styles.page}>{children}</main>
        </GameProvider>
      </body>
    </html>
  );
}
