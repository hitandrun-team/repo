"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { googleClientId, startGoogleLogin } from "@/storage/auth";
import { serverClient } from "@/storage/remote";
import { useGame } from "@/store/GameProvider";
import { useSession } from "@/store/session";
import styles from "./AppHeader.module.css";

// 머리글 오른쪽의 로그인 버튼. 로그인했으면 닉네임을 보여 주고 설정 화면(계정 카드)으로 간다.
// 서버 주소가 없는 빌드에서는 보이지 않는다
export function AccountButton() {
  const { dispatch } = useGame();
  const pathname = usePathname();
  const session = useSession();
  // 빌드할 때 박히는 값이라 서버와 브라우저에서 같다
  const [server] = useState(() => serverClient() !== null);
  const [clientId] = useState(() => googleClientId());

  if (!server) return null;
  if (session) {
    return (
      <Link href="/settings" className={styles.account} title="계정과 서버 저장">
        <span className={styles.accountName}>{session.nickname}</span>
      </Link>
    );
  }
  // 클라이언트 ID가 없으면 로그인할 수 없으니, 이유를 적어 둔 설정 화면으로 보낸다
  if (!clientId) {
    return (
      <Link href="/settings" className={styles.login}>
        로그인
      </Link>
    );
  }

  function handleLogin() {
    if (!clientId) return;
    try {
      window.location.assign(startGoogleLogin(clientId, window.sessionStorage, window.location.origin, pathname));
    } catch {
      dispatch({ type: "notice", message: "이 브라우저에서는 로그인을 시작할 수 없어요. 시크릿 모드라면 일반 창에서 해 주세요." });
    }
  }

  return (
    <button type="button" className={styles.login} onClick={handleLogin}>
      로그인
    </button>
  );
}
