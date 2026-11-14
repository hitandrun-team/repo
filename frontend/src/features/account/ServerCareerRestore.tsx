"use client";

import { useEffect, useRef, useState } from "react";
import { activeCareerSave, serverClient, withSession } from "@/storage/remote";
import { useGame } from "@/store/GameProvider";
import { usePendingUpload } from "@/store/pendingUpload";
import { saveSession, useSession } from "@/store/session";

// 로컬 커리어가 없는 상태에서 로그인 세션이 있으면 서버의 활성 커리어를 자동으로 복원한다.
// PendingUpload가 처리 중인 동안(pending=true)에는 동작하지 않는다.
export function ServerCareerRestore() {
  const { store, dispatch } = useGame();
  const { game } = store;
  const session = useSession();
  const pending = usePendingUpload();
  const [client] = useState(() => serverClient());
  const started = useRef(false);

  useEffect(() => {
    if (!client || !store.ready || game || !session || pending) return;
    if (started.current) return;
    started.current = true;

    const authedClient = withSession(client, session, saveSession);
    activeCareerSave(authedClient).then((result) => {
      if (result.ok) dispatch({ type: "restore", save: result.value });
    });
  }, [client, store.ready, game, session, pending, dispatch]);

  return null;
}
