"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { EffectOverlay } from "@/components/EffectOverlay";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { CONFERENCE_LABELS, conferenceOf } from "@/content/teams";
import type { GameState } from "@/engine";
import { FIREWORKS } from "@/lib/character/effects";
import modal from "./modal.module.css";

type Props = { game: GameState; onClose: () => void };

// 밤하늘에 불꽃 세 개를 엇갈려 터뜨린다. 위치는 무대 기준 퍼센트, delay는 밀리초
const BURSTS = [
  { left: "22%", top: "-8%", width: "62%", delay: 0 },
  { left: "78%", top: "-4%", width: "58%", delay: 1200 },
  { left: "50%", top: "-18%", width: "76%", delay: 2300 },
];

// 메이저리그에서 리그 MVP를 받으면 시즌 결산 전에 뜨는 축하 팝업.
// 불꽃놀이와 트로피는 pixelfx(아티팩트 제작 기술)로 미리 뽑은 그림이다
export function MvpCelebration({ game, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const record = game.history[game.history.length - 1];
  const conference = conferenceOf(record.teamCode);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={`${modal.dialog} ${modal.celebration}`} onClose={onClose} aria-labelledby="mvp-title">
      <div className={modal.celebrationStage}>
        {!reducedMotion &&
          BURSTS.map(({ delay, ...place }) => (
            <EffectOverlay key={delay} sheet={FIREWORKS} loop delay={delay} style={{ ...place, transform: "translateX(-50%)" }} />
          ))}
        <Image src="/ui/trophy.png" alt="" width={96} height={96} unoptimized loading="eager" className={modal.trophy} />
      </div>
      <span className={modal.resultGood}>메이저리그</span>
      <h2 id="mvp-title" className={modal.title}>
        {conference ? CONFERENCE_LABELS[conference] : "리그"} MVP!
      </h2>
      <p>
        {record.year}년 <TeamName code={record.teamCode} />의 {game.player.name} 선수가 리그 최고의 선수로 뽑혔어요.
      </p>
      <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
        시즌 결산 보기
      </button>
    </dialog>
  );
}
