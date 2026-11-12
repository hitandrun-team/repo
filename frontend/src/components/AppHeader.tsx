"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LOGO_HOMERUN } from "@/lib/character/effects";
import { useReducedMotion } from "@/lib/motion";
import { EffectOverlay } from "./EffectOverlay";
import { useGame } from "@/store/GameProvider";
import { AccountButton } from "./AccountButton";
import { SettingsMenu } from "./SettingsMenu";
import styles from "./AppHeader.module.css";

// 게임 이름 옆의 큰 메뉴. 지금 보고 있는 화면은 칠해서 알려 준다
const NAV = [
  { href: "/", label: "홈", match: (path: string) => path === "/" },
  { href: "/team", label: "내 구단", match: (path: string) => path.startsWith("/team") },
  { href: "/rankings", label: "랭킹", match: (path: string) => path.startsWith("/rankings") },
];

// 모든 화면 위쪽에 있는 공통 머리글. 저장 실패 같은 안내 문구도 여기서 보여 준다
export function AppHeader() {
  const { store } = useGame();
  const reducedMotion = useReducedMotion();
  const pathname = usePathname();

  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <Link href="/" className={styles.logo}>
          히트앤런
          {/* 제목 옆의 작은 홈런 효과 (pixelfx). 움직임을 줄이는 설정이면 보이지 않는다 */}
          {!reducedMotion && <EffectOverlay sheet={LOGO_HOMERUN} loop className={styles.logoFx} />}
        </Link>
        <nav className={styles.nav} aria-label="주 메뉴">
          {NAV.map((item) => {
            const current = item.match(pathname);
            return (
              <Link key={item.href} href={item.href} className={styles.navItem} aria-current={current ? "page" : undefined}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className={styles.tools}>
          <AccountButton />
          <SettingsMenu />
        </div>
      </div>
      {store.message && (
        <p role="alert" className={styles.alert}>
          {store.message}
        </p>
      )}
    </header>
  );
}
