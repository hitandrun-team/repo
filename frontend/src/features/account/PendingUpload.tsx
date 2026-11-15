"use client";

import { useEffect, useRef, useState } from "react";
import styles from "@/components/game.module.css";
import modal from "@/features/play/modal.module.css";
import { createSave } from "@/storage/saveFile";
import { withSession, describePush, pushCareer, serverClient } from "@/storage/remote";
import { useGame } from "@/store/GameProvider";
import { clearPendingUpload, usePendingUpload } from "@/store/pendingUpload";
import { saveSession, useSession } from "@/store/session";

type Result = { ok: boolean; text: string };

// 로그인하고 돌아오면 지금 커리어를 계정에 올리고 결과를 팝업으로 알린다 (FE.md 5.3 게스트 → 계정 연결).
// 레이아웃에 있어서 어느 화면으로 돌아와도 동작한다
export function PendingUpload() {
  const { store } = useGame();
  const { game, createdWith, actions } = store;
  const session = useSession();
  const pending = usePendingUpload();
  const [client] = useState(() => serverClient());
  const [result, setResult] = useState<Result | null>(null);
  const started = useRef(false);
  const uploading = Boolean(client && store.ready && session && pending && game && createdWith);

  useEffect(() => {
    // 로그인했는데 올릴 커리어가 없으면 표시만 지운다
    if (client && store.ready && session && pending && !game) clearPendingUpload();
  }, [client, store.ready, session, pending, game]);

  useEffect(() => {
    if (!uploading || started.current || !client || !session || !game || !createdWith) return;
    started.current = true;
    pushCareer(withSession(client, session, saveSession), createSave(createdWith, actions, game)).then((outcome) => setResult(describePush(outcome)));
  }, [uploading, client, session, game, createdWith, actions]);

  function close() {
    clearPendingUpload();
    setResult(null);
    started.current = false;
  }

  if (!uploading && !result) return null;
  return <UploadDialog result={result} onClose={close} />;
}

function UploadDialog({ result, onClose }: { result: Result | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={modal.resultDialog}
      // 올리는 중에는 닫지 않는다
      onCancel={(event) => !result && event.preventDefault()}
      onClose={onClose}
      aria-labelledby="pending-upload-title"
      aria-busy={!result}
    >
      {result ? (
        <>
          <span className={result.ok ? modal.resultGood : modal.resultBad}>{result.ok ? "보존 완료" : "보존 실패"}</span>
          <h3 id="pending-upload-title">{result.ok ? "커리어를 계정에 연결했어요" : "커리어를 계정에 올리지 못했어요"}</h3>
          <p>{result.text}</p>
          {!result.ok && <p className={modal.note}>커리어는 이 브라우저에 그대로 있어요. 설정 화면의 &quot;서버에 올리기&quot;로 다시 해 볼 수 있어요.</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
              확인
            </button>
          </div>
        </>
      ) : (
        <>
          <span className={modal.resultNeutral}>로그인 완료</span>
          <h3 id="pending-upload-title">커리어를 계정에 올리는 중이에요</h3>
          <p>잠시만 기다려 주세요.</p>
        </>
      )}
    </dialog>
  );
}
