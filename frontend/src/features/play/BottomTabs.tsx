import type { ReactNode } from "react";
import tabs from "./tabs.module.css";

export type PlayTab = "home" | "season" | "player" | "records";

const icon = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
);

const TABS: { key: PlayTab; label: string; icon: ReactNode }[] = [
  { key: "home", label: "홈", icon: icon(<path d="M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-6h4v6" />) },
  { key: "season", label: "시즌", icon: icon(<path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />) },
  { key: "player", label: "선수", icon: icon(<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9L12 3zM12 8l3.5 2v4L12 16l-3.5-2v-4L12 8z" />) },
  { key: "records", label: "기록", icon: icon(<path d="M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v3M8 20h8M10 17h4v3h-4z" />) },
];

type Props = { current: PlayTab; onSelect: (tab: PlayTab) => void; playerHint?: boolean };

// 경기 화면 아래에 붙는 탭
export function BottomTabs({ current, onSelect, playerHint }: Props) {
  return (
    <nav className={tabs.bar} aria-label="경기 화면 메뉴">
      <div className={tabs.inner}>
        {playerHint && current !== "player" && <span className={tabs.hint} role="status">잠재력 강화 가능!</span>}
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={current === tab.key ? tabs.active : tabs.tab}
            aria-current={current === tab.key ? "page" : undefined}
            onClick={() => {
              onSelect(tab.key);
              window.scrollTo({ top: 0 });
            }}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
