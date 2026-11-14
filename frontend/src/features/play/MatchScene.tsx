"use client";

import { useEffect, useRef } from "react";
import type { Player } from "@/engine";
import { useReducedMotion } from "@/lib/motion";
import { createMatchBuffers, drawMatchActors, MATCH_CONTACT, MATCH_HEIGHT, MATCH_WIDTH, matchBall, matchFrameAt } from "@/lib/character/match";
import styles from "./MatchScene.module.css";

type Props = { player: Player; playing: boolean; fast: boolean };

export function MatchScene({ player, playing, fast }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const background = new Image(), ball = new Image();
    const actors = document.createElement("canvas");
    actors.width = MATCH_WIDTH;
    actors.height = MATCH_HEIGHT;
    const actorContext = actors.getContext("2d");
    if (!actorContext) return;
    const buffers = createMatchBuffers();
    let cancelled = false, request = 0, previous = 0, lastFrame = -1;
    const moving = playing && !reducedMotion;
    function draw() {
      if (cancelled || !context || !actorContext) return;
      const frame = reducedMotion ? 0 : matchFrameAt(elapsed.current);
      if (frame === lastFrame) return;
      lastFrame = frame;
      context.imageSmoothingEnabled = false;
      context.clearRect(0, 0, MATCH_WIDTH, MATCH_HEIGHT);
      if (background.complete && background.naturalWidth) context.drawImage(background, 0, 0);
      const image = drawMatchActors(buffers, player, frame);
      actorContext.putImageData(new ImageData(new Uint8ClampedArray(image.data.buffer as ArrayBuffer), MATCH_WIDTH, MATCH_HEIGHT), 0, 0);
      context.drawImage(actors, 0, 0);
      const position = matchBall(player, frame);
      if (position && ball.complete && ball.naturalWidth) {
        context.drawImage(ball, 0, 0, 16, 16, Math.round(position[0]) - 8, Math.round(position[1]) - 8, 16, 16);
        if (frame >= MATCH_CONTACT && frame < MATCH_CONTACT + 3) {
          const contact = matchBall(player, MATCH_CONTACT)!;
          context.drawImage(ball, (frame - MATCH_CONTACT + 1) * 16, 0, 16, 16, Math.round(contact[0]) - 8, Math.round(contact[1]) - 8, 16, 16);
        }
      }
    }
    function tick(now: number) {
      if (cancelled) return;
      if (previous) elapsed.current += Math.min(100, now - previous) * (fast ? 1.6 : 1);
      previous = now;
      draw();
      request = requestAnimationFrame(tick);
    }
    function visibility() {
      cancelAnimationFrame(request);
      previous = 0;
      if (moving && !document.hidden) request = requestAnimationFrame(tick);
    }
    const loaded = () => { lastFrame = -1; draw(); };
    background.onload = loaded;
    ball.onload = loaded;
    background.src = "/fx/match/stadium.png";
    ball.src = "/fx/match/ball.png";
    draw();
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelled = true;
      cancelAnimationFrame(request);
      document.removeEventListener("visibilitychange", visibility);
      background.onload = null;
      ball.onload = null;
    };
  }, [player, playing, fast, reducedMotion]);

  const batter = player.playerType === "batter";
  return (
    <figure className={styles.scene}>
      <div className={styles.field}>
        <canvas ref={canvas} width={MATCH_WIDTH} height={MATCH_HEIGHT} role="img" aria-label={`${player.name} 선수${batter ? "가 상대 투수의 공을 치는" : "가 상대 타자에게 공을 던지는"} 픽셀 경기장 연출`} />
      </div>
      <figcaption>
        <span><strong>{player.name}</strong> · {batter ? "타석" : "마운드"}</span>
        <span>경기장 연출</span>
      </figcaption>
    </figure>
  );
}
