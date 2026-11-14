// 브라우저 localStorage 읽기·쓰기. 시크릿 모드나 저장 공간 부족이면 localStorage가 에러를 던질 수 있어서,
// 여기서 전부 받아 주고 화면에는 결과만 돌려준다. 테스트에서 가짜 저장소를 넣을 수 있게 storage를 인자로 받는다.

import { parseSave, type SaveFile, type SaveResult } from "./saveFile";

export const SAVE_KEY = "hitandrun-save-v1";

export type SaveStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// localStorage 속성 자체가 막히는 브라우저에서도 아래 읽기·쓰기의 try 안에서 접근한다.
export const browserSaveStorage: SaveStorage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
};

// 저장된 세이브가 없으면 null
export function loadSave(storage: SaveStorage): SaveResult | null {
  let text: string | null;
  try {
    text = storage.getItem(SAVE_KEY);
  } catch {
    return { ok: false, message: "이 브라우저에서는 저장된 게임을 읽을 수 없어요." };
  }
  return text === null ? null : parseSave(text);
}

export function writeSave(storage: SaveStorage, save: SaveFile): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(storage: SaveStorage): void {
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    // 지우지 못해도 다음 저장이 덮어쓴다
  }
}
