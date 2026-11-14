"use client";

import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from "react";
import { downloadText } from "@/lib/download";
import { browserSaveStorage, clearSave, loadSave, writeSave } from "@/storage/local";
import { createSave } from "@/storage/saveFile";
import { MAX_SAVE_BYTES, exportSave, importSave } from "@/storage/transfer";
import { INITIAL_STORE, gameReducer, type GameEvent, type GameStore } from "./gameReducer";

// 모든 화면이 같은 게임 상태를 쓰도록 레이아웃에서 한 번 감싼다.
// 주소를 옮겨 다녀도 상태가 유지되고, 저장도 여기 한 곳에서만 한다.

type GameContextValue = {
  store: GameStore;
  dispatch: Dispatch<GameEvent>;
  exportCurrentSave: () => void;
  importSaveFile: (file: File) => Promise<boolean>;
  deleteCareer: () => void;
};

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [store, dispatch] = useReducer(gameReducer, INITIAL_STORE);
  const { game, createdWith, actions } = store;

  // 처음 열 때 저장된 게임을 불러온다. 정적 HTML을 만들 때는 브라우저 저장소가 없어서 화면이 뜬 뒤에 읽는다
  useEffect(() => {
    const result = loadSave(browserSaveStorage);
    if (result?.ok) dispatch({ type: "restore", save: result.save });
    else dispatch({ type: "ready", message: result ? result.message : null });
  }, []);

  // 행동할 때마다 자동 저장 (FE.md 6.1)
  useEffect(() => {
    if (!game || !createdWith) return;
    if (!writeSave(browserSaveStorage, createSave(createdWith, actions, game))) {
      dispatch({ type: "notice", message: "저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요." });
    }
  }, [game, createdWith, actions]);

  function exportCurrentSave() {
    if (!game || !createdWith) return;
    const { filename, text } = exportSave(createSave(createdWith, actions, game));
    downloadText(filename, text);
  }

  async function importSaveFile(file: File): Promise<boolean> {
    if (file.size > MAX_SAVE_BYTES) {
      dispatch({ type: "notice", message: "파일이 너무 커요. 세이브 파일이 맞는지 확인해 주세요." });
      return false;
    }
    const result = importSave(await file.text());
    if (!result.ok) {
      dispatch({ type: "notice", message: result.message });
      return false;
    }
    if (game && !window.confirm("지금 커리어를 가져온 세이브로 덮어쓸까요?")) return false;
    dispatch({ type: "restore", save: result.save });
    return true;
  }

  function deleteCareer() {
    clearSave(browserSaveStorage);
    dispatch({ type: "reset" });
  }

  return (
    <GameContext.Provider value={{ store, dispatch, exportCurrentSave, importSaveFile, deleteCareer }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame(): GameContextValue {
  const value = useContext(GameContext);
  if (!value) throw new Error("useGame은 GameProvider 안에서만 쓸 수 있습니다.");
  return value;
}
