"use client";

import { useEffect, useRef } from "react";
import type { Look } from "@/engine";
import { drawCeremonyHead } from "@/lib/character/avatar";
import styles from "./CeremonyScene.module.css";

type Props = { look: Look; scene: string; playing: boolean; label: string };

// pixelfx로 내보낸 프레임 위에 실제 선수 얼굴을 합성한다. 화면의 시간은 게임 난수를 건드리지 않는다.
export function CeremonyScene({ look, scene, playing, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    let handle = 0, start: number | null = null, cancelled = false;
    const sheet = new Image();
    const head = (appearance: Look) => {
      const pixels = drawCeremonyHead(appearance);
      const c = document.createElement("canvas"); c.width = 64; c.height = 64;
      c.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(pixels.data.buffer as ArrayBuffer), 64, 64), 0, 0);
      return c;
    };
    const player = head(look);
    const manager = head({ ...look, hair: 0, hairColor: 0 });
    const render = (now: number) => {
      if (cancelled) return;
      start ??= now;
      const index = playing ? Math.min(37, Math.floor((now - start) / 1000 * 12)) : 25;
      const t = index / 12;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 160, 96);
      ctx.drawImage(sheet, (index % 8) * 160, Math.floor(index / 8) * 96, 160, 96, 0, 0, 160, 96);
      const walk = scene === "handshake" ? Math.round(12 * (1 - Math.min(1, t / .55))) : 0;
      ctx.drawImage(player, 0, 0, 64, 32, (scene === "handshake" ? 44 - walk : 50) - 32, 6, 64, 32);
      if (scene === "handshake") {
        ctx.save(); ctx.translate(116 + walk, 0); ctx.scale(-1, 1);
        ctx.drawImage(manager, 0, 0, 64, 32, -32, 6, 64, 32); ctx.restore();
      }
      if (playing && index < 37) handle = requestAnimationFrame(render);
    };
    sheet.onload = () => { if (!cancelled) handle = requestAnimationFrame(render); };
    sheet.src = `/fx/ceremonies/${scene}.png`;
    return () => { cancelled = true; cancelAnimationFrame(handle); sheet.onload = null; };
  }, [look, scene, playing]);
  return <canvas ref={canvas} width={160} height={96} className={styles.scene} role="img" aria-label={label} />;
}
