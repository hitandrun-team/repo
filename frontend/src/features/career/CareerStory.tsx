"use client";

import { useState } from "react";
import { TeamName } from "@/components/TeamName";
import styles from "@/components/game.module.css";
import { findAward } from "@/content/awards";
import { levelLabel } from "@/content/labels";
import type { GameState } from "@/engine";
import { careerVerdict, featuredSeasons, keyStats, nextMilestones, trajectory, type TrajectoryMark, type TrajectoryPoint } from "@/lib/story";
import css from "./story.module.css";

// 대표 시즌은 사용자가 고를 수 있다. 화면 취향이라 세이브에는 넣지 않고 이 브라우저에만 둔다
const PIN_KEY = "hitandrun-featured-v1:";
const MAX_PINS = 3;

function loadPins(seed: string): number[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(PIN_KEY + seed) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((value): value is number => Number.isInteger(value)).slice(0, MAX_PINS) : [];
  } catch {
    return [];
  }
}

function savePins(seed: string, pins: number[]): void {
  try {
    window.localStorage.setItem(PIN_KEY + seed, JSON.stringify(pins));
  } catch {
    // 저장이 막혀도 이번 화면에서는 그대로 쓴다
  }
}

const MARK_LABELS: Record<TrajectoryMark, string> = { debut: "데뷔", transfer: "이적", injury: "부상", award: "수상", champion: "우승" };

// 커리어 한 줄 평: 실제 기록에 근거한 평가와 그 이유
export function CareerVerdict({ game }: { game: GameState }) {
  const verdict = careerVerdict(game);
  if (!verdict) return null;
  return (
    <section className={`${styles.card} ${css.verdict}`}>
      <span className={css.overline}>커리어 한 줄 평</span>
      <strong>{verdict.title}</strong>
      <span>{verdict.reason}</span>
    </section>
  );
}

const WIDTH = 320;
const HEIGHT = 120;
const PAD = 16;

// 커리어 궤적: 시즌 끝 OVR 꺾은선. 점을 누르면 그 시즌 기록이 아래에 나온다. 진행 중인 시즌은 빈 점과 실밥 점선
export function CareerTrajectory({ game }: { game: GameState }) {
  const points = trajectory(game);
  const [picked, setPicked] = useState<number | null>(null);
  if (points.length === 0) return null;
  const ovrs = points.map((point) => point.ovr);
  const low = Math.min(...ovrs) - 3;
  const high = Math.max(...ovrs) + 3;
  const x = (index: number) => (points.length === 1 ? WIDTH / 2 : PAD + (index * (WIDTH - PAD * 2)) / (points.length - 1));
  const y = (ovr: number) => HEIGHT - PAD - ((ovr - low) / (high - low)) * (HEIGHT - PAD * 2);
  const done = points.filter((point) => !point.current);
  const current = points.find((point) => point.current);
  const selected = points.find((point) => point.seasonNo === picked) ?? points[points.length - 1];

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>커리어 궤적</h2>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className={css.chart} role="img" aria-label="시즌별 OVR">
        <polyline className={css.line} points={done.map((point) => `${x(points.indexOf(point))},${y(point.ovr)}`).join(" ")} />
        {current && done.length > 0 && (
          <line
            className={css.currentLine}
            x1={x(points.indexOf(done[done.length - 1]))}
            y1={y(done[done.length - 1].ovr)}
            x2={x(points.indexOf(current))}
            y2={y(current.ovr)}
          />
        )}
        {points.map((point, index) => (
          <circle
            key={point.seasonNo}
            cx={x(index)}
            cy={y(point.ovr)}
            r={point.seasonNo === selected.seasonNo ? 5 : 3.5}
            className={[css.dot, point.current ? css.dotCurrent : "", point.marks.some((mark) => mark === "award" || mark === "champion") ? css.dotAward : ""].join(" ")}
          />
        ))}
      </svg>
      <ol className={css.seasons} aria-label="시즌 고르기">
        {points.map((point) => (
          <li key={point.seasonNo}>
            <button type="button" aria-pressed={point.seasonNo === selected.seasonNo} onClick={() => setPicked(point.seasonNo)}>
              {point.year}
              {point.marks.length > 0 && <small>{point.marks.map((mark) => MARK_LABELS[mark]).join("·")}</small>}
            </button>
          </li>
        ))}
      </ol>
      <SeasonDetail game={game} point={selected} />
    </section>
  );
}

