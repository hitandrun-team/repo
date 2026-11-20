"use client";

import { useEffect, useRef, useState } from "react";
import {
  activeCareerSave,
  deleteCareerOnServer,
  getMyCareer,
  getRetiredCareers,
  pushCareer,
  retireActiveCareer,
  serverClient,
  withSession,
} from "@/storage/remote";
import { createSave, type SaveFile } from "@/storage/saveFile";
import { useGame } from "@/store/GameProvider";
import { usePendingUpload } from "@/store/pendingUpload";
import { saveSession, useSession } from "@/store/session";
import modal from "@/features/play/modal.module.css";
import { ConflictDialog } from "./PendingUpload";

type SyncState =
  | { kind: "idle" }
  | { kind: "conflict"; serverCareerId: number; serverCareerName: string; serverSave: SaveFile | null }
  | { kind: "already-retired"; serverCareerName: string };

// 로그인 세션이 있으면 항상 서버의 커리어 상태를 확인해 로컬과 비교한다.
// - 로컬 없음 + 서버 있음: 서버에서 복원
// - 로컬 있음 + 서버 있음 + seed 불일치: 충돌 처리
// - 그 외: 아무것도 안 함
// PendingUpload가 처리 중인 동안(pending=true)에는 동작하지 않는다.
export function ServerCareerRestore() {
  const { store, dispatch, deleteCareer } = useGame();
  const { game, createdWith, actions } = store;
  const session = useSession();
  const pending = usePendingUpload();
  const [client] = useState(() => serverClient());
  const [sync, setSync] = useState<SyncState>({ kind: "idle" });
  const started = useRef(false);
  const processing = useRef(false);
  // ref는 중복 실행을 막고, state는 화면의 "처리 중" 표시를 다시 그리게 한다
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    if (!client || !store.ready || !session || pending) return;
    if (started.current) return;
    started.current = true;

    const authedClient = withSession(client, session, saveSession);

    getMyCareer(authedClient).then(async (careerResult) => {
      // 서버에 활성 커리어 없음
      if (!careerResult.ok) {
        if (!game) return;
        // 로컬에 커리어 있음 → 서버 은퇴 목록에서 같은 seed 확인
        const retiredResult = await getRetiredCareers(authedClient);
        if (!retiredResult.ok) return;
        const retiredOnServer = retiredResult.value.find((c) => c.seed === game.seed);
        if (retiredOnServer) {
          deleteCareer();
          setSync({ kind: "already-retired", serverCareerName: retiredOnServer.name });
        }
        return;
      }

      const serverCareer = careerResult.value;

      // 로컬 커리어 없음 → 서버에서 복원
      if (!game) {
        const saveResult = await activeCareerSave(authedClient);
        if (saveResult.ok) dispatch({ type: "restore", save: saveResult.value });
        return;
      }

      // 로컬 커리어 있음 + seed 일치 → 서버가 더 앞서 있으면 복원
      if (game.seed === serverCareer.seed) {
        const saveResult = await activeCareerSave(authedClient);
        if (!saveResult.ok) return;
        const serverSave = saveResult.value;
        const serverAhead =
          serverSave.state.history.length > game.history.length ||
          (serverSave.state.history.length === game.history.length && serverSave.actions.length > actions.length);
        if (serverAhead) dispatch({ type: "restore", save: serverSave });
        return;
      }

      // 로컬 커리어 있음 + seed 불일치 → 충돌
      const saveResult = await activeCareerSave(authedClient);
      setSync({
        kind: "conflict",
        serverCareerId: serverCareer.id,
        serverCareerName: serverCareer.name,
        serverSave: saveResult.ok ? saveResult.value : null,
      });
    });
  }, [client, store.ready, session, pending, game, actions.length, dispatch, deleteCareer]);

  function handleKeepServer() {
    if (processing.current) return;
    processing.current = true;
    setResolving(true);
    deleteCareer();
    setSync({ kind: "idle" });
    started.current = false;
  }

  async function handleKeepLocal() {
    if (!client || !session || !game || !createdWith || processing.current) return;
    processing.current = true;
    setResolving(true);
    const conflictSync = sync.kind === "conflict" ? sync : null;

    try {
      const authedClient = withSession(client, session, saveSession);
      const retired = await retireActiveCareer(authedClient);
      if (!retired.ok) {
        if (retired.error.kind === "http" && retired.error.code === "RETIRE_TOO_EARLY") {
          const deleted = await deleteCareerOnServer(authedClient);
          if (!deleted.ok && !(deleted.error.kind === "http" && deleted.error.code === "CAREER_NOT_FOUND")) {
            setSync(conflictSync ?? { kind: "idle" });
            return;
          }
        } else {
          setSync(conflictSync ?? { kind: "idle" });
          return;
        }
      }

      await pushCareer(authedClient, createSave(createdWith, actions, game));
      setSync({ kind: "idle" });
    } finally {
      processing.current = false;
      setResolving(false);
    }
  }

  if (sync.kind === "conflict") {
    return (
      <ConflictDialog
        phase={{ kind: "conflict", serverCareerId: sync.serverCareerId, serverCareerName: sync.serverCareerName, serverSave: sync.serverSave }}
        localGame={game}
        onKeepServer={handleKeepServer}
        onKeepLocal={handleKeepLocal}
        resolving={resolving}
      />
    );
  }

  if (sync.kind === "already-retired") {
    return <AlreadyRetiredDialog name={sync.serverCareerName} onClose={() => setSync({ kind: "idle" })} />;
  }

  return null;
}

function AlreadyRetiredDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={modal.resultDialog} onCancel={(e) => e.preventDefault()} onClose={onClose}>
      <h3>{name} 커리어가 계정에서 이미 끝났어요</h3>
      <p>다른 기기에서 이 커리어를 마쳤어요. 이 기기의 기록은 삭제됐어요.</p>
      <button type="button" autoFocus onClick={() => dialog.current?.close()}>
        확인
      </button>
    </dialog>
  );
}
