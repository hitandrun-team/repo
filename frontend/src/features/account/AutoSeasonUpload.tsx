"use client";

import { useEffect, useRef, useState } from "react";
import { createSave } from "@/storage/saveFile";
import { withSession, pushCareer, serverClient } from "@/storage/remote";
import { useGame } from "@/store/GameProvider";
import { saveSession, useSession } from "@/store/session";

// 시즌이 끝날 때마다(history.length 증가) pushCareer를 자동으로 호출한다.
// history 전체를 올리므로, 이전에 실패한 시즌도 다음 시즌 종료 시 함께 재시도된다.
// 앱 로드·복원 시에는 베이스라인만 잡고 업로드하지 않는다.
export function AutoSeasonUpload() {
  const { store } = useGame();
  const { game, createdWith, actions } = store;
  const session = useSession();
  const [client] = useState(() => serverClient());

  const prevCount = useRef<number | null>(null);
  const prevPhase = useRef<string | null>(null);
  const stateRef = useRef({ game, createdWith, actions, session });
  useEffect(() => { stateRef.current = { game, createdWith, actions, session }; }, [game, createdWith, actions, session]);

  useEffect(() => {
    if (!store.ready) return;
    const count = game?.history.length ?? 0;

    if (prevCount.current === null) {
      prevCount.current = count;
      return;
    }

    if (count <= prevCount.current) return;
    prevCount.current = count;

    const { game: g, createdWith: cw, actions: acts, session: sess } = stateRef.current;
    if (!client || !g || !cw) return;
    if (sess === null && client.userId === null) return;

    const authedClient = sess ? withSession(client, sess, saveSession) : client;
    pushCareer(authedClient, createSave(cw, acts, g));
  }, [store.ready, game?.history.length, client]);

  // phase가 바뀔 때마다(preseason→first_half→allstar→second_half→postseason→wrap_up) 중간 세이브 업로드.
  // preseason으로 돌아오는 것(= 시즌 종료)은 위 effect가 처리하므로 스킵
  useEffect(() => {
    if (!store.ready) return;
    const phase = game?.phase ?? null;

    if (prevPhase.current === null) {
      prevPhase.current = phase;
      return;
    }

    if (phase === prevPhase.current) return;
    prevPhase.current = phase;

    if (phase === "preseason") return;

    const { game: g, createdWith: cw, actions: acts, session: sess } = stateRef.current;
    if (!client || !g || !cw) return;
    if (sess === null && client.userId === null) return;

    const authedClient = sess ? withSession(client, sess, saveSession) : client;
    pushCareer(authedClient, createSave(cw, acts, g));
  }, [store.ready, game?.phase, client]);

  return null;
}
