"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import styles from "@/components/game.module.css";
import { LEAGUE_LABELS, findTeam, leagueOf } from "@/content/teams";
import { ECONOMY } from "@/content/tuning";
import { currentContract, type GameState } from "@/engine";
import { specOfPlayer } from "@/lib/character/avatar";
import { useReducedMotion } from "@/lib/motion";
import { formatSalary } from "@/lib/stats";
import modal from "./modal.module.css";
import css from "./handshake.module.css";

// 엠블럼 그림의 평균 색. 구단마다 색 데이터가 따로 없어서 엠블럼에서 뽑아 감독 점퍼 색으로 쓴다
function useEmblemColor(teamCode: string): string | null {
  const [color, setColor] = useState<string | null>(null);
  useEffect(() => {
    const image = new window.Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 8;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(image, 0, 0, 8, 8);
        const data = ctx.getImageData(0, 0, 8, 8).data;
        let [r, g, b, n] = [0, 0, 0, 0];
        for (let i = 0; i < data.length; i += 4) {
          // 투명하거나 거의 흰 칸은 빼고 센다
          if (data[i + 3] < 128 || data[i] + data[i + 1] + data[i + 2] > 700) continue;
          [r, g, b, n] = [r + data[i], g + data[i + 1], b + data[i + 2], n + 1];
        }
        if (n > 0) setColor(`rgb(${Math.round(r / n)} ${Math.round(g / n)} ${Math.round(b / n)})`);
      } catch {
        // 색을 못 뽑으면 기본 잉크색을 쓴다
      }
    };
    image.src = `/teams/${teamCode}.png`;
  }, [teamCode]);
  return color;
}

// 새 구단 감독 (픽셀 그림). 점퍼는 구단 엠블럼 색
function Manager({ color }: { color: string | null }) {
  return (
    <svg viewBox="0 0 12 20" className={css.manager} aria-hidden="true">
      <rect x="3" y="0" width="6" height="2" className={css.cap} style={color ? { fill: color } : undefined} />
      <rect x="4" y="2" width="4" height="4" className={css.face} />
      <rect x="2" y="6" width="8" height="7" className={css.jacket} style={color ? { fill: color } : undefined} />
      <rect x="0" y="8" width="2" height="2" className={css.hand} />
      <rect x="3" y="13" width="2" height="7" className={css.legs} />
      <rect x="7" y="13" width="2" height="7" className={css.legs} />
    </svg>
  );
}

type Props = { game: GameState; onClose: () => void };

// 이적 확정 뒤에 뜨는 악수 장면 (💬G40). 계약은 이미 엔진이 맺어 세이브에 남았고, 이 팝업은 보여 주기만 한다.
// 닫거나 새로고침해도 계약은 그대로다. 건너뛰기와 동작 줄이기를 지원한다
export function HandshakeModal({ game, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const [done, setDone] = useState(false);
  const contract = currentContract(game);
  const team = findTeam(contract.teamCode);
  const color = useEmblemColor(contract.teamCode);
  const avatar = useMemo(() => specOfPlayer(game.player), [game.player]);
  const years = contract.endSeason - contract.startSeason + 1;
  const startYear = ECONOMY.startYear + contract.startSeason - 1;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (reduced) return;
    const timer = window.setTimeout(() => setDone(true), 1800);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  const playing = !done && !reduced;

  return (
    <dialog ref={dialog} className={modal.resultDialog} onClose={onClose} aria-labelledby="handshake-title">
      <span className={modal.resultGood}>계약 확정</span>
      <h3 id="handshake-title">{team?.name ?? contract.teamCode} 입단</h3>
      <div className={`${css.stage} ${playing ? css.playing : ""}`} aria-hidden="true">
        <PlayerAvatar spec={avatar} className={css.player} />
        <span className={css.shake} />
        <Manager color={color} />
        <Image src={`/teams/${contract.teamCode}.png`} alt="" width={32} height={32} unoptimized className={css.emblem} />
      </div>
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
      <p>남은 이번 시즌 일정은 지금 구단에서 마무리해요. 시즌이 바뀌면 새 구단으로 옮겨요.</p>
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
