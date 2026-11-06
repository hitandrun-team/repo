// 경기 사건 문구. {이름} 자리에 숫자나 글자가 들어간다. 코드를 몰라도 문구를 고칠 수 있다.

export const COMMENTARY = {
  homeRun: "시즌 {count}호 홈런",
  postseasonHomeRun: "포스트시즌 {count}호 홈런",
  multiHomeRun: "한 경기 {count}홈런, 시즌 {total}호",
  bigHits: "{count}안타 맹타",
  bigRbi: "{count}타점 활약",
  hitStreak: "{count}경기 연속 안타",
  win: "시즌 {count}승",
  postseasonWin: "포스트시즌 승리",
  save: "시즌 {count}세이브",
  scoreless: "{innings}이닝 무실점 호투",
  strikeouts: "탈삼진 {count}개",
  teamWinStreak: "팀 {count}연승",
  teamLoseStreak: "팀 {count}연패",
  postseasonStart: "포스트시즌 시작",
  seriesWon: "{stage} 통과",
  seriesLost: "{stage}에서 탈락",
  champion: "우승!",
  injury: "{name} · {count}경기 결장",
  comeback: "부상에서 복귀",
  firstPlace: "리그 1위 등극",
};

export function fillCommentary(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]));
}
