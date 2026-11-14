"use client";

import { useEffect, useState } from "react";
import styles from "@/components/game.module.css";
import { beginGoogleLogin } from "@/features/account/login";
import { googleClientId, logoutOnServer } from "@/storage/auth";
import { createSave } from "@/storage/saveFile";
import { checkServer, describePush, pushCareer, serverClient, serverErrorMessage, withSession, type ServerClient } from "@/storage/remote";
import { useGame } from "@/store/GameProvider";
import { forgetSession, saveSession, useSession } from "@/store/session";

type Health = "checking" | "online" | { error: string };
type Outcome = { ok: boolean; text: string } | null;

// 계정과 서버 저장. 서버 주소(NEXT_PUBLIC_API_URL)가 없는 빌드에서는 아예 보이지 않는다
export function ServerSaveCard() {
  const [client] = useState<ServerClient | null>(() => serverClient());
  if (!client) return null;
  return <ServerSaveBody client={client} />;
}

function ServerSaveBody({ client }: { client: ServerClient }) {
  const { store } = useGame();
  const { game, createdWith, actions } = store;
  const [health, setHealth] = useState<Health>("checking");
  const session = useSession();
  const [clientId] = useState(() => googleClientId());
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const target = session ? withSession(client, session, saveSession) : client;
  const canUpload = target.userId !== null;

  useEffect(() => {
    let alive = true;
    checkServer(client).then((result) => {
      if (alive) setHealth(result.ok ? "online" : { error: serverErrorMessage(result.error) });
    });
    return () => {
      alive = false;
    };
  }, [client]);

  function handleLogin() {
    const error = beginGoogleLogin("/settings");
    if (error) setOutcome({ ok: false, text: error });
  }

  async function handleLogout() {
    if (!session) return;
    setBusy(true);
    const result = await logoutOnServer(client, session, saveSession);
    // 서버에서 실패해도 이 기기의 로그인 정보는 지운다
    forgetSession();
    setBusy(false);
    setOutcome(result.ok ? { ok: true, text: "로그아웃했어요." } : { ok: true, text: "이 기기에서 로그아웃했어요. 서버에는 알리지 못했어요." });
  }

  async function handlePush() {
    if (!game || !createdWith) return;
    setBusy(true);
    setOutcome(null);
    const result = await pushCareer(target, createSave(createdWith, actions, game));
    setBusy(false);
    setOutcome(describePush(result));
  }

  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>계정과 서버 저장</h2>
      <p className={styles.hint}>
        서버 <code className={styles.code}>{client.baseUrl}</code> ·{" "}
        {health === "checking" ? "확인 중" : health === "online" ? "연결됨" : "연결 안 됨"}
      </p>
      {typeof health === "object" && <p className={styles.bad}>{health.error}</p>}

      {session ? (
        <p className={styles.hint}>
          구글 계정으로 로그인했어요 · <strong>{session.nickname}</strong> ({session.userId}번)
        </p>
      ) : (
        <p className={styles.hint}>
          {clientId
            ? "구글로 로그인하면 지금 커리어를 그 계정에 올려요."
            : "구글 클라이언트 ID(NEXT_PUBLIC_GOOGLE_CLIENT_ID)가 없어서 로그인 버튼을 쓸 수 없어요."}
          {client.userId !== null && ` 지금은 개발용 사용자 ${client.userId}번으로 보내요.`}
        </p>
      )}
      <p className={styles.hint}>커리어 정보, 세이브, 시즌 기록을 함께 올려요.</p>

      <div className={styles.actions}>
        {session ? (
          <button type="button" onClick={handleLogout} disabled={busy}>
            로그아웃
          </button>
        ) : (
          <button type="button" className={styles.primary} onClick={handleLogin} disabled={!clientId || busy}>
            구글로 로그인
          </button>
        )}
        <button type="button" onClick={handlePush} disabled={!game || !canUpload || busy}>
          {busy ? "처리 중" : "서버에 올리기"}
        </button>
      </div>
      {outcome && <p className={outcome.ok ? styles.good : styles.bad}>{outcome.text}</p>}
    </section>
  );
}
