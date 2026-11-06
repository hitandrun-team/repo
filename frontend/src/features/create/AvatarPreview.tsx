"use client";

import { useEffect, useMemo, useState } from "react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import styles from "@/components/game.module.css";
import type { PitcherGear } from "@/engine";
import { AVATAR_WIDTH, AVATAR_HEIGHT, type AvatarSpec } from "@/lib/character/avatar";
import { CONFETTI, HIT_SPARK } from "@/lib/character/effects";
import { breathing, motionFor, poseAt } from "@/lib/character/poses";
import { EffectOverlay } from "./EffectOverlay";
import create from "./create.module.css";

type Props = {
  spec: AvatarSpec;
  effects: boolean;
  reducedMotion: boolean;
  celebrating: boolean;
  onCelebrated: () => void;
};

type Mode = "still" | "idle" | "action";

// 공을 맞히는 지점. 그림 좌표이고 왼손잡이는 좌우로 뒤집는다
const CONTACT: readonly [number, number] = [60, 36];
const SPARK_SCALE = 0.22;

// 실시간 미리보기. 처음에는 멈춰 있고, 버튼을 눌러야 움직인다
export function AvatarPreview({ spec, effects, reducedMotion, celebrating, onCelebrated }: Props) {
  const [mode, setMode] = useState<Mode>("still");
  const [time, setTime] = useState(0);
  const [spark, setSpark] = useState(false);
  const motion = useMemo(() => motionFor(spec.playerType, spec.gear), [spec.playerType, spec.gear]);
  const isBatter = spec.playerType === "batter";

  // 투구폼을 바꾸면 그 폼을 바로 한 번 던져 보인다. 렌더 중에 값을 비교하는 React 권장 방식이다
  const delivery = isBatter ? null : (spec.gear as PitcherGear).delivery;
  const [shownDelivery, setShownDelivery] = useState(delivery);
  if (delivery !== shownDelivery) {
    setShownDelivery(delivery);
    setMode(reducedMotion ? "still" : "action");
    setTime(reducedMotion ? motion.impact : 0);
  }

  useEffect(() => {
    if (mode === "still") return;
    let handle = 0;
    let start = 0;
    let shown = -1;
    let sparked = false;

    function tick(now: number) {
      start ||= now;
      const elapsed = (now - start) / 1000;
      if (mode === "action" && elapsed >= motion.duration) {
        setMode("still");
        setTime(0);
        return;
      }
      const frame = Math.floor(elapsed * 15);
      if (frame !== shown) {
        shown = frame;
        setTime(elapsed);
      }
      if (mode === "action" && isBatter && effects && !sparked && elapsed >= motion.impact) {
        sparked = true;
        setSpark(true);
      }
      handle = requestAnimationFrame(tick);
    }

    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [mode, motion, isBatter, effects]);

  // 움직임을 줄이는 설정이면 동작을 재생하지 않고 공을 놓는(맞히는) 순간만 보여 준다
  function playAction() {
    if (reducedMotion) {
      setMode("still");
      setTime(motion.impact);
      return;
    }
    setTime(0);
    setMode("action");
  }

  function playIdle() {
    setTime(0);
    setMode(reducedMotion ? "still" : "idle");
  }

  const pose = useMemo(() => {
    if (mode === "idle") return breathing(poseAt(motion, 0), time);
    return poseAt(motion, time);
  }, [mode, motion, time]);

  const contactX = spec.left ? AVATAR_WIDTH - CONTACT[0] : CONTACT[0];
  const sparkWidth = (HIT_SPARK.frameWidth * SPARK_SCALE * 100) / AVATAR_WIDTH;

  return (
    <div className={create.previewColumn}>
      <div className={create.preview}>
        <PlayerAvatar spec={spec} pose={pose} background className={create.previewAvatar} />
        {spark && (
          <EffectOverlay
            sheet={HIT_SPARK}
            style={{
              left: `${(contactX * 100) / AVATAR_WIDTH}%`,
              top: `${(CONTACT[1] * 100) / AVATAR_HEIGHT}%`,
              width: `${sparkWidth}%`,
              transform: spec.left ? "translate(-68%, -80%) scaleX(-1)" : "translate(-32%, -80%)",
            }}
            onDone={() => setSpark(false)}
          />
        )}
        {celebrating && <EffectOverlay sheet={CONFETTI} style={{ inset: 0, width: "100%" }} onDone={onCelebrated} />}
      </div>
      <div className={create.previewButtons}>
        <button type="button" className={mode !== "action" ? styles.segmentActive : undefined} aria-pressed={mode !== "action"} onClick={playIdle}>
          ▶ 대기
        </button>
        <button type="button" className={mode === "action" ? styles.segmentActive : undefined} aria-pressed={mode === "action"} onClick={playAction}>
          ▶ {isBatter ? "스윙" : "투구"}
        </button>
      </div>
    </div>
  );
}
