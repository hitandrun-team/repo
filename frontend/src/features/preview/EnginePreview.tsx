"use client";

import { useEffect, useReducer, useRef, type ChangeEvent } from "react";
import { downloadText } from "@/lib/download";
import { newSeed } from "@/lib/seed";
import { clearSave, loadSave, writeSave } from "@/storage/local";
import { createSave } from "@/storage/saveFile";
import { MAX_SAVE_BYTES, exportSave, importSave } from "@/storage/transfer";
import { CreationForm } from "./CreationForm";
import { PhaseActions } from "./PhaseActions";
import { PlayerPanel } from "./PlayerPanel";
import { INITIAL_PREVIEW, previewReducer } from "./previewReducer";
import { SeasonTable } from "./SeasonTable";
import styles from "./preview.module.css";

// 엔진이 제대로 도는지 브라우저에서 확인하는 개발용 화면. 실제 게임 화면은 FE.md 11장 6단계에서 만든다.
export function EnginePreview() {
  const [state, dispatch] = useReducer(previewReducer, INITIAL_PREVIEW);
  const { game, createdWith, actions } = state;
  const fileInput = useRef<HTMLInputElement>(null);

  // 처음 열 때 저장된 게임을 불러온다. 정적 HTML을 만들 때는 브라우저 저장소가 없어서 화면이 뜬 뒤에 읽는다
  useEffect(() => {
    const result = loadSave(window.localStorage);
    if (result?.ok) dispatch({ type: "restore", save: result.save });
    else dispatch({ type: "ready", message: result ? result.message : null });
  }, []);

  // 행동할 때마다 자동 저장 (FE.md 6.1)
  useEffect(() => {
    if (!game || !createdWith) return;
    if (!writeSave(window.localStorage, createSave(createdWith, actions, game))) {
      dispatch({ type: "notice", message: "저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요." });
    }
  }, [game, createdWith, actions]);

  function handleExport() {
    if (!game || !createdWith) return;
    const { filename, text } = exportSave(createSave(createdWith, actions, game));
    downloadText(filename, text);
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // 같은 파일을 다시 고를 수 있게 비워 둔다
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_SAVE_BYTES) {
      dispatch({ type: "notice", message: "파일이 너무 커요. 세이브 파일이 맞는지 확인해 주세요." });
      return;
    }

    const result = importSave(await file.text());
    if (!result.ok) {
      dispatch({ type: "notice", message: result.message });
      return;
    }
    if (game && !window.confirm("지금 진행 중인 커리어를 가져온 세이브로 덮어쓸까요?")) return;
    dispatch({ type: "restore", save: result.save });
  }

  function handleReset() {
    if (!window.confirm("지금 커리어를 지우고 새 선수를 만들까요? 되돌릴 수 없어요.")) return;
    clearSave(window.localStorage);
    dispatch({ type: "reset" });
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>히트앤런</h1>
        <span className={styles.badge}>엔진 미리보기 · 개발용</span>
      </header>

      {state.message && (
        <p role="alert" className={styles.alert}>
          {state.message}
        </p>
      )}

      {state.ready && !game && (
        <CreationForm
          input={state.input}
          onChange={(input) => dispatch({ type: "edit", input })}
          // 시드는 커리어를 만들 때 한 번만 뽑는다. 이후 결과는 전부 이 시드와 선택 기록으로 정해진다
          onCreate={() => dispatch({ type: "create", seed: newSeed() })}
        />
      )}

      {game && (
        <>
          <PlayerPanel
            game={game}
            changeFrom={state.changeFrom}
            onAct={(action) => dispatch({ type: "act", action })}
          />
          <PhaseActions
            game={game}
            onAct={(action) => dispatch({ type: "act", action })}
            onAuto={(stopAt) => dispatch({ type: "auto", stopAt })}
          />
          <SeasonTable game={game} />
        </>
      )}

      {state.ready && (
        <section className={styles.footer}>
          {game && (
            <p>
              시드 <code>{game.seed.slice(0, 8)}</code> · 선택 기록 {actions.length}개 · 이 브라우저에 자동 저장돼요
            </p>
          )}
          <div className={styles.actions}>
            {game && (
              <>
                <button type="button" onClick={() => dispatch({ type: "verify" })}>
                  처음부터 다시 계산해 보기
                </button>
                <button type="button" onClick={handleExport}>
                  세이브 내보내기
                </button>
              </>
            )}
            <button type="button" onClick={() => fileInput.current?.click()}>
              세이브 가져오기
            </button>
            {game && (
              <button type="button" onClick={handleReset}>
                새 선수 만들기
              </button>
            )}
          </div>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="세이브 파일 선택"
            onChange={handleImport}
          />
          {state.replayCheck === "same" && (
            <p className={styles.good}>시드와 선택 기록만으로 다시 계산했더니 지금과 똑같은 결과가 나왔어요.</p>
          )}
          {state.replayCheck === "different" && (
            <p className={styles.bad}>다시 계산한 결과가 달라요. 엔진의 결정성이 깨졌어요.</p>
          )}
          {state.replayCheck === "other_engine" && (
            <p>이 커리어는 다른 엔진 버전으로 시작해서 다시 계산할 수 없어요. 게임은 그대로 이어 할 수 있어요.</p>
          )}
        </section>
      )}
    </main>
  );
}
