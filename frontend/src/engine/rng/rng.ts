// 시드 고정 난수.
// Math.random()은 매번 다른 값을 주고 그 위치를 저장할 수도 없다. 그러면 새로고침할 때마다 결과가 바뀌고,
// 같은 커리어를 다시 계산해도 같은 결과가 나오지 않는다. 그래서 엔진은 이 난수만 쓴다.
// 상태(state)가 숫자 하나라서 세이브에 그대로 넣을 수 있다 (GameState.rngState).

export type Rng = { state: number };

// 문자열 시드를 32비트 숫자로 바꾼다 (FNV-1a 해시)
export function seedToState(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function createRng(state: number): Rng {
  return { state: state >>> 0 };
}

// 0 이상 1 미만의 수 (mulberry32 알고리즘). 부를 때마다 state가 한 칸 나아간다.
export function nextFloat(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// min 이상 max 이하의 정수
export function intBetween(rng: Rng, min: number, max: number): number {
  return min + Math.floor(nextFloat(rng) * (max - min + 1));
}

export function chance(rng: Rng, probability: number): boolean {
  return nextFloat(rng) < probability;
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(nextFloat(rng) * items.length)];
}

// 가중치에 비례해서 하나를 고른다. 예: { S: 2, A: 15 } → S가 2/17 확률
export function weightedPick<K extends string>(rng: Rng, weights: Record<K, number>): K {
  const entries = Object.entries(weights) as [K, number][];
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = nextFloat(rng) * total;
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll < 0) return key;
  }
  return entries[entries.length - 1][0];
}

// 평균이 mean인 포아송 분포. 한 경기 득점처럼 "드문 일이 몇 번 일어났나"를 뽑을 때 쓴다.
export function poisson(rng: Rng, mean: number): number {
  const limit = Math.exp(-mean);
  let count = 0;
  let product = nextFloat(rng);
  while (product > limit) {
    count++;
    product *= nextFloat(rng);
  }
  return count;
}
