"use client";

import { useReducer } from "react";
import { newSeed } from "@/lib/seed";
import { CreationForm } from "./CreationForm";
import { PhaseActions } from "./PhaseActions";
import { PlayerPanel } from "./PlayerPanel";
import { INITIAL_PREVIEW, previewReducer } from "./previewReducer";
import { SeasonTable } from "./SeasonTable";
import styles from "./preview.module.css";

// 엔진이 제대로 도는지 브라우저에서 확인하는 개발용 화면. 실제 게임 화면은 FE.md 11장 6단계에서 만든다.
export function EnginePreview() {
  const [state, dispatch] = useReducer(previewReducer, INITIAL_PREVIEW);
  const { game } = state;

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

      {!game ? (
        <CreationForm
          input={state.input}
          onChange={(input) => dispatch({ type: "edit", input })}
          // 시드는 커리어를 만들 때 한 번만 뽑는다. 이후 결과는 전부 이 시드와 선택 기록으로 정해진다
          onCreate={() => dispatch({ type: "create", seed: newSeed() })}
        />
      ) : (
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

          <section className={styles.footer}>
            <p>
              시드 <code>{game.seed.slice(0, 8)}</code> · 선택 기록 {state.actions.length}개
            </p>
            <div className={styles.actions}>
              <button type="button" onClick={() => dispatch({ type: "verify" })}>
                처음부터 다시 계산해 보기
              </button>
              <button type="button" onClick={() => dispatch({ type: "reset" })}>
                새 선수 만들기
              </button>
            </div>
            {state.replayCheck === "same" && (
              <p className={styles.good}>시드와 선택 기록만으로 다시 계산했더니 지금과 똑같은 결과가 나왔어요.</p>
            )}
            {state.replayCheck === "different" && (
              <p className={styles.bad}>다시 계산한 결과가 달라요. 엔진의 결정성이 깨졌어요.</p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
