"use client";

// 광고 제거(유료) 상태를 묻는 유일한 창구(seam).
// 지금은 프로토타입이라 localStorage 플래그를 읽는다. 정식 결제(IAP)를 붙이는 날에는
// 이 파일의 읽기 구현만 서버 조회(User 엔티틀먼트)로 바꾸면 되고, useAdRemoved()를 쓰는
// UI(선수 탭 OVR 박스 등)는 한 줄도 바뀌지 않는다. (CLAUDE.md "광고 제거 엔티틀먼트" 참고)

import { useSyncExternalStore } from "react";

const AD_REMOVED_KEY = "hitandrun-ad-removed-v1";
// 설정 화면 토글과 선수 탭이 같은 값을 보도록, 바뀌면 이 이벤트로 알린다 (session.ts와 같은 방식)
const CHANGE_EVENT = "hitandrun-ad-removed";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function readFlag(): boolean {
  try {
    return window.localStorage.getItem(AD_REMOVED_KEY) === "1";
  } catch {
    return false;
  }
}

export function useAdRemoved(): boolean {
  // 서버에서 그리는 정적 페이지에는 로컬 상태가 없으므로 기본값 false
  return useSyncExternalStore(subscribe, readFlag, () => false);
}

// 디버그용: 설정 화면 토글에서만 호출한다. 정식 결제 연동 시 제거한다.
export function setAdRemoved(value: boolean): void {
  try {
    if (value) window.localStorage.setItem(AD_REMOVED_KEY, "1");
    else window.localStorage.removeItem(AD_REMOVED_KEY);
  } catch {
    // 저장 실패해도 토글은 다음 시도에서 다시 반영된다
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
