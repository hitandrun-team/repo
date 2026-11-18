"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ImportSaveButton } from "@/components/ImportSaveButton";
import styles from "@/components/game.module.css";
import { ENGINE_VERSION, RULES_VERSION } from "@/engine";
import { deleteCareerOnServer, serverClient } from "@/storage/remote";
import { SAVE_VERSION } from "@/storage/migrate";
import { useGame } from "@/store/GameProvider";
import { saveSession, useSession } from "@/store/session";
import { ServerSaveCard } from "./ServerSaveCard";

export function SettingsScreen() {
  const { store, dispatch, exportCurrentSave, deleteCareer } = useGame();
  const router = useRouter();
  const { game } = store;
  const session = useSession();
  const [client] = useState(() => serverClient());

  if (!store.ready) return null;

  async function handleDelete() {
    if (!window.confirm("지금 커리어를 지울까요? 되돌릴 수 없어요.")) return;
    if (client && session) {
      const result = await deleteCareerOnServer(client, session, saveSession, game?.seed);
      if (!result.ok) {
        const is404 = result.error.kind === "http" && result.error.status === 404;
        if (!is404) {
          window.alert("서버 커리어를 지우지 못했어요. 잠시 뒤에 다시 시도해 주세요.");
          return;
        }
      }
    }
    deleteCareer();
    router.push("/");
  }

  return (
    <>
      <section className={styles.card}>
        <h1 className={styles.cardTitle}>세이브</h1>
        <p className={styles.hint}>
          게임은 이 브라우저에 자동 저장돼요. 다른 기기로 옮기거나 백업하려면 파일로 내보내세요. 파일에는 선수 이름과 진행
          기록이 들어 있어요.
        </p>
        <div className={styles.actions}>
          {game && (
            <button type="button" onClick={exportCurrentSave}>
              세이브 내보내기
            </button>
          )}
          <ImportSaveButton onImported={() => router.push("/play")} />
        </div>
      </section>

      {game && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>커리어 점검</h2>
          <p className={styles.hint}>
            시드 <code className={styles.code}>{game.seed.slice(0, 8)}</code> · 선택 기록 {store.actions.length}개
          </p>
          <div className={styles.actions}>
            <button type="button" onClick={() => dispatch({ type: "verify" })}>
              처음부터 다시 계산해 보기
            </button>
            <button type="button" onClick={handleDelete}>
              커리어 지우기
            </button>
          </div>
          {store.replayCheck === "same" && (
            <p className={styles.good}>시드와 선택 기록만으로 다시 계산했더니 지금과 똑같은 결과가 나왔어요.</p>
          )}
          {store.replayCheck === "different" && (
            <p className={styles.bad}>다시 계산한 결과가 달라요. 엔진의 결정성이 깨졌어요.</p>
          )}
          {store.replayCheck === "other_engine" && (
            <p className={styles.hint}>이 커리어는 다른 엔진 버전으로 시작해서 다시 계산할 수 없어요. 게임은 그대로 이어 할 수 있어요.</p>
          )}
        </section>
      )}

      <ServerSaveCard />

      <p className={styles.hint}>
        엔진 {ENGINE_VERSION} · 게임 규칙 {RULES_VERSION} · 세이브 형식 v{SAVE_VERSION}
      </p>
    </>
  );
}
