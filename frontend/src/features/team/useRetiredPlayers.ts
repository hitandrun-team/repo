"use client";

// 서버에서 내 은퇴 선수를 불러온다. 목록을 받은 뒤 선수마다 세이브를 읽어서 그림과 최고 OVR을 채운다.
// 세이브를 못 읽은 선수도 목록에는 남기고(이름·포지션만), 몇 명이 빠졌는지 알려 준다

import { useCallback, useEffect, useRef, useState } from "react";
import { retiredPlayer, sortRetired, type RetiredPlayer } from "@/lib/myTeam";
import { retiredCareerSave, retiredCareers, serverErrorMessage, type ServerClient } from "@/storage/remote";

export type RetiredLoad =
  | { status: "loading" }
  | { status: "error"; message: string; authRequired: boolean }
  | { status: "ready"; players: RetiredPlayer[]; missingSaves: number };

export function useRetiredPlayers(client: ServerClient): { load: RetiredLoad; reload: () => void } {
  const [load, setLoad] = useState<RetiredLoad>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  // 항상 최신 client를 가리키도록 ref로 추적한다
  const clientRef = useRef(client);
  useEffect(() => { clientRef.current = client; }, [client]);
  const { baseUrl, userId } = client;

  useEffect(() => {
    let alive = true;
    // effect 실행 시점의 최신 client에서 snapshot — accessToken과 refresh는 deps에서 제외:
    // refresh 함수 참조 변경이 effect 재실행을 유발하면 token rotation 직후 중복 요청 발생
    const { accessToken, fetch, refresh } = clientRef.current;
    const target: ServerClient = { baseUrl, userId, accessToken, fetch, refresh };
    (async () => {
      const list = await retiredCareers(target);
      if (!alive) return;
      if (!list.ok) {
        setLoad({ status: "error", message: serverErrorMessage(list.error), authRequired: list.error.kind === "http" && list.error.status === 401 });
        return;
      }
      const saves = await Promise.all(list.value.map((row) => retiredCareerSave(target, row.id)));
      if (!alive) return;
      const players = list.value.map((row, index) => {
        const save = saves[index];
        return retiredPlayer(row, save.ok ? save.value.state : null);
      });
      setLoad({ status: "ready", players: sortRetired(players), missingSaves: saves.filter((save) => !save.ok).length });
    })();
    return () => {
      alive = false;
    };
  }, [baseUrl, userId, attempt]);

  const reload = useCallback(() => {
    setLoad({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  return { load, reload };
}
