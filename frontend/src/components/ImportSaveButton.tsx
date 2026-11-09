"use client";

import { useRef, type ChangeEvent } from "react";
import { useGame } from "@/store/GameProvider";

// 세이브 파일을 골라서 불러오는 버튼. 성공하면 onImported를 부른다
export function ImportSaveButton({ onImported, className }: { onImported?: () => void; className?: string }) {
  const { importSaveFile } = useGame();
  const fileInput = useRef<HTMLInputElement>(null);

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // 같은 파일을 다시 고를 수 있게 비워 둔다
    event.target.value = "";
    if (file && (await importSaveFile(file))) onImported?.();
  }

  return (
    <>
      <button type="button" className={className} onClick={() => fileInput.current?.click()}>
        세이브 가져오기
      </button>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="세이브 파일 선택"
        onChange={handleChange}
      />
    </>
  );
}
