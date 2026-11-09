"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImportSaveButton } from "@/components/ImportSaveButton";
import styles from "@/components/game.module.css";
import { LEVEL_LABELS, PHASE_LABELS, POSITION_LABELS } from "@/content/labels";
import { TeamName } from "@/components/TeamName";
import { START_AGE } from "@/engine";
import { useGame } from "@/store/GameProvider";

export function HomeScreen() {
  const { store, deleteCareer } = useGame();
  const router = useRouter();
  const { game } = store;

  function startNewCareer() {
    if (!window.confirm("지금 커리어를 지우고 새 선수를 만들까요? 되돌릴 수 없어요.")) return;
    deleteCareer();
    router.push("/create");
  }

  return (
    <>
      <section className={styles.hero}>
        <h1>한 선수의 야구 인생</h1>
        <p>
          고3 전국 대회와 신인 드래프트를 거쳐 만 {START_AGE}세에 프로에 들어가고, 은퇴할 때까지 훈련과 부상을 이겨 내며 나만의
          커리어를 쌓아요.
        </p>
      </section>

      {store.ready && !game && (
        <section className={styles.actions}>
          <Link href="/create" className={styles.primaryLink}>
            선수 만들기
          </Link>
          <ImportSaveButton onImported={() => router.push("/play")} />
        </section>
      )}

      {game && (
        <section className={styles.card}>
          <div className={styles.profile}>
            <div className={styles.identity}>
              <p className={styles.overline}>
                {game.careerStatus === "retired" ? "은퇴한 커리어" : `${game.year}년 · ${PHASE_LABELS[game.phase]}`}
              </p>
              <h2 className={styles.playerName}>{game.player.name}</h2>
              <p className={styles.meta}>
                {POSITION_LABELS[game.player.position]} · <TeamName code={game.teamCode} withLeague /> ·{" "}
                {LEVEL_LABELS[game.level]} · 만 {game.age}세
              </p>
            </div>
            <div className={styles.ovr}>
              <span>OVR</span>
              <strong>{game.ovr}</strong>
            </div>
          </div>
          <div className={styles.actions}>
            {game.careerStatus === "active" ? (
              <Link href="/play" className={styles.primaryLink}>
                이어하기
              </Link>
            ) : (
              <Link href="/career" className={styles.primaryLink}>
                커리어 요약 보기
              </Link>
            )}
            <button type="button" onClick={startNewCareer}>
              새 선수 만들기
            </button>
          </div>
        </section>
      )}
    </>
  );
}
