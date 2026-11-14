import type { BattingLine, PitchingLine } from "./types";

export function emptyBattingLine(): BattingLine {
  return {
    games: 0,
    pa: 0,
    ab: 0,
    hits: 0,
    doubles: 0,
    triples: 0,
    hr: 0,
    rbi: 0,
    runs: 0,
    sb: 0,
    bb: 0,
    so: 0,
    chances: 0,
    errors: 0,
    greatPlays: 0,
  };
}

export function emptyPitchingLine(): PitchingLine {
  return {
    qs: 0,
    cg: 0,
    bf: 0,
    games: 0,
    gs: 0,
    wins: 0,
    losses: 0,
    saves: 0,
    holds: 0,
    outs: 0,
    hitsAllowed: 0,
    hrAllowed: 0,
    bbAllowed: 0,
    so: 0,
    runsAllowed: 0,
    er: 0,
  };
}

// 기록은 횟수만 있으므로 칸끼리 더하면 된다 (GAME_RULES 7.4: 비율은 더하지 않는다).
export function addBattingLines(a: BattingLine, b: BattingLine): BattingLine {
  const sum = emptyBattingLine();
  for (const key of Object.keys(sum) as (keyof BattingLine)[]) {
    sum[key] = a[key] + b[key];
  }
  return sum;
}

export function addPitchingLines(a: PitchingLine, b: PitchingLine): PitchingLine {
  const sum = emptyPitchingLine();
  for (const key of Object.keys(sum) as (keyof PitchingLine)[]) {
    if (key === "qs" || key === "cg" || key === "bf") {
      const left = a[key], right = b[key];
      sum[key] = left == null || right == null ? null : left + right;
    } else sum[key] = a[key] + b[key];
  }
  return sum;
}

export function sumBattingLines(lines: (BattingLine | undefined)[]): BattingLine {
  return lines.reduce<BattingLine>(
    (total, line) => (line ? addBattingLines(total, line) : total),
    emptyBattingLine(),
  );
}

export function sumPitchingLines(lines: (PitchingLine | undefined)[]): PitchingLine {
  return lines.reduce<PitchingLine>(
    (total, line) => (line ? addPitchingLines(total, line) : total),
    emptyPitchingLine(),
  );
}
