"use client";

import { nationalLabel } from "@/engine";
import { Fragment, useState } from "react";
import { TeamName } from "@/components/TeamName";
import { AllStarRecord } from "@/components/AllStarRecord";
import { StatCards } from "@/components/StatCards";
import { levelLabel, SPLIT_LABELS } from "@/content/labels";
import {
  SPLITS,
  sumBattingLines,
  sumPitchingLines,
  type BattingLine,
  type GameState,
  type Level,
  isBatterPosition,
  type PitchingLine,
  type SplitLines,
  type TeamRecord,
  type AllStarRecord as AllStar,
} from "@/engine";
import {
  avg,
  batterWar,
  era,
  fieldingPct,
  formatInnings,
  formatRate,
  formatSalary,
  formatTwoDecimals,
  formatWar,
  obp,
  pitcherWar,
  regularBatting,
  regularPitching,
  slg,
  whip,
} from "@/lib/stats";
import styles from "@/components/game.module.css";

type Row = SplitLines & {
  service?: "active" | "sangmu";
  national?: import("@/engine").NationalRecord;
  allStar?: AllStar;
  key: string;
  year: string;
  age: number | null;
  teamCode: string | null;
  level: Level | null;
  ovr: number | null;
  team: TeamRecord | null;
  rank: number | null;
  postseason: boolean;
  salary: number | null;
  gamesMissed: number;
  current?: boolean;
};

function rowsOf(game: GameState): Row[] {
  const rows: Row[] = game.history.map((season) => ({
    ...season,
    key: `s${season.seasonNo}`,
    year: `${season.year}`,
    ovr: season.ovrEnd,
  }));
  const inProgress = game.season.batting?.first_half ?? game.season.pitching?.first_half;
  if (inProgress && game.phase !== "wrap_up") {
    rows.push({
      ...game.season,
      key: "current",
      year: `${game.year} (진행 중)`,
      age: game.age,
      teamCode: game.teamCode,
      level: game.level,
      ovr: game.ovr,
      rank: null,
      salary: null,
      current: true,
    });
  }
  return rows;
}

type LineProps = { batting: BattingLine; pitching: PitchingLine; isBatter: boolean; position: string };

function warOf({ batting, pitching, position }: Omit<LineProps, "isBatter">): string {
  if (isBatterPosition(position)) return formatWar(batterWar(batting, position));
  if (position === "SP" || position === "RP") return formatWar(pitcherWar(pitching, position));
  return "";
}

function LineCells({ batting: b, pitching: p, isBatter, position }: LineProps) {
  const war = <td>{warOf({ batting: b, pitching: p, position })}</td>;
  return isBatter ? (
    <>
      <td>{formatRate(avg(b))}</td>
      <td>{formatRate(obp(b))}</td>
      <td>{formatRate(slg(b))}</td>
      <td>{b.hr}</td>
      <td>{b.rbi}</td>
      <td>{b.sb}</td>
      {war}
    </>
  ) : (
    <>
      <td>{p.wins}</td>
      <td>{p.losses}</td>
      <td>{p.saves}</td>
      <td>{p.holds}</td>
      <td>{formatInnings(p.outs)}</td>
      <td>{formatTwoDecimals(era(p))}</td>
      <td>{formatTwoDecimals(whip(p))}</td>
      <td>{p.so}</td>
      {war}
    </>
  );
}

// 타자 시즌을 펼치면 정규시즌 수비 기록을 한 줄로 보여 준다
function DefenseRow({ line, columns }: { line: BattingLine; columns: number }) {
  return (
    <tr className={styles.rowDetail}>
      <th scope="row">수비</th>
      <td colSpan={columns} className={styles.cellTeam}>
        수비 기회 {line.chances} · 실책 {line.errors} · 호수비 {line.greatPlays} · 수비율 {formatRate(fieldingPct(line))}
      </td>
    </tr>
  );
}

// 시즌을 펼치면 나오는 구간별 줄. 나이부터 순위까지 6칸은 시즌 줄과 같아서 비워 둔다
function SplitRows({ row, isBatter, position }: { row: Row; isBatter: boolean; position: string }) {
  return SPLITS.map((split) => {
    const batting = row.batting?.[split];
    const pitching = row.pitching?.[split];
    if (!batting && !pitching) return null;
    const lines = { batting: sumBattingLines([batting]), pitching: sumPitchingLines([pitching]) };
    return (
      <tr key={split} className={styles.rowDetail}>
        <th scope="row">{SPLIT_LABELS[split]}</th>
        <td colSpan={6} />
        <td>{isBatter ? lines.batting.games : lines.pitching.games}</td>
        <td />
        <LineCells {...lines} isBatter={isBatter} position={position} />
        <td />
      </tr>
    );
  });
}

