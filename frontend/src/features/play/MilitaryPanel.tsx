"use client";

import { useEffect, useRef } from "react";
import styles from "@/components/game.module.css";
import modal from "./modal.module.css";
import { MILITARY } from "@/content/tuning";
import { canApplySangmu, sangmuChance, type Action, type GameState } from "@/engine";

// 시즌 결산·이적·입단 연출이 끝난 뒤 다음 시즌 복무 진로만 결정한다.
export function MilitaryPanel({ game, onAct }: { game: GameState; onAct: (action: Action) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const locked = useRef(false);
  useEffect(() => { if (dialog.current && !dialog.current.open) dialog.current.showModal(); }, []);
  useEffect(() => { locked.current = false; }, [game]);
  const application = game.military?.applications.find(a => a.seasonNo === game.seasonNo);
  const planned = game.military?.planned;
  const deadline = game.age + 1 >= MILITARY.deadline;
  function act(action: Action) {
    if (locked.current) return;
    locked.current = true;
    onAct(action);
  }
  return <dialog ref={dialog} className={modal.dialog} aria-labelledby="military-title" onCancel={event => event.preventDefault()}>
    <h2 id="military-title" className={modal.title}>다음 시즌 병역 진로</h2>
    {planned ? <>
      <p role="status">{planned === "sangmu" ? "상무에 합격했어요. 다음 시즌부터 상무 피닉스 소속으로 뛰어요." : "현역 입영을 선택했어요. 다음 시즌부터 복무해요."}</p>
      <p>2시즌 복무 후 계약한 구단으로 돌아와요. 복무 중 프로 연봉은 받지 않고 남은 계약 기간은 보존해요.</p>
      <button type="button" autoFocus onClick={() => act({ type: "defer_military" })}>확인</button>
    </> : <>
      <p>{deadline ? "다음 시즌은 만 28세예요. 상무에 합격하지 못하면 현역으로 입대해야 해요." : "다음 시즌 병역 진로를 선택해요. 상무에 지원하거나 현역으로 입대할 수 있어요."}</p>
      <p className={modal.note}>상무에서는 2시즌 동안 퓨처스 경기와 훈련을 이어가요. 현역 복무 중에는 2시즌 동안 경기에 나갈 수 없어요.</p>
      {application && <p role="status">이번 상무 선발에는 합격하지 못했어요.</p>}
      {canApplySangmu(game) && <p>상무 합격 확률 {Math.round(sangmuChance(game) * 100)}%</p>}
      <div className={styles.actions}>
        {canApplySangmu(game) && <button type="button" onClick={() => act({ type: "apply_sangmu" })}>상무 지원하기</button>}
        <button type="button" onClick={() => act({ type: "enlist" })}>현역 입영하기</button>
        {!deadline && <button type="button" onClick={() => act({ type: "defer_military" })}>다음에 결정하기</button>}
      </div>
    </>}
  </dialog>;
}
