"use client";

import styles from "@/components/game.module.css";
import { ENGINE_VERSION, RULES_VERSION } from "@/engine";
import { GAME_VERSION } from "@/lib/site";
import { SAVE_VERSION } from "@/storage/migrate";
import { useGame } from "@/store/GameProvider";
import { AdRemovalCard } from "./AdRemovalCard";
import { ServerSaveCard } from "./ServerSaveCard";

export function SettingsScreen() {
  const { store } = useGame();

  if (!store.ready) return null;

  return (
    <>
      <ServerSaveCard />

      <AdRemovalCard />

      <p className={styles.hint}>
        히트앤런 {GAME_VERSION} · 엔진 {ENGINE_VERSION} · 게임 규칙 {RULES_VERSION} · 세이브 형식 v{SAVE_VERSION}
      </p>
    </>
  );
}