// 시즌 줄은 정규시즌 기록이다. 포스트시즌은 펼쳐서 보고, 통산은 따로 누적한다 (GAME_RULES 7.4)
export function SeasonTable({ game }: { game: GameState }) {
  const [opened, setOpened] = useState<string[]>([]);
  const rows = rowsOf(game);
  if (rows.length === 0) return null;

  function toggle(key: string) {
    setOpened((keys) => (keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key]));
  }

  const isBatter = game.player.playerType === "batter";
  const { position } = game.player;
  const playing = rows.some((row) => row.current);
  // 통산 합계를 한 구간에 넣어 두면 시즌 줄과 같은 계산 함수를 그대로 쓸 수 있다
  const total: Row = {
    key: "total",
    // 진행 중인 시즌이 있으면 그 기록까지 더한다. 커리어 화면의 통산 기록표는 마친 시즌만 센다
    year: playing ? "통산 (진행 중 포함)" : "통산",
    age: null,
    teamCode: null,
    level: null,
    ovr: null,
    team: null,
    rank: null,
    postseason: false,
    salary: null,
    gamesMissed: rows.reduce((sum, row) => sum + row.gamesMissed, 0),
    batting: { first_half: sumBattingLines(rows.map(regularBatting)) },
    pitching: { first_half: sumPitchingLines(rows.map(regularPitching)) },
  };

  return (
    <section className={styles.card}>
      <h3 className={styles.sectionTitle}>시즌 기록 (정규시즌)</h3>
      <p className={styles.hint}>시즌을 누르면 전반기·후반기·포스트시즌 기록과 수비 기록이 펼쳐져요.</p>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>시즌</th>
              <th>나이</th>
              <th className={styles.cellTeam}>구단</th>
              <th>소속</th>
              <th>OVR</th>
              <th>팀</th>
              <th>순위</th>
              <th>경기</th>
              <th>결장</th>
              {isBatter ? (
                <>
                  <th>타율</th>
                  <th>출루율</th>
                  <th>장타율</th>
                  <th>홈런</th>
                  <th>타점</th>
                  <th>도루</th>
                  <th>WAR</th>
                </>
              ) : (
                <>
                  <th>승</th>
                  <th>패</th>
                  <th>세이브</th>
                  <th>홀드</th>
                  <th>이닝</th>
                  <th>평균자책점</th>
                  <th>WHIP</th>
                  <th>탈삼진</th>
                  <th>WAR</th>
                </>
              )}
              <th>연봉</th>
            </tr>
          </thead>
          <tbody>
            {[...rows, total].map((row) => {
              const b = regularBatting(row);
              const p = regularPitching(row);
              const isTotal = row.key === "total";
              const isOpen = opened.includes(row.key);
              return (
                <Fragment key={row.key}>
                  <tr className={row.current ? styles.rowCurrent : isTotal ? styles.rowTotal : undefined}>
                    <th scope="row">
                      {isTotal ? (
                        row.year
                      ) : (
                        <button
                          type="button"
                          className={styles.seasonToggle}
                          aria-expanded={isOpen}
                          onClick={() => toggle(row.key)}
                        >
                          {isOpen ? "▾" : "▸"} {row.year}
                        </button>
                      )}
                    </th>
                    <td>{row.age ?? ""}</td>
                    <td className={styles.cellTeam}>{row.teamCode && <TeamName code={row.teamCode} />}</td>
                    <td>{row.service === "active" ? "현역 복무" : row.service === "sangmu" ? "상무 복무" : row.level ? levelLabel(row.level, row.teamCode ?? game.teamCode) : ""}</td>
                    <td>{row.ovr ?? ""}</td>
                    <td>
                      {row.service === "active" ? "—" : row.team ? `${row.team.wins}-${row.team.losses}` : ""}
                      {row.postseason && <span className={styles.ps}>PS</span>}
                    </td>
                    <td>{row.rank ? `${row.rank}위` : ""}</td>
                    <td>{isBatter ? b.games : p.games}</td>
                    <td>{row.gamesMissed}</td>
                    <LineCells batting={b} pitching={p} isBatter={isBatter} position={position} />
                    <td>{row.salary === null ? "" : formatSalary(row.salary)}</td>
                  </tr>
                  {isOpen && row.national && <tr><td colSpan={isBatter ? 17 : 19}>{nationalLabel(row.national)} · {row.national.status === "played" ? ({ gold: "금메달", silver: "은메달", bronze: "동메달", none: "메달 없음" }[row.national.medal ?? "none"]) : "미출전"}</td></tr>}
                  {isOpen && <SplitRows row={row} isBatter={isBatter} position={position} />}
                  {isOpen && isBatter && <DefenseRow line={b} columns={16} />}
                  {isOpen && <tr><td colSpan={isBatter ? 17 : 19}>
                    <StatCards batting={isBatter ? b : undefined} pitching={isBatter ? undefined : p} position={position} only={isBatter ? ["볼넷", "삼진", "BB%", "K%", "ISO", "BABIP", "wRC+", "dWAR"] : ["퀄리티 스타트", "완투", "볼넷", "피안타", "상대한 타자", "K%", "BB%"]} />
                  </td></tr>}
                  {isOpen && row.allStar && <tr><td colSpan={isBatter ? 17 : 19}><AllStarRecord record={row.allStar} /></td></tr>}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
