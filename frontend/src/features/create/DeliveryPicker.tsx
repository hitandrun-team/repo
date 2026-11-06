"use client";

import { useEffect, useMemo, useState } from "react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { DELIVERY_LABELS } from "@/content/appearance";
import { DELIVERIES, type Delivery, type PitcherGear } from "@/engine";
import type { AvatarSpec } from "@/lib/character/avatar";
import { motionFor, poseAt, type Motion } from "@/lib/character/poses";
import create from "./create.module.css";

type Props = {
  spec: AvatarSpec;
  reducedMotion: boolean;
  selected: Delivery;
  onSelect: (delivery: Delivery) => void;
};

// 네 폼이 같은 박자로 다시 시작하도록 가장 긴 동작보다 조금 길게 잡았다
const LOOP_SECONDS = 2.6;
const FPS = 15;

type Option = { delivery: Delivery; spec: AvatarSpec; motion: Motion };

// 투구폼 고르기. 지금 꾸민 선수가 폼마다 계속 던지는 모습을 보여 준다
export function DeliveryPicker({ spec, reducedMotion, selected, onSelect }: Props) {
  const [time, setTime] = useState(0);

  const options = useMemo<Option[]>(
    () =>
      DELIVERIES.map((delivery) => {
        const gear: PitcherGear = { ...(spec.gear as PitcherGear), delivery };
        return { delivery, spec: { ...spec, gear }, motion: motionFor("pitcher", gear) };
      }),
    [spec],
  );

  // 시계 하나로 네 그림을 함께 움직인다. 초당 15장일 때만 다시 그린다
  useEffect(() => {
    if (reducedMotion) return;
    let handle = 0;
    let start = 0;
    let shown = -1;

    function tick(now: number) {
      start ||= now;
      const elapsed = ((now - start) / 1000) % LOOP_SECONDS;
      const frame = Math.floor(elapsed * FPS);
      if (frame !== shown) {
        shown = frame;
        setTime(elapsed);
      }
      handle = requestAnimationFrame(tick);
    }

    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [reducedMotion]);

  return (
    <div className={create.deliveries}>
      {options.map((option) => (
        <button
          key={option.delivery}
          type="button"
          className={create.delivery}
          aria-pressed={selected === option.delivery}
          aria-label={DELIVERY_LABELS[option.delivery]}
          onClick={() => onSelect(option.delivery)}
        >
          {/* 움직임을 줄이는 설정이면 공을 놓는 순간에 멈춰 둔다 */}
          <PlayerAvatar spec={option.spec} pose={poseAt(option.motion, reducedMotion ? option.motion.impact : time)} background />
          <span>{DELIVERY_LABELS[option.delivery]}</span>
        </button>
      ))}
    </div>
  );
}
