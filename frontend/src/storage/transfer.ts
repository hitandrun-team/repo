// 세이브 파일 내보내기·가져오기. 기기를 바꾸거나 백업할 때 쓴다.
// 파일에는 선수 이름과 진행 기록이 그대로 들어 있다.

import { parseSave, type SaveFile, type SaveResult } from "./saveFile";

// 은퇴까지 간 커리어도 수십 KB라서 이보다 큰 파일은 세이브가 아니다
export const MAX_SAVE_BYTES = 1_000_000;

export function exportSave(save: SaveFile): { filename: string; text: string } {
  return { filename: `hitandrun-save-${save.state.year}.json`, text: JSON.stringify(save) };
}

export function importSave(text: string): SaveResult {
  if (text.length > MAX_SAVE_BYTES) return { ok: false, message: "파일이 너무 커요. 세이브 파일이 맞는지 확인해 주세요." };
  return parseSave(text);
}
