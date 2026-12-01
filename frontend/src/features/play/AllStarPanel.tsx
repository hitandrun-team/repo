"use client";

import { useEffect, useRef, useState } from "react";
import { AllStarRecord } from "@/components/AllStarRecord";
import styles from "@/components/game.module.css";
import { ALL_STAR } from "@/content/tuning";
import { type Action, type GameState } from "@/engine";
import { useReducedMotion } from "@/lib/motion";
import { allStarFanReactions } from "@/lib/allStarFans";
import { MatchScene } from "./MatchScene";
import modal from "./modal.module.css";

const signed = (value: number) => (value >= 0 ? `+${value}` : `${value}`);

function AllStarResult({ game, onClose }: { game: GameState; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closed = useRef(false);
  const reduced = useReducedMotion();
  const [finished, setFinished] = useState(false);
  const done = finished || reduced;
  const reactions = allStarFanReactions(game);
  const event = game.season.allStar?.event;
  useEffect(() => {
    dialog.current?.showModal();
    const timer = setTimeout(() => setFinished(true), 2400);
    return () => clearTimeout(timer);
  }, []);
  return <dialog ref={dialog} className={modal.dialog} aria-labelledby="allstar-result-title" onClose={() => {
    if (!closed.current) { closed.current = true; onClose(); }
  }}>
    <h2 id="allstar-result-title" className={modal.title}>{done ? "올스타전 출전 기록" : "올스타 무대에 올랐어요"}</h2>
    <MatchScene player={game.player} playing={!done} fast={false} />
    {done && event && <figure className={modal.allStarEvent}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 160×96 픽셀 삽화라 최적화 없이 원본을 그대로 띄운다 */}
      <img src={`/allstar/${event.image}.png`} alt="" width={320} height={192} />
      <figcaption>{event.title}</figcaption>
    </figure>}
    {done && <AllStarRecord record={game.season.allStar} />}
    {done && reactions.length > 0 && <section className={modal.fanReactions} aria-label="가상 팬 반응">
      <header className={modal.fanHeading}><h3>올스타전 게시판</h3><span>댓글 {reactions.length}</span></header>
      <p className={modal.note}>출전 기록으로 구성한 가상 커뮤니티</p>
      <ul>{reactions.map((reaction) => <li key={reaction.author}><span className={modal.fanAuthor}>{reaction.author}</span><p>{reaction.text}</p></li>)}</ul>
    </section>}
    {event
      ? <p className={modal.note}>오늘의 무대 보상 · 인기 {signed(event.popularity)} · 사기 {signed(event.morale)} (최대 100)</p>
      : <p className={modal.note}>참가 보상 · 인기 +{ALL_STAR.participationPopularity} · 사기 +{ALL_STAR.participationMorale} (최대 100)</p>}
    <button type="button" autoFocus onClick={() => done ? dialog.current?.close() : setFinished(true)}>{done ? "닫기" : "건너뛰고 기록 보기"}</button>
  </dialog>;
}

export function AllStarPanel({ game, onAct }: { game: GameState; onAct: (action: Action) => void }) {
  const locked = useRef(false);
  const [showResult, setShowResult] = useState(false);
  if (game.careerStatus !== "active" || game.seasonNo === 0 || game.phase !== "allstar") return null;
  const record = game.season.allStar;
  const pending = record?.status === "pending";
  function choose(participate: boolean) {
    if (locked.current) return;
    locked.current = true;
    setShowResult(participate);
    onAct({ type: "allstar_decision", participate });
  }
  return <section className={styles.card}>
    <h2 className={styles.sectionTitle}>올스타 브레이크 · 별들의 무대</h2>
    {record ? <>
      <AllStarRecord record={record} />
      {pending && <>
        <p>팬과 동료들이 올스타 무대로 초대했어요. 참가하거나 휴식을 선택할 수 있어요. 후반기로 바로 넘어가면 참가를 사양해요.</p>
        <div className={styles.actions}>
          <button type="button" onClick={() => choose(true)}>올스타전 참가하기</button>
          <button type="button" onClick={() => choose(false)}>이번에는 쉬기</button>
        </div>
      </>}
    </> : <p className={styles.hint}>이전 버전의 시즌에는 선정 기록이 없어요. 후반기로 진행하면 예전 기록을 새로 만들지 않고 이어가요.</p>}
    {showResult && record?.status === "played" && <AllStarResult game={game} onClose={() => setShowResult(false)} />}
  </section>;
}
