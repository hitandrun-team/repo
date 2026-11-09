"use client";

import { useEffect, useState } from "react";
import styles from "@/components/game.module.css";
import { createSave } from "@/storage/saveFile";
import { checkServer, pushCareer, serverClient, serverErrorMessage, type ServerClient } from "@/storage/remote";
import { useGame } from "@/store/GameProvider";

type Health = "checking" | "online" | { error: string };
type Outcome = { ok: boolean; text: string } | null;

// 개발용 서버 저장. 로그인이 커리어 API에 붙기 전까지, 환경 변수의 사용자 번호로 지금 커리어를 서버에 올려 본다.
// 서버 주소(NEXT_PUBLIC_API_URL)가 없는 빌드에서는 아예 보이지 않는다
export function ServerSaveCard() {
  const [client] = useState<ServerClient | null>(() => serverClient());
  if (!client) return null;
  return <ServerSaveBody client={client} />;
}

function ServerSaveBody({ client }: { client: ServerClient }) {
  const { store } = useGame();
  const { game, createdWith, actions } = store;
  const [health, setHealth] = useState<Health>("checking");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);

  useEffect(() => {
    let alive = true;
    checkServer(client).then((result) => {
      if (alive) setHealth(result.ok ? "online" : { error: serverErrorMessage(result.error) });
    });
    return () => {
      alive = false;
    };
  }, [client]);

  async function handlePush() {
    if (!game || !createdWith) return;
    setBusy(true);
    setOutcome(null);
    const result = await pushCareer(client, createSave(createdWith, actions, game));
    setBusy(false);
    if (!result.ok) {
      const message = serverErrorMessage(result.error);
      const text = result.uploaded ? `커리어와 세이브는 서버에 올렸는데, 은퇴 처리에서 막혔어요. ${message}` : message;
      setOutcome({ ok: false, text });
      return;
    }
    const { careerId, created, retired } = result.value;
    const what = created ? `서버에 ${careerId}번 커리어를 새로 만들고 세이브를 올렸어요.` : `서버 ${careerId}번 커리어에 세이브를 올렸어요.`;
    setOutcome({ ok: true, text: retired ? `${what} 은퇴 기록도 서버에 남아 있어요.` : what });
  }

  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>서버 저장 (개발용)</h2>
      <p className={styles.hint}>
        서버 <code className={styles.code}>{client.baseUrl}</code> ·{" "}
        {health === "checking" ? "확인 중" : health === "online" ? "연결됨" : "연결 안 됨"}
      </p>
      {typeof health === "object" && <p className={styles.bad}>{health.error}</p>}
      {client.devUserId === null ? (
        <p className={styles.hint}>
          개발용 사용자 번호(<code className={styles.code}>NEXT_PUBLIC_DEV_USER_ID</code>)가 없어서 올릴 수 없어요.
        </p>
      ) : (
        <p className={styles.hint}>
          개발용 사용자 {client.devUserId}번으로 보내요. 로그인이 붙기 전까지 쓰는 임시 방식이에요. 시즌 기록은 아직 보내지 않고
          커리어 정보와 세이브만 올려요.
        </p>
      )}
      <div className={styles.actions}>
        <button type="button" onClick={handlePush} disabled={!game || client.devUserId === null || busy}>
          {busy ? "올리는 중" : "서버에 올리기"}
        </button>
      </div>
      {outcome && <p className={outcome.ok ? styles.good : styles.bad}>{outcome.text}</p>}
    </section>
  );
}
