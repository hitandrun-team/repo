"use client";

import { useEffect, useRef, useState } from "react";
import {
  activeCareerSave,
  deleteCareerOnServer,
  getMyCareer,
  getRetiredCareers,
  pushCareer,
  serverClient,
  serverErrorMessage,
  withSession,
  type ServerError,
} from "@/storage/remote";
import { createSave, type SaveFile } from "@/storage/saveFile";
import { useGame } from "@/store/GameProvider";
import { usePendingUpload } from "@/store/pendingUpload";
import { expireSession, saveSession, useSession } from "@/store/session";
import modal from "@/features/play/modal.module.css";
import { ConflictDialog } from "./PendingUpload";

type SyncState =
  | { kind: "idle" }
  | { kind: "conflict"; serverCareerId: number; serverCareerName: string; serverSave: SaveFile | null }
  | { kind: "already-retired"; serverCareerName: string }
  // 서버에 커리어가 있는데 불러오지 못했다 (네트워크·형식 오류). 로컬은 비어 있으므로 조용히 넘기지 않고 알린다
  | { kind: "restore-failed"; reason: string };

// 복원 실패를 사용자가 읽을 문구로. 404(세이브 아직 없음)만 따로 안내하고 나머지는 공통 처리
function describeRestoreError(error: ServerError): string {
  if (error.kind === "http" && error.status === 404) {
    return "서버에 이 커리어의 세이브가 아직 없어요. 잠시 뒤에 다시 시도해 주세요.";
  }
  return serverErrorMessage(error);
}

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
  // "다시 시도"를 누르면 올려서 effect를 한 번 더 돌린다
  const [retryNonce, setRetryNonce] = useState(0);
  const [retrying, setRetrying] = useState(false);

  // 세션이 null이 되면 (로그아웃·refresh token 무효화) 모달 상태를 초기화한다.
  // React "이전 렌더 값 추적" 패턴: 렌더 중 setState는 DOM 커밋 없이 즉시 재렌더를 일으키므로
  // useEffect 내 동기 setState(= cascading render 경고)보다 안전하다.
  const [prevUserId, setPrevUserId] = useState<number | undefined>(session?.userId);
  if (prevUserId !== session?.userId) {
    setPrevUserId(session?.userId);
    if (!session) setSync({ kind: "idle" });
  }

  // started ref는 effect 안에서만 뮤테이션한다 (렌더 중 ref 쓰기 금지).
  // setSync는 위 render-time 조정으로 처리했으므로 여기선 ref 리셋만 한다.
  useEffect(() => {
    if (!session) started.current = false;
  }, [session]);

  useEffect(() => {
    if (!client || !store.ready || !session || pending) return;
    if (started.current) return;
    started.current = true;

    const authedClient = withSession(client, session, saveSession, expireSession);

    getMyCareer(authedClient).then(async (careerResult) => {
      if (!careerResult.ok) {
        const notFound = careerResult.error.kind === "http" && careerResult.error.status === 404;
        // 404가 아니면(네트워크·서버 오류) 서버에 커리어가 있는지 알 수 없다.
        // 로컬이 비어 있으면 조용히 빈 화면을 보이지 말고 실패를 알린다. 로컬이 있으면 그걸로 계속한다
        if (!notFound) {
          if (!game) {
            setSync({ kind: "restore-failed", reason: describeRestoreError(careerResult.error) });
            setRetrying(false);
          }
          return;
        }
        // 404 = 서버에 활성 커리어 없음. 로컬도 없으면 복원할 게 없다(빈 화면이 정상). 재시도 중이었다면 모달을 닫는다
        if (!game) {
          setSync({ kind: "idle" });
          setRetrying(false);
          return;
        }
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
        if (saveResult.ok) {
          dispatch({ type: "restore", save: saveResult.value });
          setSync({ kind: "idle" });
        } else {
          // 서버엔 커리어가 있는데 세이브를 못 읽었다 → 조용히 넘기지 않고 알린다 (로컬은 그대로 둔다)
          setSync({ kind: "restore-failed", reason: describeRestoreError(saveResult.error) });
        }
        setRetrying(false);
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
  }, [client, store.ready, session, pending, game, actions.length, dispatch, deleteCareer, retryNonce]);

  function handleRetry() {
    setRetrying(true);
    started.current = false;
    setRetryNonce((n) => n + 1);
  }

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
      // 선택하지 않은 서버 선수는 보존하지 않고 삭제한다 (충돌 다이얼로그: "선택하지 않은 선수는 사라져요").
      // 은퇴가 아니라 삭제여야 5시즌 미만 은퇴 제한(RETIRE_TOO_EARLY)에 걸리지 않고, 버린 선수가 은퇴 기록으로 남지도 않는다.
      const deleted = await deleteCareerOnServer(authedClient);
      if (!deleted.ok && !(deleted.error.kind === "http" && deleted.error.code === "CAREER_NOT_FOUND")) {
        // CAREER_NOT_FOUND는 이미 삭제된 것으로 간주하고 진행. 그 외 에러는 충돌 화면으로 되돌림
        setSync(conflictSync ?? { kind: "idle" });
        return;
      }

      await pushCareer(authedClient, createSave(createdWith, actions, game));
      setSync({ kind: "idle" });
    } finally {
      processing.current = false;
      setResolving(false);
    }
  }

  // 세션이 없으면 모달을 띄우지 않는다. forgetSession 직후 한 프레임 동안 sync가
  // restore-failed 등으로 남아 있더라도 로그아웃 상태임을 우선한다.
  if (!session) return null;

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

  if (sync.kind === "restore-failed") {
    return <RestoreFailedDialog reason={sync.reason} retrying={retrying} onRetry={handleRetry} />;
  }

  return null;
}

// 서버에 커리어가 있는데 불러오지 못했을 때 뜬다. 로컬은 지우지 않았음을 알리고 다시 시도하게 한다
function RestoreFailedDialog({ reason, retrying, onRetry }: { reason: string; retrying: boolean; onRetry: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={modal.resultDialog} onCancel={(e) => e.preventDefault()}>
      <span className={modal.resultBad}>불러오기 실패</span>
      <h3>서버에서 커리어를 불러오지 못했어요</h3>
      <p>{reason}</p>
      <p className={modal.note}>이 기기의 기록은 지우지 않았어요. 다시 시도하거나 잠시 뒤에 열어 주세요.</p>
      <button type="button" autoFocus disabled={retrying} onClick={onRetry}>
        {retrying ? "다시 시도 중…" : "다시 시도"}
      </button>
    </dialog>
  );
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
