"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import styles from "@/components/game.module.css";
import { POST_CAREER, findPostCareer } from "@/content/postCareer";
import { canChoosePath, type Action, type GameState } from "@/engine";
import { specOfPlayer } from "@/lib/character/avatar";
import { epilogue } from "@/lib/epilogue";
import { useReducedMotion } from "@/lib/motion";
import modal from "@/features/play/modal.module.css";
import css from "./postCareer.module.css";

// 진로마다 선수 옆에 놓는 작은 픽셀 소품 (8×8 칸). 장면을 구분하는 용도라 단순하게 그린다
const PROPS: Record<string, string> = {
  youtuber: "M0 2h6v4h-6zM6 3h2v2h-2z", // 카메라
  entertainer: "M3 0h2v4h-2zM2 4h4v1h-4zM3 5h2v3h-2z", // 마이크
  commentator: "M3 0h2v4h-2zM2 4h4v1h-4zM0 6h8v2h-8z", // 마이크와 중계석
  manager: "M1 0h6v8h-6zM2 2h4v1h-4zM2 4h4v1h-4z", // 작전판
  coach: "M6 0h2v2h-2zM5 2h2v2h-2zM4 4h2v2h-2zM3 6h2v2h-2z", // 배트
  youth_coach: "M2 2h4v4h-4zM1 3h1v2h-1zM6 3h1v2h-1z", // 공
  academy: "M0 3h8v5h-8zM1 1h6v2h-6zM3 5h2v3h-2z", // 건물
  front_office: "M0 4h8v1h-8zM1 5h1v3h-1zM6 5h1v3h-1zM2 2h3v2h-3z", // 협상 테이블
  farmer: "M3 0h2v3h-2zM1 3h6v3h-6zM3 6h2v2h-2z", // 사과나무
};

// 진로 장면 팝업: 짧은 픽셀 장면 → 실제 기록과 은퇴 후 이야기. 문장은 시드로 정해져 다시 열어도 같다
function EpilogueDialog({ game, onClose }: { game: GameState; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(false);
  const story = epilogue(game);
  const avatar = useMemo(() => specOfPlayer(game.player), [game.player]);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (reduced) return;
    const timer = window.setTimeout(() => setShown(true), 1600);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  if (!story) return null;
  const scene = !shown && !reduced;

  return (
    <dialog ref={dialog} className={`${modal.resultDialog} ${css.dialog}`} onClose={onClose} aria-labelledby="epilogue-title">
      <span className={modal.resultNeutral}>{story.path.scene}</span>
      <h3 id="epilogue-title">{story.path.card}</h3>
      <div className={`${css.scene} ${scene ? css.playing : ""}`} aria-hidden="true">
        <PlayerAvatar spec={avatar} className={css.avatar} />
        <svg viewBox="0 0 8 8" className={css.prop}>
          <path d={PROPS[story.path.code] ?? PROPS.youth_coach} />
        </svg>
      </div>
      {scene ? (
        <button type="button" autoFocus onClick={() => setShown(true)}>
          건너뛰기
        </button>
      ) : (
        <>
          <div className={css.block}>
            <strong>실제 커리어</strong>
            <ul>
              {story.facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </div>
          <div className={css.block}>
            <strong>은퇴 후 이야기 (가상)</strong>
            {story.lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
            닫기
          </button>
        </>
      )}
    </dialog>
  );
}

// 은퇴 후 진로 고르기. 건너뛰었으면 나중에 와서 고를 수 있고, 고른 뒤에는 바꾸지 않는다.
// 진로 코드만 세이브에 남고 문장·연출은 저장하지 않는다. 서버에는 아직 따로 보내지 않는다 (docs/BACKEND_CAREER_EXTENSION.md)
export function PostCareer({ game, onAct }: { game: GameState; onAct: (action: Action) => void }) {
  const [open, setOpen] = useState(false);
  if (game.careerStatus !== "retired" || game.history.length === 0) return null;
  const chosen = game.postCareer ? findPostCareer(game.postCareer) : undefined;

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>은퇴 후 진로</h2>
      {canChoosePath(game) ? (
        <>
          <p className={styles.hint}>다음 삶을 골라요. 고르면 바꿀 수 없고, 지금 고르지 않아도 나중에 고를 수 있어요.</p>
          <div className={css.paths}>
            {POST_CAREER.map((path) => (
              <button
                key={path.code}
                type="button"
                onClick={() => {
                  onAct({ type: "choose_path", path: path.code });
                  setOpen(true);
                }}
              >
                {path.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        chosen && (
          <div className={css.chosen}>
            <strong>{chosen.card}</strong>
            <button type="button" onClick={() => setOpen(true)}>
              에필로그 보기
            </button>
          </div>
        )
      )}
      <p className={styles.hint}>은퇴 후 진로는 지금은 이 브라우저에만 저장돼요. 서버 저장은 준비 중이에요.</p>
      {open && game.postCareer && <EpilogueDialog game={game} onClose={() => setOpen(false)} />}
    </section>
  );
}
