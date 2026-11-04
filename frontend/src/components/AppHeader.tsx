"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useGame } from "@/store/GameProvider";
import { ThemeToggle } from "./ThemeToggle";
import styles from "./AppHeader.module.css";

const LINKS = [
  { href: "/play", label: "경기" },
  { href: "/career", label: "커리어" },
  { href: "/settings", label: "설정" },
];

// 모든 화면 위쪽에 있는 공통 머리글. 저장 실패 같은 안내 문구도 여기서 보여 준다
export function AppHeader() {
  const pathname = usePathname();
  const { store } = useGame();

  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <Link href="/" className={styles.logo}>
          히트앤런
        </Link>
        <nav className={styles.nav} aria-label="주요 메뉴">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={pathname === href ? styles.linkActive : styles.link}
              aria-current={pathname === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <ThemeToggle />
      </div>
      {store.message && (
        <p role="alert" className={styles.alert}>
          {store.message}
        </p>
      )}
    </header>
  );
}
