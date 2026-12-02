"use client";

import { useEffect } from "react";
import { serverClient, wakeServer } from "@/storage/remote";

// 사이트를 열 때 한 번 서버를 깨운다. 무료 서버는 15분 쉬면 잠들어서, 로그인 버튼을 누르기 전에 깨워 두면 덜 기다린다
export function ServerWarmup() {
  useEffect(() => {
    const client = serverClient();
    if (client) wakeServer(client);
  }, []);
  return null;
}
