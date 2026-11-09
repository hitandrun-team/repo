"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styles from "@/components/game.module.css";
import type { GameState } from "@/engine";
import modal from "@/features/play/modal.module.css";
import { useGame } from "@/store/GameProvider";
import { useSession } from "@/store/session";
import { beginGoogleLogin, loginAvailable } from "./login";

// 커리어 카드가 뒤집히는 걸 본 뒤에 뜨도록 조금 기다린다 (밀리초)
const OPEN_DELAY = 1600;
// "나중에 정할게요"를 고른 커리어. 브라우저 탭을 닫기 전까지는 다시 묻지 않는다
const LATER_KEY = "hitandrun-retire-prompt-later";

function laterChosen(seed: string): boolean {
  try {
    return window.sessionStorage.getItem(LATER_KEY) === seed;
  } catch {
    return false;
  }
}

// 은퇴한 게스트 커리어의 요약 화면에서 뜨는 로그인 권유 (FE.md 5.3 회의 메모).
// 게스트 기록은 서버에 남지 않으므로, 보존하지 않기로 하면 이 브라우저에서도 지운다
export function RetirePrompt({ game }: { game: GameState }) {
  const session = useSession();
  // 이 화면은 게임을 불러온 뒤(브라우저에서만) 그려진다
  const [show] = useState(() => loginAvailable() && !laterChosen(game.seed));
  if (!show || session) return null;
  return <RetireDialog game={game} />;
}

function RetireDialog({ game }: { game: GameState }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const { deleteCareer } = useGame();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (dialog.current && !dialog.current.open) dialog.current.showModal();
    }, OPEN_DELAY);
    return () => clearTimeout(timer);
  }, []);

  function later() {
    try {
      window.sessionStorage.setItem(LATER_KEY, game.seed);
    } catch {
      // 기억하지 못하면 다음에 이 화면을 열 때 다시 묻는다
    }
    dialog.current?.close();
  }

  function discard() {
    dialog.current?.close();
    deleteCareer();
    router.push("/");
  }

  return (
    <dialog
      ref={dialog}
      className={modal.resultDialog}
      // 지우기를 확인하는 중에 Esc를 누르면 닫지 않고 앞 화면으로 돌아간다
      onCancel={(event) => {
        if (!confirming) return;
        event.preventDefault();
        setConfirming(false);
      }}
      aria-labelledby="retire-prompt-title"
    >
      {confirming ? (
        <>
          <span className={modal.resultBad}>기록 삭제</span>
          <h3 id="retire-prompt-title">정말 보존하지 않을까요?</h3>
          <p>{game.player.name} 선수의 커리어 기록이 이 브라우저에서 지워지고, 되돌릴 수 없어요.</p>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} autoFocus onClick={() => setConfirming(false)}>
              돌아가기
            </button>
            <button type="button" onClick={discard}>
              기록 지우기
            </button>
          </div>
        </>
      ) : (
        <>
          <span className={modal.resultGood}>은퇴 기록</span>
          <h3 id="retire-prompt-title">지금 로그인하면 {game.player.name} 선수의 기록이 남아요</h3>
          <p>
            계정에 남은 은퇴 선수는 내 구단에 넣을 수 있어요. 게스트 커리어는 서버에 남지 않고, 로그인하지 않기로 하면 이 은퇴 기록은 이
            브라우저에서도 지워져요.
          </p>
          {error && <p className={styles.bad}>{error}</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.primary} autoFocus onClick={() => setError(beginGoogleLogin(pathname))}>
              구글로 로그인하고 보존
            </button>
            <button type="button" onClick={later}>
              나중에 정할게요
            </button>
            <button type="button" onClick={() => setConfirming(true)}>
              보존하지 않기
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
