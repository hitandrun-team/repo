"use client";

import { useEffect, useRef } from "react";
import stages from "@/content/ceremonyScenes.json";
import type { Look } from "@/engine";
import { drawCeremonyFlash, SIGNING_WALL_MARKS } from "@/lib/character/ceremony";
import { drawCeremonyActor } from "@/lib/character/avatar";
import styles from "./CeremonyScene.module.css";

type Props = { look: Look; scene: string; playing: boolean; label: string; teamCode?: string };

// 무대 위에 얼굴부터 옷까지 같은 격자로 그린 인물을 올린다. 게임 난수는 건드리지 않는다.
export function CeremonyScene({ look, scene, playing, label, teamCode }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    let handle = 0, start: number | null = null, cancelled = false;
    const sheet = new Image();
    const stage = stages[scene as keyof typeof stages];
    const foreground = stage ? new Image() : null;
    const emblem = scene === "handshake" && teamCode ? new Image() : null;
    let emblemReady = false;
    let foregroundReady = false;
    const actor = document.createElement("canvas"); actor.width = 160; actor.height = 96;
    const actorContext = actor.getContext("2d");
    if (!actorContext) return;
    let previousIndex = -1;
    const drawActor = (appearance: Look, time: number, x: number, flip = false) => {
      const pixels = drawCeremonyActor(appearance, time, scene === "handshake");
      actorContext.clearRect(0, 0, 160, 96);
      actorContext.putImageData(new ImageData(new Uint8ClampedArray(pixels.data.buffer as ArrayBuffer), 96, 96), 0, 0);
      ctx.save(); ctx.translate(x, 0);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(actor, 0, 0, 96, 96, -48, 0, 96, 96); ctx.restore();
    };
    const render = (now: number) => {
      if (cancelled) return;
      start ??= now;
      const index = playing ? Math.min(37, Math.floor((now - start) / 1000 * 12)) : 25;
      if (index !== previousIndex) {
        previousIndex = index;
        const t = index / 12;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, 160, 96);
        ctx.drawImage(sheet, (index % 8) * 160, Math.floor(index / 8) * 96, 160, 96, 0, 0, 160, 96);
        if (emblemReady && emblem) {
          for (const { x, y } of SIGNING_WALL_MARKS) ctx.drawImage(emblem, x, y, 8, 8);
        }
        const walk = scene === "handshake" ? Math.round(24 * (1 - Math.min(1, t / .55))) : 0;
        drawActor(look, t, scene === "handshake" ? 56 - walk : stage?.actorX ?? 50);
        if (foregroundReady && foreground) ctx.drawImage(foreground, 0, 0);
        if (scene === "handshake") {
          drawActor({ ...look, hair: 0, hairColor: 0 }, t, 104 + walk, true);
          // 인물 위에만 촬영 효과를 합성한다. 건너뛰기·동작 줄이기에는 그리지 않는다.
          if (playing) {
            const flash = drawCeremonyFlash(t);
            if (flash) {
              actorContext.putImageData(new ImageData(new Uint8ClampedArray(flash.data.buffer as ArrayBuffer), 160, 96), 0, 0);
              ctx.drawImage(actor, 0, 0);
            }
          }
        }
      }
      if (playing && index < 37) handle = requestAnimationFrame(render);
    };
    const loaded = (asset: HTMLImageElement) => new Promise<boolean>((resolve) => {
      asset.onload = () => resolve(true); asset.onerror = () => resolve(false);
    });
    const ready = Promise.all([loaded(sheet), foreground ? loaded(foreground) : Promise.resolve(false), emblem ? loaded(emblem) : Promise.resolve(false)]);
    ready.then(([backgroundLoaded, frontLoaded, markLoaded]) => {
      foregroundReady = frontLoaded;
      emblemReady = markLoaded;
      if (!cancelled && backgroundLoaded) handle = requestAnimationFrame(render);
    });
    sheet.src = `/fx/ceremonies/${scene}.png`;
    if (foreground) foreground.src = `/fx/ceremonies/foregrounds/${scene}.png`;
    if (emblem) emblem.src = `/teams/${teamCode}.png`;
    return () => { cancelled = true; cancelAnimationFrame(handle); sheet.onload = null; sheet.onerror = null; if (foreground) { foreground.onload = null; foreground.onerror = null; } if (emblem) { emblem.onload = null; emblem.onerror = null; } };
  }, [look, scene, playing, teamCode]);
  return <canvas ref={canvas} width={160} height={96} className={styles.scene} role="img" aria-label={label} />;
}
