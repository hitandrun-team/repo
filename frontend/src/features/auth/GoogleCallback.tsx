"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styles from "@/components/game.module.css";
import { GOOGLE_CALLBACK_PATH, finishGoogleLogin, loginErrorMessage, takeReturnPath } from "@/storage/auth";
import { serverClient, serverErrorMessage } from "@/storage/remote";
import { clearPendingUpload } from "@/store/pendingUpload";
import { saveSession } from "@/store/session";

// 받은 코드를 서버에 넘기고 로그인 정보를 저장한다. 성공하면 돌아갈 화면, 실패하면 보여 줄 문구
async function complete(params: URLSearchParams): Promise<{ ok: true; returnTo: string } | { ok: false; message: string }> {
  const client = serverClient();
  if (!client) return { ok: false, message: "서버 주소(NEXT_PUBLIC_API_URL)가 없어서 로그인할 수 없어요." };
  try {
    const returnTo = takeReturnPath(window.sessionStorage);
    const result = await finishGoogleLogin(client, params, window.sessionStorage);
    if (!result.ok) return { ok: false, message: loginErrorMessage(result.error, serverErrorMessage) };
    if (!saveSession(result.session)) return { ok: false, message: "이 브라우저에 로그인 정보를 저장하지 못했어요." };
    return { ok: true, returnTo };
  } catch {
    return { ok: false, message: "이 브라우저에서는 로그인 정보를 다룰 수 없어요. 시크릿 모드라면 일반 창에서 해 주세요." };
  }
}

// 구글이 로그인을 마치고 돌려보내는 화면 (/auth/google/callback). 성공하면 로그인을 시작한 화면으로 돌아간다
export function GoogleCallback() {
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // 개발 모드는 효과를 두 번 실행한다. 코드는 한 번만 쓸 수 있어서 두 번째는 건너뛴다
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    // 주소창과 방문 기록에 코드가 남지 않게 지운다
    window.history.replaceState(null, "", GOOGLE_CALLBACK_PATH);
    complete(params).then((result) => {
      if (result.ok) {
        router.replace(result.returnTo);
        return;
      }
      clearPendingUpload();
      setError(result.message);
    });
  }, [router]);

  return (
    <section className={styles.card}>
      <h1 className={styles.cardTitle}>구글 로그인</h1>
      {error ? (
        <>
          <p className={styles.bad}>{error}</p>
          <div className={styles.actions}>
            <Link className={styles.primaryLink} href="/settings">
              설정으로 돌아가기
            </Link>
          </div>
        </>
      ) : (
        <p className={styles.hint}>로그인하는 중이에요. 서버가 쉬고 있었다면 1분 가까이 걸릴 수 있어요.</p>
      )}
    </section>
  );
}
