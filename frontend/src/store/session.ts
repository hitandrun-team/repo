"use client";

// 로그인 정보를 여러 화면이 함께 쓰는 훅. 머리글 버튼과 설정 화면이 같은 값을 보고,
// 한쪽에서 로그인·로그아웃하면 다른 쪽도 바로 바뀐다. 다른 탭에서 바뀐 것은 storage 이벤트로 따라간다

import { useMemo, useSyncExternalStore } from "react";
import { SESSION_KEY, clearSession, parseSession, writeSession, type Session } from "@/storage/auth";

const CHANGE_EVENT = "hitandrun-session";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

// 매번 새 객체를 만들면 React가 값이 바뀐 줄 알고 계속 다시 그리므로, 저장된 글자 그대로를 비교한다
function readRaw(): string | null {
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function useSession(): Session | null {
  // 정적 페이지를 만들 때(서버)는 로그인 정보가 없다
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => parseSession(raw), [raw]);
}

export function saveSession(session: Session): boolean {
  const saved = writeSession(window.localStorage, session);
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return saved;
}

export function forgetSession(): void {
  clearSession(window.localStorage);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
