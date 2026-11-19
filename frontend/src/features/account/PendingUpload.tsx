"use client";

import { useEffect, useRef, useState } from "react";
import styles from "@/components/game.module.css";
import modal from "@/features/play/modal.module.css";
import { CareerCardBody } from "@/features/career/CareerCard";
import { activeCareerCardData } from "@/lib/careerCard";
import { createSave, type SaveFile } from "@/storage/saveFile";
import {
  activeCareerSave,
  deleteCareerOnServer,
  describePush,
  getMyCareer,
  pushCareer,
  retireActiveCareer,
  serverClient,
  withSession,
  type PushOutcome,
} from "@/storage/remote";
import { useGame } from "@/store/GameProvider";
import { clearPendingUpload, usePendingUpload } from "@/store/pendingUpload";
import { saveSession, useSession } from "@/store/session";
import css from "./pendingUpload.module.css";

type Phase =
  | { kind: "uploading" }
  | { kind: "loadingConflict"; serverCareerId: number; serverCareerName: string }
  | { kind: "conflict"; serverCareerId: number; serverCareerName: string; serverSave: SaveFile | null }
  | { kind: "resolving" }
  | { kind: "done"; result: { ok: boolean; text: string } };

// 로그인하고 돌아오면 지금 커리어를 계정에 올리고 결과를 팝업으로 알린다 (FE.md 5.3 게스트 → 계정 연결).
// 레이아웃에 있어서 어느 화면으로 돌아와도 동작한다
export function PendingUpload() {
  const { store, deleteCareer } = useGame();
  const { game, createdWith, actions } = store;
  const session = useSession();
  const pending = usePendingUpload();
  const [client] = useState(() => serverClient());
  const [phase, setPhase] = useState<Phase>({ kind: "uploading" });
  const started = useRef(false);
  const processing = useRef(false);
  // ref는 중복 실행을 막고, state는 화면의 "처리 중" 표시를 다시 그리게 한다
  const [resolving, setResolving] = useState(false);
  const uploading = Boolean(client && store.ready && session && pending && game && createdWith);

  useEffect(() => {
    // 로그인했는데 올릴 커리어가 없으면 표시만 지운다
    if (client && store.ready && session && pending && !game) clearPendingUpload();
  }, [client, store.ready, session, pending, game]);

  useEffect(() => {
    if (!uploading || started.current || !client || !session || !game || !createdWith) return;
    started.current = true;
    const authedClient = withSession(client, session, saveSession);
    pushCareer(authedClient, createSave(createdWith, actions, game)).then(async (outcome) => {
      if (!outcome.ok && outcome.error.kind === "other_career") {
        const { careerId } = outcome.error;
        const serverCareer = await getMyCareer(authedClient);
        const serverCareerName = serverCareer.ok ? serverCareer.value.name : `${careerId}번 선수`;
        setPhase({ kind: "loadingConflict", serverCareerId: careerId, serverCareerName });
        const saveResult = await activeCareerSave(authedClient);
        setPhase({ kind: "conflict", serverCareerId: careerId, serverCareerName, serverSave: saveResult.ok ? saveResult.value : null });
      } else {
        setPhase({ kind: "done", result: describePush(outcome) });
      }
    });
  }, [uploading, client, session, game, createdWith, actions]);

  function close() {
    clearPendingUpload();
    setPhase({ kind: "uploading" });
    started.current = false;
  }

  function handleKeepServer() {
    if (processing.current) return;
    processing.current = true;
    setResolving(true);
    deleteCareer();
    clearPendingUpload();
    started.current = false;
    setPhase({ kind: "uploading" });
  }

  async function handleKeepLocal() {
    if (!client || !session || !game || !createdWith || processing.current) return;
    processing.current = true;
    setResolving(true);
    const conflictPhase = phase.kind === "conflict" ? phase : null;
    setPhase({ kind: "resolving" });
    const authedClient = withSession(client, session, saveSession);

    const retired = await retireActiveCareer(authedClient);
    if (!retired.ok) {
      if (retired.error.kind === "http" && retired.error.code === "RETIRE_TOO_EARLY") {
        // 5시즌 미만 → 기록 보존 없이 삭제
        const deleted = await deleteCareerOnServer(authedClient);
        if (!deleted.ok && !(deleted.error.kind === "http" && deleted.error.code === "CAREER_NOT_FOUND")) {
          // CAREER_NOT_FOUND는 이미 삭제된 것으로 간주하고 진행. 그 외 에러는 되돌림
          processing.current = false;
          setResolving(false);
          setPhase(conflictPhase ?? { kind: "conflict", serverCareerId: 0, serverCareerName: "서버 선수", serverSave: null });
          return;
        }
      } else {
        // 다른 에러 → 충돌 화면으로 되돌림
        processing.current = false;
        setResolving(false);
        setPhase(conflictPhase ?? { kind: "conflict", serverCareerId: 0, serverCareerName: "서버 선수", serverSave: null });
        return;
      }
    }

    const outcome: PushOutcome = await pushCareer(authedClient, createSave(createdWith, actions, game));
    setPhase({ kind: "done", result: describePush(outcome) });
  }

  if (!uploading && phase.kind === "uploading") return null;

  if (phase.kind === "conflict" || phase.kind === "loadingConflict") {
    return (
      <ConflictDialog
        phase={phase}
        localGame={game}
        onKeepServer={handleKeepServer}
        onKeepLocal={handleKeepLocal}
        resolving={resolving}
      />
    );
  }

  return <UploadDialog phase={phase} onClose={close} />;
}

