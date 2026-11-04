import type { BattingLine, PitchingLine } from "@/engine";
import type { StatTone } from "@/lib/highlights";
import { avg, era, formatInnings, formatRate, formatTwoDecimals, obp, ops, slg, whip } from "@/lib/stats";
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
  ];
}

type Props = {
  batting?: BattingLine;
  pitching?: PitchingLine;
  // 이 이름의 카드만 보여 준다
  only?: string[];
  // 카드 이름별 강조 단계
  tones?: Record<string, StatTone | undefined>;
};

const TONE_CLASSES: Record<StatTone, string> = {
  accent: styles.statAccent,
  special: styles.statSpecial,
};

// 타자·투수 기록을 숫자 카드로 보여 준다
export function StatCards({ batting, pitching, only, tones }: Props) {
  const all = batting ? battingItems(batting) : pitching ? pitchingItems(pitching) : [];
  const items = only ? all.filter((item) => only.includes(item.label)) : all;
  return (
    <ul className={styles.statCards}>
      {items.map(({ label, value }) => {
        const tone = tones?.[label];
        return (
          <li key={label} className={tone && TONE_CLASSES[tone]}>
            <span>{label}</span>
            <strong>{value}</strong>
          </li>
        );
      })}
    </ul>
  );
}
