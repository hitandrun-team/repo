"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import type { EffectSheet } from "@/lib/character/effects";
import styles from "./EffectOverlay.module.css";

// loop면 끝나도 처음부터 다시 재생하고 onDone을 부르지 않는다. delay(밀리초)만큼 기다렸다가 시작한다
type Props = { sheet: EffectSheet; style?: CSSProperties; onDone?: () => void; loop?: boolean; delay?: number; className?: string };

// pixelfx로 미리 뽑은 효과를 한 번 재생한다. 그림이 없거나 끝나면 onDone을 부른다
export function EffectOverlay({ sheet, style, onDone, loop = false, delay = 0, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const image = new Image();
    let handle = 0;
    let shown = -1;

    function tick(now: number, start: number) {
      const played = Math.floor(((now - start - delay) / 1000) * sheet.fps);
      if (played < 0) {
        handle = requestAnimationFrame((next) => tick(next, start));
        return;
      }
      if (played >= sheet.frames && !loop) {
        done.current?.();
        return;
      }
      const frame = played % sheet.frames;
      if (frame !== shown && context) {
        shown = frame;
        const { frameWidth: w, frameHeight: h, columns } = sheet;
        context.clearRect(0, 0, w, h);
        context.drawImage(image, (frame % columns) * w, Math.floor(frame / columns) * h, w, h, 0, 0, w, h);
      }
      handle = requestAnimationFrame((next) => tick(next, start));
    }

    image.onload = () => {
      handle = requestAnimationFrame((now) => tick(now, now));
    };
    image.onerror = () => done.current?.();
    image.src = sheet.src;
    return () => {
      image.onload = null;
      cancelAnimationFrame(handle);
    };
  }, [sheet, loop, delay]);

  return (
    <canvas
      ref={canvas}
      width={sheet.frameWidth}
      height={sheet.frameHeight}
      className={className ? `${styles.effect} ${className}` : styles.effect}
      style={style}
      aria-hidden="true"
    />
  );
}
