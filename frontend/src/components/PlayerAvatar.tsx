"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  AVATAR_HEIGHT,
  AVATAR_WIDTH,
  createAvatarBuffers,
  drawAvatar,
  type AvatarBuffers,
  type AvatarSpec,
} from "@/lib/character/avatar";
import { motionFor, poseAt, type Pose } from "@/lib/character/poses";
import styles from "./PlayerAvatar.module.css";

export type AvatarCrop = { x: number; y: number; width: number; height: number };

// 머리와 어깨만 보여 주는 영역. 왼손잡이는 좌우가 뒤집힌다
export const BUST_CROP: AvatarCrop = { x: 42, y: 14, width: 72, height: 72 };

type Props = {
  spec: AvatarSpec;
  // 없으면 서 있는 자세
  pose?: Pose;
  background?: boolean;
  crop?: AvatarCrop;
  className?: string;
};

// 선수 그림 한 장. 경기·커리어·선수 생성 화면이 함께 쓴다. 캔버스는 브라우저에서만 그린다
export function PlayerAvatar({ spec, pose, background = false, crop, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const buffers = useRef<AvatarBuffers | null>(null);
  const standing = useMemo(() => poseAt(motionFor(spec.playerType, spec.gear), 0), [spec.playerType, spec.gear]);
  const area = crop ?? { x: 0, y: 0, width: AVATAR_WIDTH, height: AVATAR_HEIGHT };
  const left = spec.left ? AVATAR_WIDTH - area.x - area.width : area.x;

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    buffers.current ??= createAvatarBuffers();
    const frame = drawAvatar(buffers.current, spec, pose ?? standing, { background });
    const pixels = new Uint8ClampedArray(frame.data.buffer as ArrayBuffer);
    context.clearRect(0, 0, area.width, area.height);
    context.putImageData(new ImageData(pixels, frame.width, frame.height), -left, -area.y);
  }, [spec, pose, standing, background, left, area.y, area.width, area.height]);

  return (
    <canvas
      ref={canvas}
      width={area.width}
      height={area.height}
      className={`${styles.avatar} ${className ?? ""}`}
      role="img"
      aria-label="선수 그림"
    />
  );
}
