"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, readTheme, subscribeTheme, type Theme } from "@/lib/theme";
import styles from "./ThemeToggle.module.css";

const OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "라이트" },
  { value: "dark", label: "다크" },
];

// 화면 위쪽의 라이트·다크 전환 버튼
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "light" as const);

  return (
    <div className={styles.toggle} role="group" aria-label="화면 테마">
      {OPTIONS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          className={theme === value ? styles.active : styles.option}
          aria-pressed={theme === value}
          onClick={() => applyTheme(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
