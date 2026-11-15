"use client";

import { useEffect, useRef, useState } from "react";
import { CeremonyScene } from "@/components/CeremonyScene";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { LEAGUE_LABELS, findTeam, leagueOf } from "@/content/teams";
import { ECONOMY } from "@/content/tuning";
import { currentContract, type GameState } from "@/engine";
import { CEREMONY_DURATION_MS } from "@/lib/character/ceremony";
import { useReducedMotion } from "@/lib/motion";
import { formatSalary } from "@/lib/stats";
import modal from "./modal.module.css";
import css from "./handshake.module.css";

type Props = { game: GameState; onClose: () => void };

// 이적 확정 뒤에 뜨는 악수 장면 (💬G40). 계약은 이미 엔진이 맺어 세이브에 남았고, 이 팝업은 보여 주기만 한다.
// 닫거나 새로고침해도 계약은 그대로다. 건너뛰기와 동작 줄이기를 지원한다
export function HandshakeModal({ game, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const [done, setDone] = useState(false);
  const contract = currentContract(game);
  const team = findTeam(contract.teamCode);
  const years = contract.endSeason - contract.startSeason + 1;
  const startYear = ECONOMY.startYear + contract.startSeason - 1;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (reduced) return;
    const timer = window.setTimeout(() => setDone(true), CEREMONY_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  const playing = !done && !reduced;

  return (
    <dialog ref={dialog} className={modal.resultDialog} onClose={onClose} aria-labelledby="handshake-title">
      <span className={modal.resultGood}>계약 확정</span>
      <h3 id="handshake-title">{team?.name ?? contract.teamCode} 입단</h3>
      <p className={css.club}><TeamName code={contract.teamCode} /></p>
      <CeremonyScene look={game.player.look} scene="handshake" playing={playing} teamCode={contract.teamCode} label="구단 포토월과 계약 테이블 앞에서 선수와 감독의 입단 악수" />
      <dl className={styles.potentialFacts}>
        <div>
          <dt>리그</dt>
          <dd>{LEAGUE_LABELS[leagueOf(contract.teamCode)]}</dd>
        </div>
        <div>
          <dt>계약</dt>
          <dd>
            {years}년 · 연봉 {formatSalary(contract.salary)}
          </dd>
        </div>
        <div>
          <dt>합류</dt>
          <dd>다음 시즌({startYear}년)부터</dd>
        </div>
      </dl>
      <p>이번 시즌 기록은 지금 구단에 남고, 다음 시즌부터 새 구단에서 뛰어요.</p>
      {playing ? (
        <button type="button" autoFocus onClick={() => setDone(true)}>
          건너뛰기
        </button>
      ) : (
        <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
          확인
        </button>
      )}
    </dialog>
  );
}
