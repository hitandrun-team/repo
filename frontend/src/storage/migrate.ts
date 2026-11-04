// 옛 세이브를 지금 형식으로 바꾼다. 형식이 바뀌면 SAVE_VERSION을 올리고 여기에 "v1 → v2" 변환을 추가한다.

export const SAVE_VERSION = 1;

type MigrateResult = { ok: true; value: unknown } | { ok: false; message: string };

export function migrateSave(raw: unknown): MigrateResult {
  const version = (raw as { saveVersion?: unknown } | null)?.saveVersion;
  if (typeof version !== "number") {
    return { ok: false, message: "히트앤런 세이브 파일이 아니에요." };
  }
  if (version > SAVE_VERSION) {
    return { ok: false, message: "더 새로운 버전의 게임에서 만든 세이브예요. 게임을 새로고침해 주세요." };
  }
  return { ok: true, value: raw };
}
