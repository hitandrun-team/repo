// 새 커리어의 시드. 엔진은 같은 입력이면 같은 결과를 내는 순수 함수라서 스스로 난수를 만들지 않는다.
// 그래서 커리어를 처음 만들 때 한 번만 화면 쪽에서 시드를 뽑아 엔진에 넘긴다.
export function newSeed(): string {
  return crypto.randomUUID();
}
