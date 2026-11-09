"use client";

import Link from "next/link";
import { LOGO_HOMERUN } from "@/lib/character/effects";
import { useReducedMotion } from "@/lib/motion";
import { EffectOverlay } from "./EffectOverlay";
import { useGame } from "@/store/GameProvider";
import { AccountButton } from "./AccountButton";
import { SettingsMenu } from "./SettingsMenu";
import styles from "./AppHeader.module.css";

// 모든 화면 위쪽에 있는 공통 머리글. 저장 실패 같은 안내 문구도 여기서 보여 준다
export function AppHeader() {
  const { store } = useGame();
  const reducedMotion = useReducedMotion();

  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <Link href="/" className={styles.logo}>
          히트앤런
          {/* 제목 옆의 작은 홈런 효과 (pixelfx). 움직임을 줄이는 설정이면 보이지 않는다 */}
          {!reducedMotion && <EffectOverlay sheet={LOGO_HOMERUN} loop className={styles.logoFx} />}
        </Link>
        <div className={styles.tools}>
          <Link href="/team" className={styles.navLink}>
            내 구단
          </Link>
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
