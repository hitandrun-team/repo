"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ImportSaveButton } from "@/components/ImportSaveButton";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { specOfPlayer, type AvatarSpec } from "@/lib/character/avatar";
import { breathing, motionFor, poseAt, type Pose } from "@/lib/character/poses";
import { randomAppearance } from "@/lib/character/random";
import { useGame } from "@/store/GameProvider";
import home from "./home.module.css";

// 서 있다가 스윙(투구)하기를 되풀이한다 (초)
const IDLE_SECONDS = 2.6;
const FPS = 15;

// 커리어가 없을 때 보여 줄 선수. 그림만 바뀌므로 Math.random을 써도 된다
function sampleSpec(): AvatarSpec {
  const { look, gear } = randomAppearance();
  const batter = Math.random() < 0.6;
  return { playerType: batter ? "batter" : "pitcher", look, gear: batter ? gear.batter : gear.pitcher, left: Math.random() < 0.25 };
}

function HeroPlayer({ spec }: { spec: AvatarSpec }) {
  const motion = useMemo(() => motionFor(spec.playerType, spec.gear), [spec.playerType, spec.gear]);
  const standing = useMemo(() => poseAt(motion, 0), [motion]);
  const [pose, setPose] = useState<Pose>(standing);

  useEffect(() => {
    // 움직임을 줄이는 설정이면 서 있는 그림만 보여 준다
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let handle = 0;
    let start = 0;
    let shown = -1;
    const cycle = IDLE_SECONDS + motion.duration;
    function tick(now: number) {
      start ||= now;
      const elapsed = (now - start) / 1000;
      const frame = Math.floor(elapsed * FPS);
      if (frame !== shown) {
        shown = frame;
        const time = elapsed % cycle;
        setPose(time < IDLE_SECONDS ? breathing(standing, time) : poseAt(motion, time - IDLE_SECONDS));
      }
      handle = requestAnimationFrame(tick);
    }
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [motion, standing]);

  return <PlayerAvatar spec={spec} pose={pose} />;
}

// 내야 다이아몬드: 베이스 네 개, 마운드, 파울 라인, 외야 펜스
function Diamond() {
  return (
    <svg className={home.diamond} viewBox="0 0 240 240" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M120 40 C 185 40 230 85 230 120" strokeDasharray="4 6" />
      <path d="M120 200 L 20 100 M120 200 L 220 100" />
      <path d="M120 200 L 165 155 L 120 110 L 75 155 Z" />
      <circle cx="120" cy="155" r="9" />
      <rect x="114" y="194" width="12" height="12" transform="rotate(45 120 200)" fill="currentColor" />
      <rect x="160" y="150" width="10" height="10" transform="rotate(45 165 155)" fill="currentColor" />
      <rect x="115" y="105" width="10" height="10" transform="rotate(45 120 110)" fill="currentColor" />
      <rect x="70" y="150" width="10" height="10" transform="rotate(45 75 155)" fill="currentColor" />
    </svg>
  );
}

// 홈 맨 위의 경기장. 커리어가 있으면 내 선수가, 없으면 무작위 선수가 타석(마운드)에 선다
export function HomeHero() {
  const { store } = useGame();
  const router = useRouter();
  const { game } = store;
  const [sample] = useState(sampleSpec);
  const spec = useMemo(() => (game ? specOfPlayer(game.player) : sample), [game, sample]);

  return (
    <section className={home.hero}>
      <Diamond />
      <div className={home.heroText}>
        <p className={home.kicker}>플레이볼 · 1회초</p>
        <h1 className={home.heroTitle}>
          고3 전국 대회부터
          <br />
          은퇴 경기까지,
          <br />한 선수의 야구 인생
        </h1>
        <p className={home.lead}>훈련·출전·이적, 내가 고른 선택이 쌓여 커리어가 달라져요.</p>
        <div className={home.heroActions}>
          {store.ready && !game && (
            <>
              <Link href="/create" className={home.cta}>
                선수 만들기 <span aria-hidden="true">→</span>
              </Link>
              <ImportSaveButton className={home.ghost} onImported={() => router.push("/play")} />
            </>
          )}
          {game?.careerStatus === "active" && (
            <Link href="/play" className={home.cta}>
              이어하기 <span aria-hidden="true">→</span>
            </Link>
          )}
          {game?.careerStatus === "retired" && (
            <Link href="/career" className={home.cta}>
              커리어 요약 보기 <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      </div>
      <div className={home.heroPlayer}>{store.ready && <HeroPlayer key={game?.seed ?? "sample"} spec={spec} />}</div>
    </section>
  );
}
