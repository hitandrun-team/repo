// 경기 결과는 저장된 기록을 쓰고, 여기서는 공개하는 순서와 간격만 정한다.
export function nationalPlayback(step: number, games: number) {
  const index = Math.min(games - 1, Math.floor(step / 3));
  const phase = step >= games * 3 + 1 ? "done" : step === games * 3 ? "medal" : (["entrance", "playing", "result"] as const)[step % 3];
  const shown = phase === "done" || phase === "medal" ? games : phase === "result" ? index + 1 : index;
  const duration = phase === "entrance" ? index >= 2 ? 1800 : 1100 : phase === "playing" ? index === games - 1 ? 3600 : index >= 2 ? 2600 : 1800 : phase === "result" ? 1400 : 2200;
  return { index, phase, shown, duration, last: games * 3 + 1 };
}
export function nationalRound(index: number, semifinalWon: boolean): string {
  return index < 2 ? `조별 경기 ${index + 1}` : index === 2 ? "준결승" : semifinalWon ? "결승" : "동메달 결정전";
}
