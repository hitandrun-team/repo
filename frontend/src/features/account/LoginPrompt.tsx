"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styles from "@/components/game.module.css";
import modal from "@/features/play/modal.module.css";
import { beginGoogleLogin } from "./login";

type Props = { onClose: () => void };

// 선수를 만든 직후 한 번 뜨는 로그인 권유 (FE.md 5.3 회의 메모). "게스트로 계속"을 누르면 이 브라우저에만 저장하며 이어 간다
export function LoginPrompt({ onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={modal.resultDialog} onClose={onClose} aria-labelledby="login-prompt-title">
      <span className={modal.resultGood}>기록 보존</span>
      <h3 id="login-prompt-title">로그인하면 커리어가 서버에 남아요</h3>
      <p>
        지금은 이 브라우저에만 저장돼요. 방문 기록을 지우거나 기기를 바꾸면 이어 할 수 없어요. 구글로 로그인하면 계정에 커리어가
        저장되고, 은퇴한 뒤에도 기록이 남아요. 다른 기기에서 이어 하기는 아직 준비 중이에요.
      </p>
      {error && <p className={styles.bad}>{error}</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.primary} autoFocus onClick={() => setError(beginGoogleLogin(pathname))}>
          구글로 로그인
        </button>
        <button type="button" onClick={() => dialog.current?.close()}>
          게스트로 계속
        </button>
      </div>
      <p className={modal.note}>게스트로 하다가도 오른쪽 위 로그인 버튼으로 언제든 로그인할 수 있어요.</p>
    </dialog>
  );
}
