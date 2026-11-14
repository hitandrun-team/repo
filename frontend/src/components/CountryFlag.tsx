import type { CountryCode } from "@/content/teams";
import styles from "./game.module.css";

export function CountryFlag({ country }: { country: CountryCode }) {
  return <svg width="24" height="24" viewBox="0 0 24 24" className={styles.emblem} aria-hidden="true" focusable="false">
    <rect x="1" y="4" width="22" height="16" rx="1" fill="#fff" stroke="var(--border-strong)" strokeWidth=".5" />
    {country === "JP" ? <circle cx="12" cy="12" r="4" fill="#bc002d" /> : <>
      <circle cx="12" cy="12" r="3.5" fill="#0047a0" />
      <path d="M8.5 12a3.5 3.5 0 0 1 7 0a1.75 1.75 0 0 1-3.5 0a1.75 1.75 0 0 0-3.5 0" fill="#cd2e3a" />
      <g stroke="#141414" strokeWidth=".8">
        <path d="M4 7l2.5-1.5M4.6 8l2.5-1.5M5.2 9l2.5-1.5M16.3 16.5l1-.6m.5-.3 1-.6M16.9 17.5l1-.6m.5-.3 1-.6M17.5 18.5l1-.6m.5-.3 1-.6" />
        <path d="M4 17l1 .6m.5.3 1 .6M4.6 16l2.5 1.5M5.2 15l1 .6m.5.3 1 .6M16.3 7.5l2.5 1.5M16.9 6.5l1 .6m.5.3 1 .6M17.5 5.5l2.5 1.5" />
      </g>
    </>}
  </svg>;
}