function UploadDialog({ phase, onClose }: { phase: Phase; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  const result = phase.kind === "done" ? phase.result : null;

  return (
    <dialog
      ref={dialog}
      className={modal.resultDialog}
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
          <span className={modal.resultNeutral}>{phase.kind === "resolving" ? "처리 중" : "로그인 완료"}</span>
          <h3 id="pending-upload-title">커리어를 계정에 올리는 중이에요</h3>
          <p>잠시만 기다려 주세요.</p>
        </>
      )}
    </dialog>
  );
}

type ConflictPhase = Phase & { kind: "conflict" | "loadingConflict" };

export function ConflictDialog({
  phase,
  localGame,
  onKeepServer,
  onKeepLocal,
  resolving,
}: {
  phase: ConflictPhase;
  localGame: ReturnType<typeof useGame>["store"]["game"];
  onKeepServer: () => void;
  onKeepLocal: () => void;
  resolving: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  const serverSave = phase.kind === "conflict" ? phase.serverSave : null;
  const serverCardData = serverSave ? activeCareerCardData(serverSave.state) : null;
  const localCardData = localGame ? activeCareerCardData(localGame) : null;
  const isLoading = phase.kind === "loadingConflict" || resolving;

  return (
    <dialog
      ref={dialog}
      className={css.conflictDialog}
      onCancel={(e) => e.preventDefault()}
      aria-labelledby="conflict-title"
    >
      <h3 id="conflict-title">계정에 이미 다른 선수가 있어요</h3>
      <p>계속 키울 선수를 선택해 주세요. 선택하지 않은 선수는 사라져요.</p>

      <div className={css.cardGrid}>
        <div className={css.cardSlot}>
          <span className={css.cardLabel}>계정 선수</span>
          {isLoading ? (
            <div className={css.skeleton} aria-label="불러오는 중" />
          ) : serverCardData && serverSave ? (
            <CareerCardBody data={serverCardData} player={serverSave.state.player} />
          ) : (
            <div className={css.cardFallback}>
              <span>{phase.serverCareerName}</span>
            </div>
          )}
          <button
            type="button"
            className={css.chooseButton}
            disabled={isLoading}
            onClick={onKeepServer}
          >
            {phase.serverCareerName} 계속 키우기
          </button>
        </div>

        <div className={css.cardSlot}>
          <span className={css.cardLabel}>이 브라우저 선수</span>
          {localCardData && localGame ? (
            <CareerCardBody data={localCardData} player={localGame.player} />
          ) : null}
          <button
            type="button"
            className={css.chooseButton}
            disabled={isLoading}
            onClick={onKeepLocal}
          >
            {localGame?.player.name ?? "이 선수"} 계속 키우기
          </button>
        </div>
      </div>
    </dialog>
  );
}
