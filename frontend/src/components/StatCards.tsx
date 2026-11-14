import { useState } from "react";
import {
  isBatterPosition,
  type BattingLine,
  type PitchingLine,
} from "@/engine";
import type { StatTone } from "@/lib/highlights";
import {
  avg,
  babip,
  batterStrikeoutRate,
  batterWalkRate,
  batterWar,
  defenseWar,
  era,
  fieldingPct,
  formatInnings,
  formatRate,
  formatTwoDecimals,
  formatWar,
  formatPercent,
  iso,
  modelWrcPlus,
  obp,
  ops,
  pitcherWar,
  pitcherStrikeoutRate,
  pitcherWalkRate,
  slg,
  whip,
} from "@/lib/stats";
import styles from "./game.module.css";

type Item = { label: string; value: string | number };

function battingItems(line: BattingLine): Item[] {
  return [
    { label: "경기", value: line.games },
    { label: "타율", value: formatRate(avg(line)) },
    { label: "출루율", value: formatRate(obp(line)) },
    { label: "장타율", value: formatRate(slg(line)) },
    { label: "OPS", value: formatRate(ops(line)) },
    { label: "안타", value: line.hits },
    { label: "홈런", value: line.hr },
    { label: "타점", value: line.rbi },
    { label: "득점", value: line.runs },
    { label: "도루", value: line.sb },
    { label: "볼넷", value: line.bb },
    { label: "삼진", value: line.so },
    { label: "BB%", value: formatPercent(batterWalkRate(line)) },
    { label: "K%", value: formatPercent(batterStrikeoutRate(line)) },
    { label: "ISO", value: formatRate(iso(line)) },
    { label: "BABIP", value: formatRate(babip(line)) },
    { label: "wRC+", value: modelWrcPlus(line) === null ? "-" : Math.round(modelWrcPlus(line)!) },
  ];
}

function pitchingItems(line: PitchingLine): Item[] {
  return [
    { label: "경기", value: line.games },
    { label: "승", value: line.wins },
    { label: "패", value: line.losses },
    { label: "세이브", value: line.saves },
    { label: "홀드", value: line.holds },
    { label: "이닝", value: formatInnings(line.outs) },
    { label: "평균자책점", value: formatTwoDecimals(era(line)) },
    { label: "WHIP", value: formatTwoDecimals(whip(line)) },
    { label: "탈삼진", value: line.so },
    { label: "피홈런", value: line.hrAllowed },
    { label: "퀄리티 스타트", value: line.qs ?? "-" },
    { label: "완투", value: line.cg ?? "-" },
    { label: "볼넷", value: line.bbAllowed },
    { label: "피안타", value: line.hitsAllowed },
    { label: "상대한 타자", value: line.bf ?? "-" },
    { label: "K%", value: formatPercent(pitcherStrikeoutRate(line)) },
    { label: "BB%", value: formatPercent(pitcherWalkRate(line)) },
  ];
}

// 포지션을 알면 WAR와 수비 기록 카드도 만든다
function positionItems(
  batting: BattingLine | undefined,
  pitching: PitchingLine | undefined,
  position: string,
): Item[] {
  if (batting && isBatterPosition(position)) {
    return [
      { label: "WAR", value: formatWar(batterWar(batting, position)) },
      { label: "dWAR", value: formatWar(defenseWar(batting, position)) },
      { label: "수비율", value: formatRate(fieldingPct(batting)) },
      { label: "실책", value: batting.errors },
      { label: "호수비", value: batting.greatPlays },
    ];
  }
  if (pitching && (position === "SP" || position === "RP"))
    return [{ label: "WAR", value: formatWar(pitcherWar(pitching, position)) }];
  return [];
}

type Props = {
  batting?: BattingLine;
  pitching?: PitchingLine;
  position?: string;
  // 이 이름의 카드만 보여 준다
  only?: string[];
  // 카드 이름별 강조 단계
  tones?: Record<string, StatTone | undefined>;
  // 숫자가 오르면 튀어 오르는 카드 이름
  pop?: string[];
};

const TONE_CLASSES: Record<StatTone, string> = {
  accent: styles.statAccent,
  special: styles.statSpecial,
};

// 숫자가 오를 때마다 튀어 오르고 오른 만큼을 잠깐 띄운다. key가 바뀌면 애니메이션이 처음부터 다시 돈다
function PopValue({ value }: { value: number }) {
  const [shown, setShown] = useState({ value, gain: 0, times: 0 });
  if (value !== shown.value) {
    setShown({ value, gain: value - shown.value, times: shown.times + 1 });
  }
  const popped = shown.gain > 0;
  return (
    <span
      key={shown.times}
      className={popped ? styles.statPop : styles.statStill}
    >
      {value}
      {popped && <span className={styles.statGain}>+{shown.gain}</span>}
    </span>
  );
}

// 타자·투수 기록을 숫자 카드로 보여 준다
// 카드와 표가 같이 쓰는 기록 목록. 포지션을 주면 WAR와 수비 기록이 붙는다
export function statItems(
  batting?: BattingLine,
  pitching?: PitchingLine,
  position?: string,
): Item[] {
  return [
    ...(batting
      ? battingItems(batting)
      : pitching
        ? pitchingItems(pitching)
        : []),
    ...(position ? positionItems(batting, pitching, position) : []),
  ];
}

export function StatCards({
  batting,
  pitching,
  position,
  only,
  tones,
  pop,
}: Props) {
  const all = statItems(batting, pitching, position);
  const items = only ? all.filter((item) => only.includes(item.label)) : all;
  return (
    <ul className={styles.statCards}>
      {items.map(({ label, value }) => {
        const tone = tones?.[label];
        return (
          <li key={label} className={tone && TONE_CLASSES[tone]}>
            <span>{label}{(label === "wRC+" || label === "dWAR") && " (모형)"}</span>
            <strong>
              {pop?.includes(label) && typeof value === "number" ? (
                <PopValue value={value} />
              ) : (
                value
              )}
            </strong>
          </li>
        );
      })}
    </ul>
  );
}
