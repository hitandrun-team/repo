"use client";

import Link from "next/link";
import { useGame } from "@/store/GameProvider";
import { AccountButton } from "./AccountButton";
import { SettingsMenu } from "./SettingsMenu";
import styles from "./AppHeader.module.css";

// 모든 화면 위쪽에 있는 공통 머리글. 저장 실패 같은 안내 문구도 여기서 보여 준다
export function AppHeader() {
  const { store } = useGame();

  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <Link href="/" className={styles.logo}>
          히트앤런
        </Link>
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
