"use client";

import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { StatCards } from "@/components/StatCards";
import { TeamName } from "@/components/TeamName";
import { TournamentResults } from "@/components/SchoolRecords";
import styles from "@/components/game.module.css";
import { schoolPhaseLabel, TOURNAMENT_ROUNDS, findTournament } from "@/content/highSchool";
import { sumBattingLines, sumPitchingLines, type GameLogEntry, type GameState } from "@/engine";
import { formatInnings } from "@/lib/stats";
import type { Playback } from "@/store/gameReducer";
import modal from "./modal.module.css";

// 고교 경기는 수가 적어서 프로보다 천천히 보여 준다 (밀리초)
const NORMAL_DELAY = 700;
const FAST_DELAY = 200;
const VISIBLE_GAMES = 6;

const BATTER_CARDS = ["타율", "안타", "홈런", "타점", "도루"];
const PITCHER_CARDS = ["승", "평균자책점", "이닝", "탈삼진", "세이브"];

function roundLabel(entry: GameLogEntry): string {
  const tournament = entry.tournament;
  if (!tournament) return "";
  return `${findTournament(tournament.code)?.name} ${TOURNAMENT_ROUNDS[tournament.round]}`;
}

// 경기 하나의 내 기록
function gameLine(entry: GameLogEntry): string {
  if (entry.batting) {
    const { ab, hits, hr, rbi } = entry.batting;
    return [`${ab}타수 ${hits}안타`, hr > 0 && `${hr}홈런`, rbi > 0 && `${rbi}타점`].filter(Boolean).join(" ");
  }
  if (entry.pitching) {
    const { outs, er, so } = entry.pitching;
    return `${formatInnings(outs)}이닝 ${er}자책 ${so}탈삼진`;
  }
  return "등판 없음";
}

type Props = { game: GameState; playback: Playback; onClose: () => void };

// 고3 봄·가을 대회를 치르는 동안 뜨는 팝업. 결과는 이미 저장돼 있고, 경기를 차례로 보여 주기만 한다
export function SchoolPlayback({ game, playback, onClose }: Props) {
  const { before, log } = playback;
  const dialog = useRef<HTMLDialogElement>(null);
  const [reducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [counted, setCounted] = useState(0);
  const [skipping, setSkipping] = useState(reducedMotion);
  const [fast, setFast] = useState(false);
  const shown = skipping ? log.length : counted;
  const done = shown >= log.length;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setCounted((count) => count + 1), fast ? FAST_DELAY : NORMAL_DELAY);
    return () => clearTimeout(timer);
  }, [counted, fast, done]);

  const played = log.slice(0, shown);
  const last = played[played.length - 1];
  const half = log[0]?.split === "second_half" ? "second_half" : "first_half";
  const isBatter = before.player.playerType === "batter";
  const batting = sumBattingLines(played.map((entry) => entry.batting));
  const pitching = sumPitchingLines(played.map((entry) => entry.pitching));
  const codes = new Set(log.map((entry) => entry.tournament?.code));
  const finished = (game.highSchool?.tournaments ?? []).filter((record) => codes.has(record.code));

  function handleCancel(cancel: SyntheticEvent) {
    if (done) return;
    cancel.preventDefault();
    setSkipping(true);
  }

  return (
    <dialog ref={dialog} className={modal.dialog} onCancel={handleCancel} onClose={onClose} aria-labelledby="school-playback-title">
      <h2 id="school-playback-title" className={modal.title}>
        {schoolPhaseLabel(half, before.player.school)} {done ? "종료" : "진행 중"}
      </h2>

      <p className={modal.rank}>
        <strong>{last ? roundLabel(last) : "개막"}</strong>
        {last?.tournament && (
          <span>
            vs <TeamName code={last.tournament.opponent} /> {last.teamWon ? "승" : "패"}
          </span>
        )}
        <span>{shown}경기째</span>
      </p>

      <StatCards
        batting={isBatter ? batting : undefined}
        pitching={isBatter ? undefined : pitching}
        only={isBatter ? BATTER_CARDS : PITCHER_CARDS}
        pop={["안타", "홈런", "타점", "도루", "승", "탈삼진", "세이브"]}
      />

      {done ? (
        <TournamentResults records={finished} playerType={before.player.playerType} />
      ) : (
        <ul className={modal.highlights}>
          {played.length === 0 && <li className={modal.waiting}>대회가 시작됐어요</li>}
          {[...played]
            .slice(-VISIBLE_GAMES)
            .reverse()
            .map((entry) => (
              <li key={entry.gameNumber} className={entry.teamWon ? modal.special : modal.danger}>
                <span>{roundLabel(entry)}</span>
                {entry.teamWon ? "승" : "패"} · {gameLine(entry)}
              </li>
            ))}
        </ul>
      )}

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
            <button type="button" onClick={() => setSkipping(true)}>
              건너뛰기
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
