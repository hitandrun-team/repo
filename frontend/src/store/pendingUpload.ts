"use client";

// "로그인하면 지금 커리어를 서버에 올린다"는 표시 (FE.md 5.3 게스트 → 계정 연결).
// 로그인은 구글 화면을 거쳐 페이지를 새로 여므로, 그동안 남아 있도록 sessionStorage에 둔다.
// 표시가 바뀌면 이벤트로 알려서 화면이 바로 따라간다

import { useSyncExternalStore } from "react";

const KEY = "hitandrun-pending-upload";
const CHANGE_EVENT = "hitandrun-pending-upload";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

function read(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function usePendingUpload(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}

function change(write: (storage: Storage) => void) {
  try {
    write(window.sessionStorage);
  } catch {
    // 막힌 브라우저에서는 로그인 뒤 직접 올리면 된다
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function markPendingUpload(): void {
  change((storage) => storage.setItem(KEY, "1"));
}

export function clearPendingUpload(): void {
  change((storage) => storage.removeItem(KEY));
}
