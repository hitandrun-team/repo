"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImportSaveButton } from "@/components/ImportSaveButton";
import styles from "@/components/game.module.css";
import { validateCreationInput } from "@/engine";
import { newSeed } from "@/lib/seed";
import { useGame } from "@/store/GameProvider";
import { CreationForm } from "./CreationForm";

export function CreateScreen() {
  const { store, dispatch } = useGame();
  const router = useRouter();

  if (!store.ready) return null;

  if (store.game) {
    return (
      <section className={styles.card}>
        <h1 className={styles.cardTitle}>이미 진행 중인 커리어가 있어요</h1>
        <p className={styles.hint}>새 선수를 만들려면 홈이나 설정에서 지금 커리어를 먼저 지워 주세요.</p>
        <div className={styles.actions}>
          <Link href="/play" className={styles.primaryLink}>
            이어하기
          </Link>
        </div>
      </section>
    );
  }

  function create() {
    const errors = validateCreationInput(store.input);
    if (errors.length > 0) {
      dispatch({ type: "notice", message: errors.join(" ") });
      return;
    }
    // 시드는 커리어를 만들 때 한 번만 뽑는다. 이후 결과는 전부 이 시드와 선택 기록으로 정해진다
    dispatch({ type: "create", seed: newSeed() });
    router.push("/play");
  }

  return (
    <>
      <CreationForm input={store.input} onChange={(input) => dispatch({ type: "edit", input })} onCreate={create} />
      <div className={styles.actions}>
        <ImportSaveButton onImported={() => router.push("/play")} />
      </div>
    </>
  );
}
