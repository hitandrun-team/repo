"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EffectOverlay } from "@/components/EffectOverlay";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { CONFERENCE_LABELS, conferenceOf } from "@/content/teams";
import { findAward, MLB_CELEBRATION_AWARDS } from "@/content/awards";
import { useReducedMotion } from "@/lib/motion";
import type { GameState } from "@/engine";
import { specOfPlayer } from "@/lib/character/avatar";
import { FIREWORKS } from "@/lib/character/effects";
import { TROPHY_POSES } from "@/lib/character/poses";
import modal from "./modal.module.css";

type Props = { game: GameState; onClose: () => void };

// 밤하늘에 불꽃 세 개를 엇갈려 터뜨린다. 위치는 무대 기준 퍼센트, delay는 밀리초
const BURSTS = [
  { left: "22%", top: "-8%", width: "62%", delay: 0 },
  { left: "78%", top: "-4%", width: "58%", delay: 1200 },
  { left: "50%", top: "-18%", width: "76%", delay: 2300 },
];

// 트로피를 흔들어 올리는 빠르기 (밀리초)
const PUMP_MS = 420;

// 메이저리그 주요 개인상을 받으면 시즌 결산 전에 뜨는 축하 팝업.
// 불꽃놀이는 pixelfx(아티팩트 제작 기술)로 미리 뽑은 그림이고, 내 선수가 트로피를 들어 올린다
export function MvpCelebration({ game, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reducedMotion = useReducedMotion();
  const closed = useRef(false);
  const [frame, setFrame] = useState(TROPHY_POSES.length - 1);
  const record = game.history[game.history.length - 1];
  const conference = conferenceOf(record.teamCode);
  const awards = record.awards.filter((code) => MLB_CELEBRATION_AWARDS.has(code)).map((code) => findAward(code)?.name ?? code);
  // 축하 그림은 방향을 하나로 둔다. 트로피가 오른손 쪽 위로 올라간다
  const spec = useMemo(() => ({ ...specOfPlayer(game.player), left: false, holding: "trophy" as const }), [game.player]);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = setInterval(() => setFrame((value) => (value + 1) % TROPHY_POSES.length), PUMP_MS);
    return () => clearInterval(timer);
  }, [reducedMotion]);

  return (
    <dialog ref={dialog} className={`${modal.dialog} ${modal.celebration}`} onClose={() => { if (!closed.current) { closed.current = true; onClose(); } }} aria-labelledby="mvp-title">
      <div className={modal.celebrationStage}>
        {!reducedMotion &&
          BURSTS.map(({ delay, ...place }) => (
            <EffectOverlay key={delay} sheet={FIREWORKS} loop delay={delay} style={{ ...place, transform: "translateX(-50%)" }} />
          ))}
        <PlayerAvatar spec={spec} pose={TROPHY_POSES[frame]} className={modal.mvpPlayer} />
      </div>
      <span className={modal.resultGood}>메이저리그</span>
      <h2 id="mvp-title" className={modal.title}>
        {awards.join(" · ")}
      </h2>
      <p>
        {record.year}년 {conference ? CONFERENCE_LABELS[conference] : "메이저리그"}에서 <TeamName code={record.teamCode} />의 {game.player.name} 선수가 수상했어요.
      </p>
      <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
        시즌 결산 보기
      </button>
    </dialog>
  );
}
