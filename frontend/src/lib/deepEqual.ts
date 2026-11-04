// 두 값의 내용이 같은지 비교한다. JSON.stringify로 비교하면 칸 순서만 달라도 다르다고 나온다.
// 세이브를 거친 상태는 칸 순서가 바뀔 수 있어서 이 함수를 쓴다. 값이 undefined인 칸은 없는 칸으로 본다 (JSON과 같다).

function definedKeys(value: object): string[] {
  return Object.entries(value)
    .filter(([, item]) => item !== undefined)
    .map(([key]) => key);
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;

  const keys = definedKeys(a);
  if (keys.length !== definedKeys(b).length) return false;
  return keys.every((key) => deepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
}
