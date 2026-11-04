"use client";

import { useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { StatCards } from "@/components/StatCards";
import styles from "@/components/game.module.css";
import { SPLIT_LABELS } from "@/content/labels";
import { sumBattingLines, sumPitchingLines, type GameLogEntry, type GameState } from "@/engine";
import { buildHighlights } from "@/lib/highlights";
import type { Playback } from "@/store/gameReducer";
import modal from "./PlaybackModal.module.css";

// 경기 하나를 보여 주는 시간(밀리초)
const NORMAL_DELAY = 90;
const FAST_DELAY = 25;
const VISIBLE_HIGHLIGHTS = 5;

const BATTER_CARDS = ["타율", "안타", "홈런", "타점", "도루"];
const STARTER_CARDS = ["승", "패", "평균자책점", "이닝", "탈삼진"];
const RELIEVER_CARDS = ["세이브", "홀드", "평균자책점", "이닝", "탈삼진"];

// 지금까지 치른 경기의 누적 기록. 정규시즌은 이전 구간부터 이어 가고, 포스트시즌은 따로 센다
function totalsSoFar(before: GameState, log: GameLogEntry[], shown: number) {
  const played = log.slice(0, shown);
  const inPostseason = log[Math.max(shown - 1, 0)].split === "postseason";
  const games = played.filter((game) => (game.split === "postseason") === inPostseason);
  const team = { ...before.season.team };
  for (const game of played) {
    if (game.split === "postseason") continue;
    if (game.teamWon) team.wins++;
    else team.losses++;
  }
  return {
    inPostseason,
    team,
    batting: sumBattingLines([
      inPostseason ? undefined : before.season.batting?.first_half,
      ...games.map((game) => game.batting),
    ]),
    pitching: sumPitchingLines([
      inPostseason ? undefined : before.season.pitching?.first_half,
      ...games.map((game) => game.pitching),
    ]),
  };
}

type Props = { playback: Playback; onClose: () => void };

// 경기를 치르는 동안 뜨는 팝업. 결과는 이미 저장돼 있고, 경기별 기록을 차례로 보여 주기만 한다
export function PlaybackModal({ playback, onClose }: Props) {
  const { before, log } = playback;
  const dialog = useRef<HTMLDialogElement>(null);
  // 움직임을 줄이는 설정을 켠 사용자에게는 바로 결과를 보여 준다
  const [shown, setShown] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? log.length : 0,
  );
  const [fast, setFast] = useState(false);
  const highlights = useMemo(() => buildHighlights(log, before), [log, before]);
  const done = shown >= log.length;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setShown((count) => count + 1), fast ? FAST_DELAY : NORMAL_DELAY);
    return () => clearTimeout(timer);
  }, [shown, fast, done]);

  const totals = totalsSoFar(before, log, shown);
  const lastGame = shown > 0 ? log[shown - 1].gameNumber : 0;
  const recent = highlights
    .filter((highlight) => highlight.gameNumber <= lastGame)
    .slice(-VISIBLE_HIGHLIGHTS)
    .reverse();

  const stage = SPLIT_LABELS[totals.inPostseason ? "postseason" : log[0].split];
  const isBatter = before.player.playerType === "batter";
  const cards = isBatter ? BATTER_CARDS : before.player.position === "SP" ? STARTER_CARDS : RELIEVER_CARDS;

  // Esc를 누르면 진행 중에는 건너뛴다. 끝난 뒤에는 그대로 닫힌다
  function handleCancel(event: SyntheticEvent) {
    if (done) return;
    event.preventDefault();
    setShown(log.length);
  }

  return (
    <dialog
      ref={dialog}
      className={modal.dialog}
      onCancel={handleCancel}
      onClose={onClose}
      aria-labelledby="playback-title"
    >
      <h2 id="playback-title" className={modal.title}>
        {stage} {done ? "종료" : "진행 중"}
      </h2>

      <div
        className={modal.track}
        role="progressbar"
        aria-label="경기 진행"
        aria-valuemin={0}
        aria-valuemax={log.length}
        aria-valuenow={shown}
      >
        <span className={modal.fill} style={{ width: `${(shown / log.length) * 100}%` }} />
      </div>
      <p className={modal.progress}>
        <span>
          {shown} / {log.length}경기
        </span>
        <span>
          {totals.inPostseason ? "정규시즌 " : "팀 "}
          {totals.team.wins}승 {totals.team.losses}패
        </span>
      </p>

      <StatCards
        batting={isBatter ? totals.batting : undefined}
        pitching={isBatter ? undefined : totals.pitching}
        only={cards}
      />

      <ul className={modal.highlights}>
        {recent.length === 0 && <li className={modal.waiting}>경기가 진행되고 있어요</li>}
        {recent.map((highlight) => (
          <li key={`${highlight.gameNumber}-${highlight.text}`} className={modal[highlight.tone]}>
            <span>{highlight.gameNumber}경기</span>
            {highlight.text}
          </li>
        ))}
      </ul>

      <div className={styles.actions}>
        {done ? (
          <button type="button" className={styles.primary} onClick={() => dialog.current?.close()} autoFocus>
            결과 보기
          </button>
        ) : (
          <>
            <button type="button" onClick={() => setFast((value) => !value)}>
              {fast ? "보통 속도" : "빠르게"}
            </button>
            <button type="button" onClick={() => setShown(log.length)}>
              건너뛰기
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
