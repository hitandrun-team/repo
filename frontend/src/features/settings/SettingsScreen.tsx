"use client";

import styles from "@/components/game.module.css";
import { ENGINE_VERSION, RULES_VERSION } from "@/engine";
import { SAVE_VERSION } from "@/storage/migrate";
import { useGame } from "@/store/GameProvider";
import { DebugAdToggle } from "./DebugAdToggle";
import { ServerSaveCard } from "./ServerSaveCard";

export function SettingsScreen() {
  const { store } = useGame();

  if (!store.ready) return null;

  return (
    <>
      <ServerSaveCard />

      <DebugAdToggle />

      <p className={styles.hint}>
        엔진 {ENGINE_VERSION} · 게임 규칙 {RULES_VERSION} · 세이브 형식 v{SAVE_VERSION}
      </p>
    </>
  );
}
