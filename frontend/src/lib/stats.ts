// 비율 지표 계산과 표시 형식 (FE.md 7.6).
// DB와 엔진에는 횟수만 있고, 비율은 항상 이 함수들로 계산한다. 서버가 돌려주는 통산 횟수에도 같은 함수를 쓴다.

import { SIM, WAR } from "@/content/tuning";
import { sumBattingLines, sumPitchingLines } from "@/engine/model/lines";
import type { BattingLine, PitchingLine, SplitLines } from "@/engine/model/types";
import type { BatterPosition, PitcherPosition } from "@/engine/model/values";

// 분모가 0이면 null. 화면에는 "-"로 보인다.
function ratio(numerator: number, denominator: number): number | null {
  return denominator > 0 ? numerator / denominator : null;
}

export function avg(line: BattingLine): number | null {
  return ratio(line.hits, line.ab);
}

// ERD에 hbp(몸에 맞는 공)·sf(희생플라이) 칸이 아직 없어서 둘 다 0으로 계산한다 (FE.md 💬E2)
export function obp(line: BattingLine): number | null {
  return ratio(line.hits + line.bb, line.ab + line.bb);
}

export function slg(line: BattingLine): number | null {
  return ratio(line.hits + line.doubles + line.triples * 2 + line.hr * 3, line.ab);
}

export function ops(line: BattingLine): number | null {
  const onBase = obp(line);
  const slugging = slg(line);
  return onBase === null || slugging === null ? null : onBase + slugging;
}

export const batterWalkRate = (line: BattingLine): number | null => ratio(line.bb, line.pa);
export const batterStrikeoutRate = (line: BattingLine): number | null => ratio(line.so, line.pa);
export const pitcherWalkRate = (line: PitchingLine): number | null => line.bf == null ? null : ratio(line.bbAllowed, line.bf);
export const pitcherStrikeoutRate = (line: PitchingLine): number | null => line.bf == null ? null : ratio(line.so, line.bf);

export function iso(line: BattingLine): number | null {
  const a = avg(line), s = slg(line);
  return a === null || s === null ? null : s - a;
}

// 현재 엔진은 희생플라이를 따로 만들지 않아 SF=0이다.
export function babip(line: BattingLine): number | null {
  return ratio(line.hits - line.hr, line.ab - line.so - line.hr);
}

// 실제 리그/구장 자료가 없는 게임 모형: 중립 구장, 모형 리그 평균을 100으로 정규화한다.
export function modelWrcPlus(line: BattingLine): number | null {
  if (line.pa === 0) return null;
  const weighted = weightedBattingRuns(line) / line.pa;
  return 100 * (1 + (weighted - LEAGUE_WOBA) / WAR.wobaScale / WAR.leagueRunsPerPa);
}

export function era(line: PitchingLine): number | null {
  return ratio(line.er * 27, line.outs);
}

export function whip(line: PitchingLine): number | null {
  return ratio((line.hitsAllowed + line.bbAllowed) * 3, line.outs);
}

// 수비율: 실책 없이 처리한 수비 기회의 비율
export function fieldingPct(line: BattingLine): number | null {
  return ratio(line.chances - line.errors, line.chances);
}

// 수비로 막은 점수(리그 평균 수비수 대비). 호수비와 실책이 경기에서 실점을 바꾸는 확률과 같다
export function defenseRuns(line: BattingLine): number {
  return (line.greatPlays - line.errors) * SIM.defense.runValue;
}

// 수비 지수: (호수비 − 실책)을 그 포지션 평균 수비수의 실책 수로 나눈 값. 평균이면 0, 포지션이 달라도 같은 눈금이다
export function defenseIndex(line: BattingLine, position: BatterPosition): number {
  const expected = line.games * SIM.defense.chances[position] * SIM.defense.errorRate[position];
  return expected > 0 ? (line.greatPlays - line.errors) / expected : 0;
}

const w = WAR.wobaWeights;
const r = SIM.rates;
const LEAGUE_WOBA = r.bb * w.bb + r.single * w.single + r.double * w.double + r.triple * w.triple + r.hr * w.hr;

function weightedBattingRuns(line: BattingLine): number {
  const singles = line.hits - line.doubles - line.triples - line.hr;
  return line.bb * w.bb + singles * w.single + line.doubles * w.double + line.triples * w.triple + line.hr * w.hr;
}

export function defenseWar(line: BattingLine, position: BatterPosition): number {
  return (defenseRuns(line) + WAR.positionRuns[position] * line.games / 144) / WAR.runsPerWin;
}

// 타자 WAR = (타격 + 수비 + 포지션 + 대체 선수 보정) 점수 ÷ runsPerWin
export function batterWar(line: BattingLine, position: BatterPosition): number {
  const weighted = weightedBattingRuns(line);
  const batting = (weighted - line.pa * LEAGUE_WOBA) / WAR.wobaScale;
  const positional = (WAR.positionRuns[position] * line.games) / 144;
  const replacement = line.pa * WAR.replacementRunsPerPa;
  return (batting + defenseRuns(line) + positional + replacement) / WAR.runsPerWin;
}

// 투수 WAR = 리그 평균보다 덜 내준 점수 + 대체 선수 보정, 9이닝 단위
export function pitcherWar(line: PitchingLine, position: PitcherPosition): number {
  const innings = line.outs / 3;
  const ra9 = innings > 0 ? (line.runsAllowed * 9) / innings : 0;
  return ((WAR.leagueRa9 + WAR.replacementRa9[position] - ra9) * innings) / 9 / WAR.runsPerWin;
}

// WAR: 소수 첫째 자리 (5.3, -0.4)
export function formatWar(value: number): string {
  return value.toFixed(1);
}

export function formatPercent(value: number | null): string {
  return value === null ? "-" : `${(value * 100).toFixed(1)}%`;
}

// 정규시즌 = 전반기 + 후반기. 포스트시즌은 따로 누적한다 (GAME_RULES 7.4)
export function regularBatting(lines: SplitLines): BattingLine {
  return sumBattingLines([lines.batting?.first_half, lines.batting?.second_half]);
}

export function regularPitching(lines: SplitLines): PitchingLine {
  return sumPitchingLines([lines.pitching?.first_half, lines.pitching?.second_half]);
}

const DASH = "-";

// 타율·출루율·장타율·OPS: 소수 셋째 자리, 1 미만이면 앞의 0을 뺀다 (.312, 1.024)
export function formatRate(value: number | null): string {
  if (value === null) return DASH;
  const text = value.toFixed(3);
  return value < 1 ? text.replace(/^0/, "") : text;
}

// 평균자책점·WHIP: 소수 둘째 자리
export function formatTwoDecimals(value: number | null): string {
  return value === null ? DASH : value.toFixed(2);
}

// 이닝은 아웃 수로 저장한다. 19아웃 → 6⅓, 20아웃 → 6⅔
export function formatInnings(outs: number): string {
  const remainder = ["", "⅓", "⅔"][outs % 3];
  return `${Math.floor(outs / 3)}${remainder}`;
}

// 금액은 만원 단위로 저장한다 (임시, FE.md 💬E14). 15000 → 1억 5,000만 원
export function formatSalary(manwon: number): string {
  if (manwon === 0) return "0원";
  const eok = Math.floor(manwon / 10000);
  const rest = manwon % 10000;
  if (eok === 0) return `${rest.toLocaleString("ko-KR")}만 원`;
  if (rest === 0) return `${eok}억 원`;
  return `${eok}억 ${rest.toLocaleString("ko-KR")}만 원`;
}
