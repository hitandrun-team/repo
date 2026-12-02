import type { Metadata } from "next";
import { Black_Han_Sans, Hahmlet, IBM_Plex_Sans_KR } from "next/font/google";
import { AppHeader } from "@/components/AppHeader";
import { AutoSeasonUpload } from "@/features/account/AutoSeasonUpload";
import { PendingUpload } from "@/features/account/PendingUpload";
import { ServerWarmup } from "@/features/account/ServerWarmup";
import { ServerCareerRestore } from "@/features/account/ServerCareerRestore";
import styles from "@/components/game.module.css";
import { START_AGE } from "@/engine/model/rules";
import { SITE_URL } from "@/lib/site";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { GameProvider } from "@/store/GameProvider";
import "./globals.css";

// 제목 "히트앤런" 글꼴. Next.js가 빌드할 때 받아 우리 사이트 파일로 함께 내보내므로, 이용자 브라우저는 구글에 따로 요청하지 않는다.
// 한글은 글자 묶음으로 나뉘어 있어서 쓰는 글자가 든 묶음만 받는다
const logoFont = Black_Han_Sans({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-logo" });
// 본문: 기록지처럼 또박또박한 IBM Plex Sans KR. 큰 제목: 함렛(명조). 한글 글꼴은 묶음이 많아 미리 받지 않는다
const uiFont = IBM_Plex_Sans_KR({ weight: ["400", "500", "600"], subsets: ["latin"], display: "swap", preload: false, variable: "--font-ui" });
const displayFont = Hahmlet({ subsets: ["latin"], display: "swap", preload: false, variable: "--font-display" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "히트앤런 - 야구 선수 커리어 시뮬레이션", template: "%s · 히트앤런" },
  description: `고3 전국 대회와 드래프트, 만 ${START_AGE}세 데뷔부터 은퇴까지, 야구 선수 커리어 시뮬레이션`,
  // "./"는 화면마다 자기 주소를 대표 주소로 삼는다 (pages.dev 주소로 열려도 검색엔진은 hit-and-run.kr을 본다)
  alternates: { canonical: "./" },
  openGraph: { siteName: "히트앤런", locale: "ko_KR", type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" data-theme="light" className={`${logoFont.variable} ${uiFont.variable} ${displayFont.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <GameProvider>
          <ServerWarmup />
          <AppHeader />
          <main className={styles.page}>
            {/* 로그인하고 돌아오면 어느 화면이든 지금 커리어를 계정에 올린다. 버튼 모양이 맞게 본문 안에 둔다 */}
            <AutoSeasonUpload />
            <PendingUpload />
            <ServerCareerRestore />
            {children}
          </main>
        </GameProvider>
      </body>
    </html>
  );
}
