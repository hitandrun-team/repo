"use client";

import { useEffect, useRef, useState } from "react";
import { CeremonyScene } from "@/components/CeremonyScene";
import styles from "@/components/game.module.css";
import { POST_CAREER, findPostCareer } from "@/content/postCareer";
import { canChoosePath, postCareerEligible, type Action, type GameState } from "@/engine";
import { epilogue } from "@/lib/epilogue";
import { useReducedMotion } from "@/lib/motion";
import modal from "@/features/play/modal.module.css";
import css from "./postCareer.module.css";

// 은퇴 직후의 선택과 에필로그를 한 팝업에서 이어 보여 준다. 진로 선택은 엔진이 먼저 저장한다.
export function PostCareerDialog({ game, onAct, onClose }: { game: GameState; onAct: (action: Action) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sent = useRef(false);
  const reduced = useReducedMotion();
  const [beat, setBeat] = useState(0);
  const story = epilogue(game);
  const hasStory = story !== null;
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  useEffect(() => {
    if (!hasStory || reduced) return;
    const intro = setTimeout(() => setBeat(1), 1400);
    const end = setTimeout(() => setBeat(2), 3200);
    return () => { clearTimeout(intro); clearTimeout(end); };
  }, [game.postCareer, reduced, hasStory]);
  if (!postCareerEligible(game)) return null;
  const finished = reduced || beat >= 2;
  return (
    <dialog ref={dialog} className={`${modal.dialog} ${css.dialog}`} onClose={onClose} aria-labelledby="post-career-title">
      <p className={css.kicker}>{game.player.name} · 만 {game.age}세 은퇴</p>
      <h2 id="post-career-title" className={css.title}>{story ? story.path.card : "유니폼을 벗은 다음 날"}</h2>
      {!story ? (
        <>
          <p className={styles.hint}>다음 삶을 골라요. 한 번 고르면 바꿀 수 없어요.</p>
          <div className={css.paths}>
            {POST_CAREER.map((path) => <button key={path.code} type="button" onClick={() => {
              if (sent.current || !canChoosePath(game)) return;
              sent.current = true;
              onAct({ type: "choose_path", path: path.code });
            }}>{path.label}</button>)}
          </div>
          <button type="button" onClick={() => dialog.current?.close()}>나중에 고르기</button>
        </>
      ) : (
        <>
          <div className={css.film}>
            <CeremonyScene look={game.player.look} scene={story.path.code} playing={!finished} label={`${story.path.label}로 새 삶을 시작하는 선수`} />
            <div className={css.caption} aria-live="polite">
              <span>{finished ? "그리고, 새로운 시즌" : beat === 0 ? "마지막 경기가 끝나고" : story.path.scene}</span>
              <p>{finished ? story.lines[0] : beat === 0 ? "익숙했던 유니폼을 조용히 걸어 두었어요." : "경기장 밖에서도 이야기는 계속돼요."}</p>
            </div>
          </div>
          {finished && (
            <>
              <div className={css.block}>
                <strong>은퇴 후 이야기 · 가상 에필로그</strong>
                {story.lines.slice(1).map((line) => <p key={line}>{line}</p>)}
              </div>
              <details className={css.block}><summary>실제 커리어 기록</summary><ul>{story.facts.map((fact) => <li key={fact}>{fact}</li>)}</ul></details>
            </>
          )}
          {!finished ? <button type="button" onClick={() => setBeat(2)}>건너뛰기</button> : <button type="button" className={styles.primary} onClick={() => dialog.current?.close()}>이야기 닫기</button>}
        </>
      )}
      <p className={styles.hint}>진로는 이 브라우저에 저장돼요. 서버 저장은 준비 중이에요.</p>
    </dialog>
  );
}

// 커리어 요약에서는 선택지를 펼쳐 두지 않고, 기록된 진로와 다시 보기만 제공한다.
export function PostCareer({ game, onAct }: { game: GameState; onAct: (action: Action) => void }) {
  const [open, setOpen] = useState(false);
  if (!postCareerEligible(game) || game.history.length === 0) return null;
  const chosen = game.postCareer ? findPostCareer(game.postCareer) : undefined;
  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>은퇴 후 이야기</h2>
      <div className={css.chosen}><strong>{chosen?.card ?? "다음 이야기를 아직 고르지 않았어요"}</strong><button type="button" onClick={() => setOpen(true)}>{chosen ? "에필로그 다시 보기" : "진로 팝업 열기"}</button></div>
      {open && <PostCareerDialog game={game} onAct={onAct} onClose={() => setOpen(false)} />}
    </section>
  );
}