function SeasonDetail({ game, point }: { game: GameState; point: TrajectoryPoint }) {
  const record = point.current ? null : game.history.find((season) => season.seasonNo === point.seasonNo);
  const lines = record ?? game.season;
  return (
    <div className={css.detail} aria-live="polite">
      <strong>
        {point.year}년 {point.current ? "(진행 중)" : ""} · OVR {point.ovr} · {levelLabel(record?.level ?? game.level, record?.teamCode ?? game.teamCode)}
      </strong>
      <span>
        <TeamName code={record?.teamCode ?? game.teamCode} withLeague />
        {record?.rank && ` · 팀 ${record.rank}위`}
      </span>
      <span>
        {keyStats(game, lines)
          .map(([label, value]) => `${label} ${value}`)
          .join(" · ")}
      </span>
      {record && record.awards.length > 0 && <span className={css.awardText}>수상: {record.awards.flatMap((code) => findAward(code)?.name ?? []).join(", ")}</span>}
      {record && record.gamesMissed > 0 && <span>부상으로 {record.gamesMissed}경기 결장</span>}
    </div>
  );
}

// 대표 시즌: 실제 기록으로 최대 3개를 고르고, 사용자가 직접 지정할 수도 있다
export function FeaturedSeasons({ game }: { game: GameState }) {
  const [pins, setPins] = useState(() => loadPins(game.seed));
  const featured = featuredSeasons(game, pins);
  if (game.history.length === 0) return null;

  function toggle(seasonNo: number) {
    const next = pins.includes(seasonNo) ? pins.filter((value) => value !== seasonNo) : [...pins, seasonNo].slice(-MAX_PINS);
    setPins(next);
    savePins(game.seed, next);
  }

  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>대표 시즌</h2>
      <ul className={css.featured}>
        {featured.map((item) => (
          <li key={item.seasonNo}>
            <span className={css.year}>{item.year}</span>
            <div>
              <strong>{item.title}</strong>
              <span>{item.reason}</span>
            </div>
          </li>
        ))}
      </ul>
      <details className={css.pick}>
        <summary>대표 시즌 직접 고르기 (최대 {MAX_PINS}개)</summary>
        <div className={css.pickList}>
          {game.history.map((season) => (
            <button key={season.seasonNo} type="button" aria-pressed={pins.includes(season.seasonNo)} onClick={() => toggle(season.seasonNo)}>
              {season.year}
            </button>
          ))}
        </div>
      </details>
    </section>
  );
}

// 다음 이정표: 포지션에 맞는 통산 기록과 남은 수치
export function NextMilestones({ game }: { game: GameState }) {
  const marks = nextMilestones(game);
  if (marks.length === 0 || game.careerStatus !== "active") return null;
  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>다음 이정표</h2>
      <ul className={css.milestones}>
        {marks.map((mark) => (
          <li key={mark.label}>
            <strong>{mark.label}</strong>
            <span className={css.track}>
              <span style={{ width: `${(mark.current / mark.step) * 100}%` }} />
            </span>
            <span>{mark.remaining} 남음</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// 픽셀 트로피(수상)와 우승 반지. 브론즈는 수상·우승에만 쓴다
function Trophy() {
  return (
    <svg viewBox="0 0 8 8" className={css.pixel} aria-hidden="true">
      <path d="M1 1h6v1h1v2h-1v1h-1v1h-1v1h1v1h-4v-1h1v-1h-1v-1h-1v-1h-1v-2h1z" />
    </svg>
  );
}

function Ring() {
  return (
    <svg viewBox="0 0 8 8" className={css.pixel} aria-hidden="true">
      <path d="M3 0h2v1h-2zM2 1h4v1h1v1h1v3h-1v1h-1v1h-4v-1h-1v-1h-1v-3h1v-1h1zM3 3v2h2v-2z" fillRule="evenodd" />
    </svg>
  );
}

// 진열장: 같은 상은 묶어서 몇 번, 어느 해에 받았는지, 우승 반지는 해와 구단
export function TrophyCase({ game }: { game: GameState }) {
  const awards = new Map<string, number[]>();
  for (const season of game.history) {
    for (const code of season.awards) {
      const name = findAward(code)?.name ?? code;
      awards.set(name, [...(awards.get(name) ?? []), season.year]);
    }
  }
  const rings = game.history.filter((season) => season.champion);
  if (awards.size === 0 && rings.length === 0) return null;
  return (
    <section className={styles.card}>
      <h2 className={styles.sectionTitle}>진열장</h2>
      <ul className={css.case}>
        {rings.map((season) => (
          <li key={`ring-${season.seasonNo}`}>
            <Ring />
            <strong>{season.year} 우승</strong>
            <TeamName code={season.teamCode} />
          </li>
        ))}
        {[...awards].map(([name, years]) => (
          <li key={name}>
            <Trophy />
            <strong>
              {name} {years.length > 1 ? `×${years.length}` : ""}
            </strong>
            <span>{years.join(", ")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
