"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ImportSaveButton } from "@/components/ImportSaveButton";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { findTeam } from "@/content/teams";
import { schoolPhaseLabel } from "@/content/highSchool";
import { levelLabel, PHASE_LABELS } from "@/content/labels";
import { FORCED_RETIREMENT_AGE, START_AGE, isHighSchool, type GameState } from "@/engine";
import { specOfPlayer, type AvatarSpec } from "@/lib/character/avatar";
import { motionFor, poseAt, type Pose } from "@/lib/character/poses";
import { randomAppearance } from "@/lib/character/random";
import { seasonProgress } from "@/lib/timeline";
import { useGame } from "@/store/GameProvider";
import home from "./home.module.css";

// 첫 화면이 뜨고 이만큼 서 있다가 한 번만 스윙(투구)한다 (초). 되풀이하지 않는다
const IDLE_SECONDS = 1.2;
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
    function tick(now: number) {
      start ||= now;
      const elapsed = (now - start) / 1000 - IDLE_SECONDS;
      if (elapsed > motion.duration) {
        setPose(standing);
        return;
      }
      const frame = Math.floor(elapsed * FPS);
      if (elapsed >= 0 && frame !== shown) {
        shown = frame;
        setPose(poseAt(motion, elapsed));
      }
      handle = requestAnimationFrame(tick);
    }
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [motion, standing]);

  return <PlayerAvatar spec={spec} pose={pose} className={home.cardPlayer} />;
}

// 기록지의 타석 칸. 베이스 네 개를 잇는 다이아몬드에, 지금 시즌이 얼마나 지났는지를 빨간 실밥으로 그린다.
// 홈에서 1루, 2루, 3루를 돌아 홈으로 들어오면 한 시즌이 끝난다
const BASES: [number, number][] = [
  [100, 178],
  [178, 100],
  [100, 22],
  [22, 100],
  [100, 178],
];

function basePath(progress: number): string {
  const total = progress * 4;
  const points: [number, number][] = [BASES[0]];
  for (let leg = 0; leg < 4 && leg < total; leg++) {
    const [x1, y1] = BASES[leg];
    const [x2, y2] = BASES[leg + 1];
    const part = Math.min(1, total - leg);
    points.push([x1 + (x2 - x1) * part, y1 + (y2 - y1) * part]);
  }
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");
}

function ScoreDiamond({ progress }: { progress: number | null }) {
  return (
    <svg className={home.cardDiamond} viewBox="0 0 200 200" fill="none" aria-hidden="true">
      <path d="M100 178 L178 100 L100 22 L22 100 Z" className={home.cardBaseline} />
      {BASES.slice(1, 4).map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - 5} y={y - 5} width="10" height="10" transform={`rotate(45 ${x} ${y})`} className={home.cardBase} />
      ))}
      <path d="M93 178 L100 171 L107 178 L107 185 L93 185 Z" className={home.cardBase} />
      {progress !== null && progress > 0 && <path d={basePath(progress)} className={home.cardStitch} />}
    </svg>
  );
}

type CardFacts = { title: string; meta: string; progress: number | null; progressLabel: string; cells: [string, string][] };

function factsOf(game: GameState | null): CardFacts {
  if (!game) {
    return {
      title: "새 선수",
      meta: "고3 · 전국 대회 4개",
      progress: null,
      progressLabel: "",
      cells: [
        ["시작", `만 ${START_AGE - 1}세`],
        ["프로 데뷔", `만 ${START_AGE}세`],
        ["늦어도 은퇴", `만 ${FORCED_RETIREMENT_AGE}세`],
      ],
    };
  }
  const school = isHighSchool(game);
  const retired = game.careerStatus === "retired";
  return {
    title: game.player.name,
    meta: `${findTeam(game.teamCode)?.name ?? ""} · ${school ? "고3" : levelLabel(game.level, game.teamCode)}`,
    progress: retired ? null : seasonProgress(game.phase),
    progressLabel: retired ? "은퇴" : school ? schoolPhaseLabel(game.phase, game.player.school) : PHASE_LABELS[game.phase],
    cells: [
      ["OVR", String(game.ovr)],
      ["나이", `만 ${game.age}세`],
      [retired ? "시즌" : "연차", retired ? `${game.history.length}시즌` : school ? "입단 전" : `${game.history.length + 1}년차`],
    ],
  };
}

// 홈 맨 위. 왼쪽은 무엇을 하는 게임인지, 오른쪽은 내 선수의 기록지 한 장(커리어가 없으면 무작위 선수)
export function HomeHero() {
  const { store } = useGame();
  const router = useRouter();
  const { game } = store;
  const [sample] = useState(sampleSpec);
  const spec = useMemo(() => (game ? specOfPlayer(game.player) : sample), [game, sample]);
  const facts = factsOf(game);
  const kicker = game && !isHighSchool(game) && game.careerStatus === "active" ? `${game.year}년 시즌` : "야구 선수 커리어 시뮬레이션";

  return (
    <section className={home.hero} aria-labelledby="home-hero-title">
      <div className={home.heroText}>
        <p className={home.kicker}>{kicker}</p>
        <h1 id="home-hero-title" className={home.heroTitle}>
          고3 대회부터 은퇴 경기까지, 한 선수의 야구 인생을 기록해요
        </h1>
        <p className={home.lead}>훈련과 출전, 이적을 고를 때마다 시즌 기록이 한 줄씩 쌓이고, 그 기록이 커리어가 돼요.</p>
        <div className={home.heroActions}>
          {store.ready && !game && (
            <>
              <Link href="/create" className={home.cta}>
                선수 만들기
              </Link>
              <ImportSaveButton className={home.ghost} onImported={() => router.push("/play")} />
            </>
          )}
          {game?.careerStatus === "active" && (
            <>
              <Link href="/play" className={home.cta}>
                이어하기
              </Link>
              <Link href="/career" className={home.ghost}>
                커리어 기록
              </Link>
            </>
          )}
          {game?.careerStatus === "retired" && (
            <>
              <Link href="/career" className={home.cta}>
                커리어 요약 보기
              </Link>
              <Link href="/team" className={home.ghost}>
                내 구단
              </Link>
            </>
          )}
        </div>
      </div>

      <figure className={home.card} aria-label={`${facts.title} 기록지`}>
        <header className={home.cardHead}>
          <span>
            <strong>{facts.title}</strong>
            <span>{facts.meta}</span>
          </span>
        </header>
        <div className={home.cardField}>
          <ScoreDiamond progress={facts.progress} />
          <div className={home.cardStage}>{store.ready && <HeroPlayer key={game?.seed ?? "sample"} spec={spec} />}</div>
          {facts.progressLabel && <span className={home.cardPhase}>{facts.progressLabel}</span>}
        </div>
        <dl className={home.cardCells}>
          {facts.cells.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </figure>
    </section>
  );
}
