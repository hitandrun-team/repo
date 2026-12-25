"use client";

import { useState } from "react";
import styles from "@/components/game.module.css";
import { beginGoogleLogin } from "@/features/account/login";
import { displayName } from "@/lib/displayName";
import { googleClientId, logoutOnServer } from "@/storage/auth";
import { pushCareer, serverClient, withSession, type ServerClient } from "@/storage/remote";
import { createSave } from "@/storage/saveFile";
import { useGame } from "@/store/GameProvider";
import { forgetSession, saveSession, useSession } from "@/store/session";

type Outcome = { ok: boolean; text: string } | null;

// 로그아웃 결과 문구. flush 실패(= 서버에 최종 업로드 실패)면 로컬을 지우지 않았음을 알린다
function logoutMessage(hadCareer: boolean, flushed: boolean, serverNotified: boolean): string {
  if (hadCareer && !flushed) {
    return "이 기기에서 로그아웃했어요. 최근 기록을 서버에 올리지 못해 이 기기에 남겨 뒀어요. 다시 로그인하면 이어서 올라가요.";
  }
  const base = hadCareer ? "로그아웃했어요. 커리어는 계정에 저장됐어요." : "로그아웃했어요.";
  return serverNotified ? base : `${base} 서버에 로그아웃을 알리지는 못했어요.`;
}

// 계정 로그인·로그아웃. 서버 주소(NEXT_PUBLIC_API_URL)가 없는 빌드에서는 아예 보이지 않는다
export function ServerSaveCard() {
  const [client] = useState<ServerClient | null>(() => serverClient());
  if (!client) return null;
  return <ServerSaveBody client={client} />;
}

function ServerSaveBody({ client }: { client: ServerClient }) {
  const session = useSession();
  const { store, deleteCareer } = useGame();
  const [clientId] = useState(() => googleClientId());
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);

  function handleLogin() {
    const error = beginGoogleLogin("/settings");
    if (error) setOutcome({ ok: false, text: error });
  }

  async function handleLogout() {
    if (!session) return;
    setBusy(true);

    // 1. 로컬 커리어가 있으면 세션이 살아 있는 지금 서버에 최종 flush.
    //    AutoSeasonUpload는 페이즈 경계에서만 올리므로, 그 이후 플레이분까지 여기서 올린다.
    const { game, createdWith, actions } = store;
    let flushed = true;
    if (game && createdWith) {
      const uploaded = await pushCareer(withSession(client, session, saveSession), createSave(createdWith, actions, game));
      // 성공해야만 로컬을 지운다. other_career(서버에 다른 커리어)·네트워크 실패 등은 flush 실패로 보고 로컬을 보존한다
      flushed = uploaded.ok;
    }

    // 2. 서버에 로그아웃 알림 + 이 기기 세션 삭제 (세션 삭제는 로컬 작업이라 항상 성공)
    const result = await logoutOnServer(client, session, saveSession);
    forgetSession();

    // 3. flush에 성공했을 때만 로컬 커리어를 비운다 (실패 시엔 데이터 유실 방지를 위해 남긴다)
    if (game && createdWith && flushed) deleteCareer();

    setBusy(false);
    setOutcome({ ok: true, text: logoutMessage(Boolean(game && createdWith), flushed, result.ok) });
  }

  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>계정</h2>
      {session ? (
        <p className={styles.hint}>
          구글 계정으로 로그인했어요 · <strong>{displayName(session.nickname)}</strong>
        </p>
      ) : (
        <p className={styles.hint}>
          {clientId
            ? "구글로 로그인하면 은퇴 선수가 내 구단에 보관돼요."
            : "구글 클라이언트 ID(NEXT_PUBLIC_GOOGLE_CLIENT_ID)가 없어서 로그인 버튼을 쓸 수 없어요."}
        </p>
      )}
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
      </div>
      {outcome && <p className={outcome.ok ? styles.good : styles.bad}>{outcome.text}</p>}
    </section>
  );
}
